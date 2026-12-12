/* tools/checks/style.mjs — styles and colours: TAB scroll, text contrast, Journey and floating-tool themes, design
   values, popup markup, board colours.
   Sections: 1o, 1s, 1t, 1t2, 1fb, 1t3, 1aj.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged): tools/checks.mjs imports these and runs them in its main(), in its fixed order. Shared helpers and the
   run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync } from 'node:fs';
import { siteSource, siteText } from '../site-src.mjs';
import { join } from 'node:path';
import { ROOT, ok, warn, err, head, TALLY, TAB_PAGES, cssDecls, cssRuleMap } from './lib.mjs';
import { loadI18nTable } from './i18n.mjs';

/* ════════════════════════════════════════════════════════════════════
   1o. TAB CAN SCROLL SIDEWAYS AGAIN — the inline TAB board is laid out to
   fill its card and wrap a long phrase onto a second staff (WO7,
   2026-08-28). Nothing about it may scroll horizontally: a student on a
   phone who has to swipe a riff sideways mostly doesn't discover there IS
   a sideways.

   The 2026-08-28 sweep (all 495 tab specs at 1100/768/390px) found 14
   tabs still overflowing a 390px screen, all from one cause: an
   invisible speaker glyph inside .tab-note-btn was still occupying
   layout width, and a grid column can never be narrower than the widest
   thing in it — so eight columns couldn't fit however small the frets
   got. Four mechanical preconditions have to hold or the scrolling comes
   back; each is greppable, so catch a relapse of exactly those.

   HONEST LIMIT: this proves the preconditions, not the absence of
   overflow — only a real browser can measure layout, and the repo has no
   build step or node_modules to hang a headless one off. A new element
   added inside a note button with a rest width would slip past this and
   reintroduce the exact 2026-08-28 bug. If that happens, the fix is the
   same shape: keep it out of flow at rest.
   ════════════════════════════════════════════════════════════════════ */
function checkTabNoScroll() {
  head('1o. Inline TAB horizontal-scroll preconditions');
  let bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };

  let css, appjs;
  try { css = readFileSync(join(ROOT, 'styles.css'), 'utf8'); } catch { css = ''; }
  try { appjs = siteSource('app.js', ROOT); } catch { appjs = ''; }

  const rule = (src, selector) => {
    const i = src.indexOf(selector + '{');
    return i === -1 ? null : src.slice(i + selector.length + 1, src.indexOf('}', i));
  };

  // 1. The board must not reintroduce its own scroller.
  const board = rule(css, '.tab-board');
  if (board === null) flag('styles.css: .tab-board rule not found — the TAB layout was restructured; re-verify this check');
  else if (/overflow(-x)?\s*:\s*(auto|scroll)/.test(board))
    flag('styles.css: .tab-board scrolls again (overflow auto/scroll) — a long phrase must wrap to a new staff, not scroll');

  // 2. min-width:max-content on the grid is what forced scrolling before WO7.
  const grid = rule(css, '.tab-grid');
  if (grid === null) flag('styles.css: .tab-grid rule not found — the TAB layout was restructured; re-verify this check');
  else if (/min-width\s*:\s*max-content/.test(grid))
    flag('styles.css: .tab-grid has min-width:max-content — that is exactly what forced the TAB to scroll before WO7');

  // 3. Columns must stay fractional; fixed px per column can outgrow the card.
  const tmpl = appjs.match(/grid-template-columns:[^"'`]*/g) || [];
  const tabTmpl = tmpl.filter(t => /repeat\(/.test(t));
  if (!tabTmpl.length) flag('app.js: no TAB grid-template-columns found — renderTabSystem was restructured; re-verify this check');
  for (const t of tabTmpl) {
    if (/repeat\([^)]*,\s*\d+px\s*\)/.test(t))
      flag(`app.js: TAB columns are a fixed px width (${t.trim()}) — use 1fr so N columns always share the card width`);
  }

  // 4. Nothing inside a note button may hold layout width at rest: a note
  //    button is the widest item in its column, so it sets the column floor.
  const spkr = rule(css, '.tab-note-btn .tab-spkr');
  if (spkr === null) flag('styles.css: .tab-note-btn .tab-spkr rule not found — if the glyph is back in flow at rest it sets the minimum column width (see 2026-08-28)');
  else if (!/max-width\s*:\s*0/.test(spkr))
    flag('styles.css: the speaker glyph holds layout width at rest (no max-width:0) — that is the 2026-08-28 bug: 14 tabs overflowed a 390px screen');

  // 5. The wrap constant must still exist and be sane.
  const max = appjs.match(/const\s+TAB_MAX_COLS\s*=\s*(\d+)/);
  if (!max) flag('app.js: TAB_MAX_COLS is gone — without it a long phrase has nothing to wrap at');
  else if (+max[1] < 2 || +max[1] > 12)
    flag(`app.js: TAB_MAX_COLS is ${max[1]} — outside the 2..12 range a staff stays readable in`);

  // 6. --tab-cell-h (desktop) must stay small enough for a four-line tab to
  //    fit an 1366x657 Chromebook screen without scrolling (WO 2026-09-23).
  if (grid !== null) {
    const cellH = grid.match(/--tab-cell-h\s*:\s*(\d+(?:\.\d+)?)px/);
    if (!cellH) flag('styles.css: .tab-grid has no --tab-cell-h — the TAB row height is unset');
    else if (+cellH[1] > 14)
      flag(`styles.css: .tab-grid --tab-cell-h is ${cellH[1]}px — over 14px, a four-line tab no longer fits a 1366×657 Chromebook (2026-09-23)`);
  }

  if (bad === 0) ok('inline TAB cannot scroll sideways (board, grid, columns, note-button width, wrap constant, row height)');
}
/* ════════════════════════════════════════════════════════════════════
   1s. TEXT CONTRAST IN BOTH PALETTES — styles.css defines its colours as
   tokens and redefines a dozen of them under
   @media(prefers-color-scheme:dark). A rule that hard-codes `color:#fff`
   over `background:var(--something)` therefore only gets checked in the
   light palette by eye, and silently fails in dark mode when that token
   flips light: the 2026-09-05 audit found six such rules, worst at
   1.84:1 — white on the light blue used for the note under a playing
   TAB's beat cursor, i.e. invisible exactly while a student is following
   along. The site's own fix idiom is `color:var(--bg)`, which is #fff in
   light mode and near-black in dark.

   So: resolve every rule that sets BOTH a colour and a background,
   through each palette, and fail under 4.5:1. The rule's own `opacity`
   fades the colour toward an ancestor's surface. A colour and a surface
   that only the markup brings together are part 2 (CONTRAST_STATES,
   2026-10-26), below checkContrast().

   HONEST LIMITS — both err on the side of not crying wolf:
   · a translucent background (rgba/transparent) is skipped, because the
     real contrast depends on what it sits over and this parses one rule
     at a time;
   · WCAG allows 3:1 for large text, so a legitimately large-text pair
     between 3 and 4.5 would need adding to ALLOW below. Nothing on the
     site is in that band today.
   ════════════════════════════════════════════════════════════════════ */
/* Selectors held to 3:1 instead of 4.5:1, each with the reason. These are
   still CHECKED — an entry lowers the bar, it does not switch the selector
   off — so a colour change that drops one below 3:1 still fails the push.
   3:1 is the WCAG floor for large text (≥24px, or ≥18.7px bold) and for
   non-text graphics such as an icon glyph. */
const CONTRAST_ALLOW = new Map([
  // an 18px SVG icon inside the rail button, not a text glyph (1.4.11)
  ['.nav-btn.active .ico', 'an 18px SVG icon, not text'],
]);
/* Every stylesheet 1s reads. Until 2026-09-08 it read styles.css and nothing
   else, so the Journey pages and the two standalone pages — which carry their
   own palettes and their own dark blocks — were never checked at all. That is
   how .btn-translate.active shipped at 4.15:1 and the Mood chart's phone
   column labels at 1.25:1. */
const CONTRAST_SOURCES = [
  //  file,                      where the CSS is,  whose palette it uses
  ['styles.css',              'css',  null],
  ['tabs/journey-theme.css',  'css',  null],
  ['mood-chart.html',         'html', null],
  ['tuning-sim.html',         'html', null],
  // 404.html has no :root of its own — it <link>s styles.css and its inline
  // block reads that palette's tokens.
  ['404.html',                'html', 'styles.css'],
  // privacy.html (2026-11-14) likewise links styles.css.
  ['privacy.html',            'html', 'styles.css'],
  // lyrics.html (2026-12-10, quick songs stage 4): a console-only page with its own small stylesheet and palette.
  ['lyrics/lyrics.css',       'css',  null],
  // fingerview.css (2026-12-12, Finger View, hidden): loaded beside styles.css and reads its tokens.
  ['fingerview.css',          'css',  'styles.css'],
];
const isDarkMedia = m => /prefers-color-scheme\s*:\s*dark/.test(m);
const isLightMedia = m => /prefers-color-scheme\s*:\s*light/.test(m);
const isPrintMedia = m => /@media[^{]*\bprint\b/.test(m);
/* Split a value on top-level whitespace: "var(--bg2) url(a b) no-repeat"
   is three tokens, and rgb(0, 0, 0) stays one. */
function cssTokens(v) {
  const out = []; let depth = 0, buf = '';
  for (const ch of String(v)) {
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    if (depth === 0 && /\s/.test(ch)) { if (buf) out.push(buf); buf = ''; continue; }
    buf += ch;
  }
  if (buf) out.push(buf);
  return out;
}
/* Resolve var(), including a var() nested inside another's fallback. The old
   version's fallback group was ([^)]+), so var(--x, rgb(1,2,3)) never matched
   and the pair was silently skipped. */
function cssVar(v, pal, d = 0) {
  if (v == null || d > 8) return null;
  v = String(v).replace(/\s*!\s*important\s*$/i, '').trim();
  const m = /^var\(\s*(--[\w-]+)\s*(?:,([\s\S]*))?\)$/.exec(v);
  if (!m) return v;
  if (pal[m[1]] != null) return cssVar(pal[m[1]], pal, d + 1);
  return m[2] != null ? cssVar(m[2].trim(), pal, d + 1) : null;
}
/* #rgb / #rrggbb / #rrggbbaa / rgb() / rgba() / hsl() / hsla() / white / black.
   Anything translucent returns null — it would have to be composited against
   whatever is behind it, which this check cannot know. */
function cssRGB(c) {
  if (c == null) return null;
  c = String(c).trim().toLowerCase();
  if (c === 'white') c = '#ffffff';
  if (c === 'black') c = '#000000';
  let m = /^#([0-9a-f]{3})$/.exec(c);
  if (m) return [0, 1, 2].map(i => parseInt(m[1][i] + m[1][i], 16));
  m = /^#([0-9a-f]{6})$/.exec(c);
  if (m) return [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16));
  m = /^#([0-9a-f]{8})$/.exec(c);
  if (m) return parseInt(m[1].slice(6, 8), 16) < 254 ? null
    : [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16));
  m = /^rgba?\(([^)]*)\)$/.exec(c);
  if (m) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean);
    if (p.length < 3) return null;
    if (p.length > 3 && parseFloat(p[3]) < 0.995) return null;
    const v = p.slice(0, 3).map(t => t.endsWith('%') ? parseFloat(t) * 2.55 : parseFloat(t));
    return v.some(n => Number.isNaN(n)) ? null : v.map(n => Math.max(0, Math.min(255, Math.round(n))));
  }
  m = /^hsla?\(([^)]*)\)$/.exec(c);
  if (m) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean);
    if (p.length < 3) return null;
    if (p.length > 3 && parseFloat(p[3]) < 0.995) return null;
    const h = ((parseFloat(p[0]) % 360) + 360) % 360 / 360;
    const sat = parseFloat(p[1]) / 100, li = parseFloat(p[2]) / 100;
    if ([h, sat, li].some(n => Number.isNaN(n))) return null;
    const q = li < 0.5 ? li * (1 + sat) : li + sat - li * sat, pp = 2 * li - q;
    const ch = t => {
      t = (t + 1) % 1;
      if (t < 1 / 6) return pp + (q - pp) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return pp + (q - pp) * (2 / 3 - t) * 6;
      return pp;
    };
    return [ch(h + 1 / 3), ch(h), ch(h - 1 / 3)].map(n => Math.round(n * 255));
  }
  return null;   // transparent, currentColor, gradients, named colours
}
/* WCAG relative luminance and contrast ratio, shared by 1s and 1aj. */
function lum(c) {
  const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a, b) { const [hi, lo] = [lum(a), lum(b)].sort((p, q) => q - p); return (hi + 0.05) / (lo + 0.05); }
function checkContrast() {
  head('1s. Text contrast in both palettes');

  let bad = 0, pairs = 0, files = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };

  /* cssRuleMap strips comments and keeps the @media context as its own key,
     so a leading block comment can no longer end up glued to the selector
     (which used to make CONTRAST_ALLOW unmatchable and print the comment in
     the error text), and a spaced @media (prefers-color-scheme: dark) reads
     the same as an unspaced one. */
  const maps = new Map();
  for (const [name, kind] of CONTRAST_SOURCES) {
    let src;
    try { src = readFileSync(join(ROOT, name), 'utf8'); }
    catch { warn(`${name} unreadable — contrast NOT checked there`); TALLY.warnings++; continue; }
    const css = kind === 'html'
      ? [...src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map(m => m[1]).join('\n')
      : src;
    if (!css.trim()) { flag(`${name}: no CSS found — 1s cannot check this file`); continue; }
    maps.set(name, cssRuleMap(css));
  }
  const paletteOf = name => {
    const rootByMedia = maps.get(name) && maps.get(name).get(':root');
    const baseRoot = rootByMedia && rootByMedia.get('');
    if (!baseRoot || !baseRoot.size) return { err: 'no :root palette found' };
    const light = Object.fromEntries(baseRoot);
    const darkKey = [...rootByMedia.keys()].find(isDarkMedia);
    /* Hard failure, not a skip. The palettes are spread dark = {...light},
       so "no dark block" could never trip the old guard — reformatting one
       @media line would have quietly turned 1s into a light-only check. */
    if (!darkKey) return { err: 'no dark :root block — without one 1s would silently check only the light palette' };
    return { light, dark: { ...light, ...Object.fromEntries(rootByMedia.get(darkKey)) } };
  };

  for (const [name, , paletteFrom] of CONTRAST_SOURCES) {
    const map = maps.get(name);
    if (!map) continue;
    const pals = paletteOf(paletteFrom || name);
    if (pals.err) { flag(`${paletteFrom || name}: ${pals.err}`); continue; }
    const { light, dark } = pals;
    files++;

    /* Declarations for one selector in one media context, with any
       prefers-color-scheme:dark override for the SAME selector folded in when
       we are judging dark mode. Media-aware both ways: a dark-only rule is
       judged against the dark palette (journey's .fab-track override was a
       false positive that way), and a dark override that fixes a base rule is
       no longer missed (that was a false negative). */
    const effOf = (key, media, mode) => {
      const bm = map.get(key);
      const base = bm && bm.get(media);
      if (!base) return null;
      if (mode !== 'dark' || isDarkMedia(media)) return base;
      const ovs = [...bm].filter(([k]) => isDarkMedia(k));
      if (!ovs.length) return base;
      const out = new Map(base);
      for (const [, d] of ovs) for (const [k, v] of d) out.set(k, v);
      return out;
    };
    const bgOf = d => d ? (d.has('background') ? d.get('background') : d.get('background-color')) : null;
    /* The surface a descendant sits on. ".pop .hear" sets a colour but no
       background — the card behind it is painted by ".pop". Scope alone would
       not have caught the two worst dark-mode bugs of 2026-09-05 (the Mood
       chart's phone column labels, and the "Hear it" link in all 24 Rhythm
       popovers): both colour a descendant of the element that paints the
       surface, so the old same-rule-only pairing never saw either. Walks the
       selector's own prefixes, nothing else. */
    const ancestorBg = (sel, media, mode) => {
      const parts = sel.split(/\s+(?:[>+~]\s+)?/).filter(Boolean);
      for (let i = parts.length - 1; i >= 1; i--) {
        const anc = parts.slice(0, i).join(' ');
        for (const m of [media, '']) {
          const bg = bgOf(effOf(anc, m, mode));
          if (bg != null) return bg;
        }
      }
      return null;
    };

    for (const [sel, byMedia] of map) {
      if (sel.startsWith(':root')) continue;
      const why = CONTRAST_ALLOW.get(sel);
      const need = why ? 3 : 4.5;
      for (const [media] of byMedia) {
        if (isPrintMedia(media)) continue;          // print swaps the palette wholesale
        const modes = isDarkMedia(media) ? ['dark'] : isLightMedia(media) ? ['light'] : ['light', 'dark'];
        for (const mode of modes) {
          const pal = mode === 'dark' ? dark : light;
          const eff = effOf(sel, media, mode);
          if (!eff) continue;
          const fgRaw = eff.get('color');
          const bgRaw = bgOf(eff) ?? ancestorBg(sel, media, mode);
          if (fgRaw == null || bgRaw == null) continue;
          const fgV = cssVar(fgRaw, pal);
          let bgV = null;
          for (const tok of cssTokens(bgRaw)) {
            const r = cssVar(tok, pal);
            if (cssRGB(r)) { bgV = r; break; }
          }
          const f0 = cssRGB(fgV), b = cssRGB(bgV);
          if (!f0 || !b) continue;
          /* Opacity on the text's own rule fades it toward the surface behind
             it. Only when that surface is an ancestor's: a rule that paints
             its own background fades both, over something this cannot see. */
          const op = bgOf(eff) == null ? parseFloat(eff.get('opacity')) : NaN;
          const a = op >= 0 && op < 1 ? op : 1;
          const f = f0.map((v, i) => a * v + (1 - a) * b[i]);
          pairs++;
          const r = ratio(f, b);
          if (r < need) {
            flag(`${name}: ${media ? media + ' { ' : ''}${sel} — ${r.toFixed(2)}:1 in ${mode} mode (${fgV}${a < 1 ? ` at opacity ${a}` : ''} on ${bgV}); needs ${need}${why ? ` (${why})` : ''}. If the text is genuinely large, or the colour is an icon rather than a glyph, add the selector to CONTRAST_ALLOW.`);
          }
        }
      }
    }
  }
  const st = contrastStates(flag);
  if (!bad) ok(`${pairs} colour pairs checked across both palettes in ${files} stylesheets, plus ${st} rendered states (cross-rule colour, background and opacity) — all ≥ 4.5:1`);
}
/* ── 1s, part 2: rendered states ─────────────────────────────────────────
   The pass above pairs a colour with a background only when the selector
   itself states both. It cannot see a colour in one rule and the surface in
   another when only the MARKUP puts them together, and until 2026-10-26 it
   ignored opacity. The 2026-10-26 audit found five that way, all green:
   `.step-branch` (colour) inside `.step-stuck` / `.step-levelup` (fill) at
   4.0:1 dark; a done practice-card check head on the green done fill (4.0
   dark, 4.4 light for Level up); four done-text rules at opacity .65 (~3:1);
   Note Runner's "unlock" label dimmed to 2.1:1 by its parent's opacity.

   So each state below is an element chain as the code emits it (outermost
   first, one compound per element, `::after` for a pseudo-element). Where a
   card has two views (the lesson's "One at a time" focus view, the default,
   and its list view; an in-class card's focus and list views) both are
   listed. A small cascade resolves each chain against the real stylesheet
   at the 1366×657 target: every matching rule, ordered by !important,
   specificity and source order; colour inherits, background does not, and
   the opacity of every element between the text and its surface multiplies
   in.

   What the matcher models: tag, class, id, `*`, ::before/::after, the
   descendant and child combinators, and :not() / :is() / :where() over
   simple compounds. What it leaves out ON PURPOSE, because the resting
   text a student reads is not in that state: rules with a STATE-ONLY
   pseudo-class (CONTRAST_STATE_ONLY: hover, active, focus, focus-visible,
   focus-within, visited, disabled, checked, target, fullscreen) and rules
   for any other pseudo-element (::placeholder, ::-webkit-…); a state-only
   member inside :not()/:is()/:where() is dropped and the rest still
   count. At-rules go through contrastMediaApplies (true / false / cannot
   tell). Everything else it cannot model — an attribute selector, :has(), a structural
   pseudo-class (:first-child, :nth-child, :empty…), a + or ~ combinator —
   is matched loosely (the unmodelled part treated as true) and, if it
   could then reach a judged element and sets color, opacity or
   background, the state FAILS with "cannot judge" rather than skipping.

   `overStop` names the surface when the text hangs outside the box that
   paints it: the last colour stop of that chain element's own resolved
   background (the unlock label sits below its gate line, on the lane's
   lower band), unless an element between the two paints first. `offBox`
   lists the chain elements the text hangs outside of (the gate line), so
   their own background is not behind it; their opacity still is. Every
   class must still appear in its emitter file, and a state that resolves
   no colour or no surface FAILS rather than skips — so the pinned count
   below is the number actually judged, in both palettes. A chain with no
   colour of its own takes body's, as the page does.

   KNOWN LIMITS, not modelled: filter:opacity()/brightness(),
   -webkit-text-fill-color, ::first-line, a translucent background in the
   chain (read as transparent), opacity on or above the element that paints
   the surface (both fade together over the page), and :focus-within
   (state-only here, though focus can rest inside a step after its Done
   button is pressed). */
const CONTRAST_STATES = [
  { name: 'Stuck? panel',             file: 'app.js',   chain: ['li.step', 'div.step-detail', 'div.step-body', 'div.step-folds', 'div.step-fold-panel', 'div.step-branch.step-stuck'] },
  { name: 'Level up panel',           file: 'app.js',   chain: ['li.step', 'div.step-detail', 'div.step-body', 'div.step-folds', 'div.step-fold-panel', 'div.step-branch.step-levelup'] },
  { name: 'done step label (focus)',  file: 'app.js',   chain: ['div.dp.focus', 'div.stp-sec', 'ul.steps', 'li.step.step-done', 'button.step-head', 'span.step-label'] },
  { name: 'done step text (focus)',   file: 'app.js',   chain: ['div.dp.focus', 'div.stp-sec', 'ul.steps', 'li.step.step-done', 'div.step-detail', 'span.st-text'] },
  { name: 'done step label (list)',   file: 'app.js',   chain: ['div.dp', 'div.stp-sec', 'ul.steps', 'li.step.step-done', 'button.step-head', 'span.step-label'] },
  { name: 'done step text (list)',    file: 'app.js',   chain: ['div.dp', 'div.stp-sec', 'ul.steps', 'li.step.step-done', 'div.step-detail', 'span.st-text'] },
  { name: 'done in-class step label (focus)', file: 'app.js', chain: ['details.ca-card.ca-card--focus', 'div.ca-card-body', 'ol.ca-steps', 'li.ca-step.ca-step-done', 'div.ca-step-head.ca-step-head--focus', 'span.ca-step-label'] },
  { name: 'done in-class step label (list)',  file: 'app.js', chain: ['details.ca-card', 'div.ca-card-body', 'ol.ca-steps', 'li.ca-step.ca-step-done', 'button.ca-step-head', 'span.ca-step-label'] },
  { name: 'done review card text',    file: 'app.js',   chain: ['div.sr-card.sr-done', 'div.sr-card-main', 'div.sr-card-text'] },
  { name: 'Note Runner unlock label', file: 'coach.js', chain: ['div.nr-race', 'div.nr-race-lane', 'div.nr-race-gate', '::after'], overStop: 0, offBox: [2] },
];
const CONTRAST_STATES_PINNED = 10;   // 14 until 2026-11-10: the practice-card checklist (four check-head states) is gone
const CONTRAST_STATE_ONLY = new Set(['hover', 'active', 'focus', 'focus-visible', 'focus-within', 'visited', 'disabled', 'checked', 'target', 'fullscreen']);
/* Does at-rule context `m` apply at the 1366×657 target in this palette?
   true, false, or null = cannot tell. Known false: print alone, a width or
   height outside 1366×657 (min-/max- or range syntax), the other colour
   scheme, prefers-reduced-motion:reduce, hover:none, (any-)pointer:coarse,
   orientation:portrait. Known true: screen/all, the matching scheme,
   hover:hover, pointer:fine, landscape. A rule under anything else
   (@supports, @layer, @container, an unknown feature) is "cannot judge"
   when it could reach the text, like an unmodelled selector. @keyframes
   frames, @font-face and @page are not selectors: false. */
function contrastMediaApplies(m, mode) {
  if (!m) return true;
  const segs = m.split(/(?=@)/).map(x => x.trim()).filter(Boolean);
  let unknown = false;
  for (const seg of segs) {
    if (/^@(keyframes|font-face|page)\b/.test(seg)) return false;
    if (!/^@media\b/.test(seg)) { unknown = true; continue; }
    const v = contrastQueryList(seg.replace(/^@media/, '').trim(), mode);
    if (v === false) return false;
    if (v === null) unknown = true;
  }
  return unknown ? null : true;
}
function contrastQueryList(list, mode) {
  const vals = contrastSplitTop(list, ',').map(q => contrastQuery(q, mode));
  if (vals.includes(true)) return true;
  return vals.every(v => v === false) ? false : null;
}
function contrastQuery(q, mode) {
  let neg = false;
  q = q.trim().replace(/^only\s+/i, '');
  if (/^not\s/i.test(q)) { neg = true; q = q.replace(/^not\s+/i, ''); }
  const out = v => v === null ? null : (neg ? !v : v);
  const px = t => { const n = parseFloat(t); return /r?em$/.test(t) ? n * 16 : /px$/.test(t) || n === 0 ? n : NaN; };
  let res = true;
  for (const part of contrastSplitTop(q.replace(/\)\s*and\s*\(/gi, ') , ('), ',').flatMap(x => x.split(/\s+and\s+/i))) {
    const t = part.trim();
    if (!t) continue;
    let v = null;
    if (/^(screen|all)$/i.test(t)) v = true;
    else if (/^print$/i.test(t)) v = false;
    else {
      const f = /^\(\s*([\w-]+)\s*:\s*([^)]+?)\s*\)$/.exec(t);
      const r = /^\(([^:]+)\)$/.exec(t);
      if (f) {
        const [, feat, val] = f;
        const n = px(val);
        if (feat === 'prefers-color-scheme') v = val === mode;
        else if (feat === 'min-width' && !isNaN(n)) v = 1366 >= n;
        else if (feat === 'max-width' && !isNaN(n)) v = 1366 <= n;
        else if (feat === 'min-height' && !isNaN(n)) v = 657 >= n;
        else if (feat === 'max-height' && !isNaN(n)) v = 657 <= n;
        else if (feat === 'prefers-reduced-motion') v = val === 'no-preference';
        else if (feat === 'hover' || feat === 'any-hover') v = val === 'hover' ? true : val === 'none' ? (feat === 'hover' ? false : null) : null;
        else if (feat === 'pointer') v = val === 'fine' ? true : val === 'coarse' || val === 'none' ? false : null;
        else if (feat === 'any-pointer') v = val === 'fine' ? true : val === 'coarse' ? false : null;
        else if (feat === 'orientation') v = val === 'landscape';
      } else if (r) {
        // range syntax: (width <= 600px), (400px < width <= 900px)
        const toks = r[1].match(/[\d.]+(?:px|r?em)?|width|height|<=|>=|<|>|=/g) || [];
        const val = x => x === 'width' ? 1366 : x === 'height' ? 657 : px(x);
        if (toks.length >= 3 && toks.length % 2 === 1 && toks.some(x => x === 'width' || x === 'height')) {
          v = true;
          for (let k = 0; k + 2 < toks.length; k += 2) {
            const a = val(toks[k]), op = toks[k + 1], b = val(toks[k + 2]);
            if (isNaN(a) || isNaN(b) || !/^(<=|>=|<|>|=)$/.test(op)) { v = null; break; }
            const ok = op === '<=' ? a <= b : op === '>=' ? a >= b : op === '<' ? a < b : op === '>' ? a > b : a === b;
            if (!ok) { v = false; break; }
          }
        }
      }
    }
    if (v === false) return out(false);
    if (v === null) res = null;
  }
  return out(res);
}
/* Split on `sep` at paren/bracket depth 0. */
function contrastSplitTop(s, sep) {
  const out = []; let d = 0, buf = '';
  for (const ch of s) {
    if (ch === '(' || ch === '[') d++;
    else if (ch === ')' || ch === ']') d--;
    if (d === 0 && ch === sep) { out.push(buf.trim()); buf = ''; continue; }
    buf += ch;
  }
  out.push(buf.trim());
  return out.filter(Boolean);
}
/* One compound ("li.step.step-done", "*", ".x::after", ".a:not(.b)") ->
   { tag, cls, ids, pseudo, nots, iss, spec, unknown, stateOnly, otherPseudo },
   or null if it does not parse. `unknown` = something matched loosely. */
function contrastCompound(s) {
  const c = { tag: null, cls: [], ids: [], pseudo: null, nots: [], iss: [], spec: [0, 0, 0], unknown: false, stateOnly: false, otherPseudo: false };
  let i = 0;
  const name = () => { const m = /^-?[\w-]+/.exec(s.slice(i)); if (!m) return null; i += m[0].length; return m[0]; };
  const group = () => { let d = 0, j = i; for (; j < s.length; j++) { if (s[j] === '(' || s[j] === '[') d++; else if (s[j] === ')' || s[j] === ']') { d--; if (!d) break; } } const inner = s.slice(i + 1, j); i = j + 1; return inner; };
  const tm = /^([a-z][\w-]*|\*)/i.exec(s);
  if (tm) { if (tm[1] !== '*') { c.tag = tm[1].toLowerCase(); c.spec[2]++; } i = tm[1].length; }
  while (i < s.length) {
    const ch = s[i];
    if (ch === '.') { i++; const n = name(); if (!n) return null; c.cls.push(n); c.spec[1]++; }
    else if (ch === '#') { i++; const n = name(); if (!n) return null; c.ids.push(n); c.spec[0]++; }
    else if (ch === '[') { group(); c.unknown = true; c.spec[1]++; }
    else if (s.startsWith('::', i)) {
      i += 2; const n = name(); if (!n) return null;
      if (n === 'before' || n === 'after') c.pseudo = '::' + n; else c.otherPseudo = true;
      c.spec[2]++;
    } else if (ch === ':') {
      i++; const n = (name() || '').toLowerCase(); if (!n) return null;
      const arg = s[i] === '(' ? group() : null;
      if (n === 'before' || n === 'after') { c.pseudo = '::' + n; c.spec[2]++; continue; }
      if ((n === 'not' || n === 'is' || n === 'where') && arg != null) {
        const all = contrastSplitTop(arg, ',').map(x => /[\s>+~]/.test(x) ? null : contrastCompound(x));
        if (all.some(x => !x)) { c.unknown = true; c.spec[1]++; continue; }
        if (n !== 'where') { const best = all.map(x => x.spec).sort((a, b) => (b[0] - a[0]) || (b[1] - a[1]) || (b[2] - a[2]))[0]; c.spec = c.spec.map((v, k) => v + best[k]); }
        /* A state-only member is false at rest: drop it. What is left still
           negates (:not) or offers alternatives (:is/:where). :not() of only
           state members is the resting state (no constraint); :is() of only
           state members never matches at rest. */
        const list = all.filter(x => !x.stateOnly);
        if (!list.length) { if (n !== 'not') c.stateOnly = true; continue; }
        if (list.some(x => x.unknown || x.pseudo || x.otherPseudo)) { c.unknown = true; continue; }
        (n === 'not' ? c.nots : c.iss).push(list);
        continue;
      }
      if (CONTRAST_STATE_ONLY.has(n)) { c.stateOnly = true; c.spec[1]++; continue; }
      c.unknown = true; c.spec[1]++;
    } else return null;
  }
  return c;
}
/* A whole selector -> { parts: [compound + comb], spec, unknown, never }. */
function contrastSelector(sel) {
  const toks = []; let d = 0, buf = '';
  const push = () => { if (buf.trim()) toks.push(buf.trim()); buf = ''; };
  for (const ch of sel) {
    if (ch === '(' || ch === '[') d++;
    else if (ch === ')' || ch === ']') d--;
    if (d === 0 && /[\s>+~]/.test(ch)) { push(); if (ch !== ' ') toks.push(ch); continue; }
    buf += ch;
  }
  push();
  const parts = []; let comb = ' ';
  for (const t of toks) {
    if (t === '>' || t === '+' || t === '~') { comb = t; continue; }
    const c = contrastCompound(t);
    if (!c) return null;
    parts.push({ ...c, comb }); comb = ' ';
  }
  if (!parts.length) return null;
  const spec = parts.reduce((a, p) => a.map((v, k) => v + p.spec[k]), [0, 0, 0]);
  const unknown = parts.some(p => p.unknown || p.comb === '+' || p.comb === '~');
  const never = parts.some(p => p.stateOnly || p.otherPseudo) || parts.slice(0, -1).some(p => p.pseudo);
  return { parts, spec, unknown, never };
}
function contrastStates(flag) {
  let judged = 0;
  let css, emit = {};
  try { css = readFileSync(join(ROOT, 'styles.css'), 'utf8'); }
  catch { flag('1s states: styles.css unreadable'); return 0; }
  /* Ordered rule list: [{sel, media, decls, order}], one entry per selector
     of a selector list — the order the cascade needs, which cssRuleMap's
     merged map does not keep. */
  const rules = [];
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let i = 0, order = 0;
  const parse = (ctx) => {
    let buf = '';
    while (i < clean.length) {
      const c = clean[i++];
      if (c === '}') return;
      if (c !== '{') { buf += c; continue; }
      const sel = buf.trim().replace(/\s+/g, ' '); buf = '';
      if (sel.startsWith('@')) { parse(ctx ? ctx + ' ' + sel : sel); continue; }
      let body = '', depth = 1;
      while (i < clean.length && depth > 0) {
        const d = clean[i++];
        if (d === '{') depth++;
        else if (d === '}') { depth--; if (!depth) break; }
        body += d;
      }
      const decls = cssDecls(body);
      for (const s of contrastSplitTop(sel, ',')) rules.push({ sel: s, media: ctx, decls, order: order++, ...(contrastSelector(s) || { parts: null }) });
    }
  };
  parse('');
  /* A selector the parser cannot read at all would otherwise drop out
     unseen. @keyframes frames, @font-face and @page are not selectors. */
  for (const r of rules) {
    if (!r.parts && !/@(?:keyframes|font-face|page)\b/.test(r.media || '') && !(r.media || '').includes('print')) flag(`1s states: cannot parse the selector "${r.sel}" — the rendered-state resolver would skip it`);
  }
  /* `loose`: unmodelled parts count as matching, so a rule this cannot
     judge is found rather than missed. */
  const compMatches = (p, el, loose) => {
    if (p.tag && p.tag !== el.tag) return false;
    if (!p.cls.every(c => el.cls.includes(c)) || !p.ids.every(x => el.ids.includes(x))) return false;
    if (p.nots.some(list => list.some(x => compMatches(x, el, false)))) return false;
    if (!p.iss.every(list => list.some(x => compMatches(x, el, false)))) return false;
    return loose || !p.unknown;
  };
  /* Does part list `ps` ending at k match chain node n? A sibling (+ ~)
     stands where node n stands, so the part before it is skipped and the
     match carries on from n's ancestors (loose mode only). */
  const matchAt = (ps, k, chain, n, loose) => {
    const p = ps[k];
    if (!compMatches(p, chain[n], loose)) return false;
    if (k === 0) return true;
    let kk = k, comb = p.comb;
    while (comb === '+' || comb === '~') { kk--; if (kk === 0) return true; comb = ps[kk].comb; }
    if (comb === '>') return n > 0 && matchAt(ps, kk - 1, chain, n - 1, loose);
    for (let j = n - 1; j >= 0; j--) if (matchAt(ps, kk - 1, chain, j, loose)) return true;
    return false;
  };
  const ruleMatches = (r, chain, n, loose) => {
    const ps = r.parts, last = ps[ps.length - 1];
    if (chain[n].pseudo) {
      if (last.pseudo !== chain[n].pseudo) return false;
      return matchAt(ps.map((p, k) => k === ps.length - 1 ? { ...p, pseudo: null } : p), ps.length - 1, chain, n - 1, loose);
    }
    if (last.pseudo) return false;
    return matchAt(ps, ps.length - 1, chain, n, loose);
  };
  const isImp = v => /!\s*important\s*$/i.test(v);
  const cmp = (a, b) => (a.imp - b.imp) || (a.spec[0] - b.spec[0]) || (a.spec[1] - b.spec[1]) || (a.spec[2] - b.spec[2]) || (a.order - b.order);
  let cannot = null;
  const winner = (chain, n, props, mode) => {
    let best = null;
    for (const r of rules) {
      if (!r.parts || r.never) continue;
      const applies = contrastMediaApplies(r.media, mode);
      if (applies === false) continue;
      if (r.unknown || applies === null) {
        if (props.some(pr => r.decls.has(pr)) && ruleMatches(r, chain, n, true)) cannot.add(applies === null ? `${r.media} { ${r.sel}` : r.sel);
        continue;
      }
      if (!ruleMatches(r, chain, n, false)) continue;
      for (const pr of props) {
        if (!r.decls.has(pr)) continue;
        const v = r.decls.get(pr);
        const cand = { v, imp: isImp(v) ? 1 : 0, spec: r.spec, order: r.order };
        if (!best || cmp(cand, best) >= 0) best = cand;
      }
    }
    return best ? best.v : null;
  };
  const rootByMedia = cssRuleMap(css).get(':root');
  if (!rootByMedia || !rootByMedia.get('')) { flag('1s states: styles.css has no :root palette'); return 0; }
  const light = Object.fromEntries(rootByMedia.get(''));
  const darkKey = [...rootByMedia.keys()].find(isDarkMedia);
  const pals = { light, dark: { ...light, ...Object.fromEntries(rootByMedia.get(darkKey) || []) } };
  /* The opaque colour a background value paints: a plain colour, or for a
     gradient its LAST colour stop when `lastStop` (else its first). */
  const paintOf = (raw, pal, lastStop) => {
    if (raw == null) return null;
    const g = /-gradient\(([\s\S]*)\)\s*$/.exec(String(raw).trim());
    const toks = g ? contrastSplitTop(g[1], ',').map(a => cssTokens(a)[0]) : cssTokens(raw);
    const cols = toks.map(t => cssVar(t, pal)).filter(v => cssRGB(v));
    return cols.length ? (lastStop ? cols[cols.length - 1] : cols[0]) : null;
  };

  if (CONTRAST_STATES.length !== CONTRAST_STATES_PINNED) {
    flag(`1s states: ${CONTRAST_STATES.length} rendered states listed, ${CONTRAST_STATES_PINNED} pinned — change the pin on purpose, in the same edit`);
  }
  for (const st of CONTRAST_STATES) {
    if (!(st.file in emit)) { try { emit[st.file] = siteText(st.file, ROOT); } catch { emit[st.file] = ''; } }
    const chain = st.chain.map(s => /^::(before|after)$/.test(s) ? { tag: null, cls: [], ids: [], pseudo: s } : contrastCompound(s));
    const gone = chain.flatMap(e => e.cls).filter(c => !new RegExp(`(?<![\\w-])${c}(?![\\w-])`).test(emit[st.file]));
    if (gone.length) { flag(`1s states: "${st.name}" — ${gone.join(', ')} no longer emitted in ${st.file}; update the chain to the real markup`); continue; }
    for (const mode of ['light', 'dark']) {
      const pal = pals[mode];
      const t = chain.length - 1;
      cannot = new Set();
      let fgRaw = null;
      for (let n = t; n >= 0 && fgRaw == null; n--) {
        fgRaw = winner(chain, n, ['color'], mode);
        // inherit / currentColor on `color` mean the parent's colour
        if (fgRaw != null && /^(inherit|unset|currentcolor)$/i.test(String(fgRaw).replace(/\s*!\s*important\s*$/i, '').trim())) fgRaw = null;
      }
      // nothing in the chain sets it: the page's own colour, from body
      if (fgRaw == null) fgRaw = winner([{ tag: 'body', cls: [], ids: [], pseudo: null }], 0, ['color'], mode);
      const opAt = n => { const v = parseFloat(winner(chain, n, ['opacity'], mode)); return v >= 0 && v < 1 ? v : 1; };
      let bgV = null, alpha = 1, gradAt = null;
      if (st.overStop != null) {
        /* Anything painted between the text and overStop sits in front of
           that stop, except the boxes the text hangs outside (offBox). */
        for (let n = t; n > st.overStop && bgV == null && !gradAt; n--) {
          if (!(st.offBox || []).includes(n)) {
            const raw = winner(chain, n, ['background', 'background-color', 'background-image'], mode);
            if (raw != null && /-gradient\(/.test(raw)) { gradAt = st.chain[n]; break; }
            bgV = paintOf(raw, pal, false);
          }
          if (bgV == null) alpha *= opAt(n);
        }
        if (bgV == null && !gradAt) bgV = paintOf(winner(chain, st.overStop, ['background', 'background-color', 'background-image'], mode), pal, true);
      } else {
        for (let n = t; n >= 0 && bgV == null; n--) {
          const raw = winner(chain, n, ['background', 'background-color', 'background-image'], mode);
          // which stop of a gradient sits behind the text is a layout question;
          // say so through overStop rather than guess
          if (raw != null && /-gradient\(/.test(raw)) { gradAt = st.chain[n]; break; }
          bgV = paintOf(raw, pal, false);
          if (bgV == null) alpha *= opAt(n);
        }
      }
      if (cannot.size) { flag(`1s states: "${st.name}" (${mode}) — cannot judge ${[...cannot].join(' | ')}: it may set colour, opacity or a background on this text but uses a selector or at-rule the resolver does not model; model it or write it without that part`); continue; }
      const fgV = cssVar(fgRaw, pal), f0 = cssRGB(fgV), b = cssRGB(bgV);
      if (!f0 || !b) { flag(`1s states: "${st.name}" (${mode}) resolved no ${!f0 ? 'text colour' : gradAt ? `single surface (${gradAt} paints a gradient)` : 'opaque surface'} — fix the chain or give it an overStop`); continue; }
      const f = f0.map((v, k) => alpha * v + (1 - alpha) * b[k]);
      judged++;
      const r = ratio(f, b);
      if (r < 4.5) flag(`styles.css: "${st.name}" (${st.chain.join(' ')}) — ${r.toFixed(2)}:1 in ${mode} mode (${fgV}${alpha < 1 ? ` at opacity ${+alpha.toFixed(3)}` : ''} on ${bgV}); needs 4.5`);
    }
  }
  if (judged !== CONTRAST_STATES_PINNED * 2) flag(`1s states: ${judged} state/palette pairs judged, expected ${CONTRAST_STATES_PINNED * 2}`);
  return judged / 2;
}

/* ════════════════════════════════════════════════════════════════════
   1t. JOURNEY THEME ↔ APP THEME — the six Song Journey pages don't load
   styles.css, so tabs/journey-theme.css hand-copies the rules for the
   tab card and the live-quiz banner. CLAUDE.md's rule is "restyle both
   or neither", and until now nothing could check it: by 2026-09-05 the
   copies had drifted in four places (a margin, a missing display, a
   missing font-family, and the documented --tab-head-bg).

   Compares only selectors DEFINED IN BOTH files. One-sided selectors are
   deliberate and plentiful — the app renders a real `.tab-grid` of note
   buttons, Journey ships `.tab-ascii` text — so requiring both files to
   carry the same selector list would be wrong.
   ════════════════════════════════════════════════════════════════════ */
const JOURNEY_SHARED_PREFIXES = [/^\.tab(\b|[.:\s>])/, /^\.lq-banner/, /^\.lq-invite/];
/* The differences that are meant to be there — per PROPERTY, not per rule.
   Exempting a whole rule (which this did until 2026-09-08) meant every other
   declaration in it could drift unseen: journey's .tab-head padding could
   walk away from the app's and 1t stayed green. Both entries below are
   documented at the rule itself in journey-theme.css. */
const JOURNEY_ALLOWED_DIFFS = new Map([
  // these cards stack down a Journey page and need the air; in the app the
  // step body around them supplies it (the shorthand, not margin-bottom)
  ['.tab', new Set(['margin'])],
  // journey's --brand doubles as the link colour and lightens in dark mode,
  // so the header strip tracks styles.css's --brand through its own token
  ['.tab-head', new Set(['background'])],
]);
function checkJourneyThemeDrift() {
  head('1t. Journey theme matches the app theme');
  let appCss, jCss;
  try {
    appCss = readFileSync(join(ROOT, 'styles.css'), 'utf8');
    jCss = readFileSync(join(ROOT, 'tabs/journey-theme.css'), 'utf8');
  } catch { warn('stylesheets unreadable — drift NOT checked'); TALLY.warnings++; return; }
  const app = cssRuleMap(appCss), jour = cssRuleMap(jCss);
  const label = m => m ? `${m} { ` : '';
  let shared = 0, bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  for (const [sel, appByMedia] of app) {
    if (!JOURNEY_SHARED_PREFIXES.some(re => re.test(sel))) continue;
    const jourByMedia = jour.get(sel);
    if (!jourByMedia) continue;        // selector one-sided by design
    const allow = JOURNEY_ALLOWED_DIFFS.get(sel) || new Set();
    for (const media of new Set([...appByMedia.keys(), ...jourByMedia.keys()])) {
      const a = appByMedia.get(media), j = jourByMedia.get(media);
      if (!a || !j) {
        flag(`"${label(media)}${sel}" exists only in ${a ? 'styles.css' : 'tabs/journey-theme.css'} — a one-sided rule is drift too (CLAUDE.md: restyle both or neither).`);
        continue;
      }
      shared++;
      for (const prop of new Set([...a.keys(), ...j.keys()])) {
        if (allow.has(prop)) continue;
        if (a.get(prop) === j.get(prop)) continue;
        flag(`"${label(media)}${sel}" — "${prop}" has drifted between styles.css and tabs/journey-theme.css — restyle both or neither (CLAUDE.md).\n      styles.css : ${a.has(prop) ? a.get(prop) : '(absent)'}\n      journey    : ${j.has(prop) ? j.get(prop) : '(absent)'}`);
      }
    }
  }
  const exempt = [...JOURNEY_ALLOWED_DIFFS].reduce((n, [, ps]) => n + ps.size, 0);
  if (!bad) ok(`${shared} shared tab/live-quiz rules identical across both stylesheets (${exempt} documented per-property exceptions)`);
}

/* ════════════════════════════════════════════════════════════════════
   1t2. FLOATING TOOLS THEME ↔ APP THEME — tabs/fab-tools.css says right in
   its own header comment that it's "ported verbatim from the main app's
   styles.css", but nothing checked that claim: found drifted 2026-09-26
   (.tp-title's icon layout, .tp-ctrl's stacked-row spacing), the same
   one-sided-copy bug class 1t already guards for journey-theme.css, one
   level over. Same per-property comparison, same shared cssRuleMap/cssDecls.

   .fab-group/.fab-buttons are exempted by property, not by rule: the app
   docks the tools in the rail (a row, no fixed position needed) and the
   Journey pages float them over the page corner (a column, pinned), so
   position/inset/z-index/flex-direction/align-items/gap are meant to
   differ there. Every OTHER shared selector (.fab, .tool-popup, .tuner-*,
   .ts-btn, .tp-*, .bpm-*, .ladder-*, #ladder-*) is compared with no
   exemptions. `.ladder-*`/`#ladder-*` added 2026-09-27 after the Tempo
   ladder markup shipped to the six Journey pages (1t3) with no matching
   CSS at all in tabs/fab-tools.css — 1t2 couldn't see the gap because
   nothing told it this family was shared.
   ════════════════════════════════════════════════════════════════════ */
const FAB_SHARED_PREFIXES = [/^\.fab\b/, /^\.tool-popup/, /^\.tuner-/, /^\.ts-btn/, /^\.tp-/, /^\.bpm-/, /^\.ladder-/, /^#ladder-/];
const FAB_ALLOWED_DIFFS = new Map([
  ['.fab-group', new Set(['position', 'top', 'bottom', 'left', 'right', 'align-items', 'gap', 'z-index'])],
  ['.fab-buttons', new Set(['flex-direction', 'align-items', 'gap'])],
]);
function checkFabToolsThemeDrift() {
  head('1t2. Floating tools (fab-tools.css) match the app theme');
  let appCss, fCss;
  try {
    appCss = readFileSync(join(ROOT, 'styles.css'), 'utf8');
    fCss = readFileSync(join(ROOT, 'tabs/fab-tools.css'), 'utf8');
  } catch { warn('stylesheets unreadable — drift NOT checked'); TALLY.warnings++; return; }
  const app = cssRuleMap(appCss), fab = cssRuleMap(fCss);
  const label = m => m ? `${m} { ` : '';
  let shared = 0, bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  for (const [sel, appByMedia] of app) {
    if (!FAB_SHARED_PREFIXES.some(re => re.test(sel))) continue;
    const fabByMedia = fab.get(sel);
    if (!fabByMedia) continue;         // selector one-sided by design
    const allow = FAB_ALLOWED_DIFFS.get(sel) || new Set();
    for (const media of new Set([...appByMedia.keys(), ...fabByMedia.keys()])) {
      const a = appByMedia.get(media), f = fabByMedia.get(media);
      if (!a || !f) {
        flag(`"${label(media)}${sel}" exists only in ${a ? 'styles.css' : 'tabs/fab-tools.css'} — a one-sided rule is drift too (CLAUDE.md: restyle both or neither).`);
        continue;
      }
      shared++;
      for (const prop of new Set([...a.keys(), ...f.keys()])) {
        if (allow.has(prop)) continue;
        if (a.get(prop) === f.get(prop)) continue;
        flag(`"${label(media)}${sel}" — "${prop}" has drifted between styles.css and tabs/fab-tools.css — restyle both or neither (CLAUDE.md).\n      styles.css   : ${a.has(prop) ? a.get(prop) : '(absent)'}\n      fab-tools.css: ${f.has(prop) ? f.get(prop) : '(absent)'}`);
      }
    }
  }
  const exempt = [...FAB_ALLOWED_DIFFS].reduce((n, [, ps]) => n + ps.size, 0);
  if (!bad) ok(`${shared} shared floating-tools rules identical across both stylesheets (${exempt} documented per-property exceptions)`);
}

/* ════════════════════════════════════════════════════════════════════
   1fb. NO NEW ONE-OFF TEXT SIZE OR LAYER NUMBER (W15, 2026-11-23: "tidy the
   design values"). The stylesheets name today's most-used text sizes
   (--fs-11 .. --fs-24, in the :root of styles.css and, the same block, of
   tabs/journey-theme.css) and the page's layers (--z-header .. --z-toast,
   styles.css). Before the names there were 66 distinct font-size values and
   27 distinct z-index numbers in styles.css alone. Fails the push when, in
   styles.css, tabs/journey-theme.css or tabs/fab-tools.css (comments
   stripped; property names in any case; the size inside a `font:` shorthand
   counts as a font-size):
   - a font-size or z-index is a value not on that file's pinned list below
     (a NEW one-off): use a name, or ask Jonathan for a new name;
   - a var(--z-*) in a tabs/*.css file (the --z-* names live in styles.css
     only, so on a Journey page the layer would become auto);
   - a `font:` shorthand whose size it cannot find;
   - a literal equals a named value (write var(--fs-14), not 0.875rem; write
     var(--z-band), not 50);
   - a var() names something that is not one of the names (a size or layer
     smuggled in through another custom property);
   - a pinned one-off is no longer used (a ratchet: take it off the list, so
     it cannot come back);
   - the two --fs-* blocks differ, the --z-* values do not climb in the
     order they are written, or a name is missing (the pins below hold them);
   - it reads no font-size or no z-index at all (blind).
   Spacing (margin, padding, gap) has names too (--sp-*) but no ratchet: the
   odd one-offs (5px, 7px …) are summer work, not a push failure.
   KNOWN LIMITS (review R1-4 to R1-6, accepted): a name redefined outside the
   top-level :root (in a rule, an @media :root, a [data-theme] :root) passes;
   one-offs are pinned by value, not by count, so a pinned one-off may spread;
   sizes and layers inline in .js / .html are not read; an undefined --sp-*
   name would silently be 0 (spacing has no ratchet); a "/*" inside a CSS
   string hides the declarations after it, an escaped property name
   (font-s\ize) is not read, and in nested CSS a declaration written right
   after a "}" is skipped (review R2-2: none occurs in the sheets today).
   ════════════════════════════════════════════════════════════════════ */
const DESIGN_FS_NAMES = { '--fs-11': '0.6875rem', '--fs-12': '0.75rem', '--fs-13': '0.8125rem', '--fs-13-5': '0.8438rem', '--fs-14': '0.875rem', '--fs-14-5': '0.9062rem',
  '--fs-15': '0.9375rem', '--fs-16': '1rem', '--fs-17': '1.0625rem', '--fs-18': '1.125rem', '--fs-20': '1.25rem', '--fs-22': '1.375rem', '--fs-24': '1.5rem' };
/* The four title sizes are names of names (Look A); what they point at is pinned too (review R2-1). */
const DESIGN_T_NAMES = { '--t-page': 'var(--fs-22)', '--t-sec': 'var(--fs-18)', '--t-card': 'var(--fs-17)', '--t-label': 'var(--fs-12)' };
const DESIGN_Z_NAMES = { '--z-header': '20', '--z-band': '50', '--z-float': '54', '--z-backdrop': '55', '--z-drawer': '60', '--z-popup': '70', '--z-screen': '120', '--z-overlay': '150', '--z-toast': '9999' };
/* The one-offs that exist today, per file. Only ever SHRINKS (a pin-only edit when one goes away).
   0.8437rem (5 rules) and 0.9rem (2) are near-twins of --fs-13-5 and --fs-14-5 that were folded and put
   back (W15): the fold moved text by a pixel at 1366x657 (hand screenshot pairs). Folding them is
   Jonathan's call (summer), not a tidy. The same for the Journey pages' 0.9063rem (3 rules) and 0.7813rem (2):
   folded into 0.9062rem / 0.7812rem they matched at 1366x657 but moved pixels once site-fill enlarges the page
   (1920x1080, 2560x1300; review R1-1), so they were put back too. */
const DESIGN_ONE_OFFS = {
  'styles.css': {
    fs: ['0.3em', '0.625rem', '0.75em', '0.7812rem', '0.8437rem', '0.85em', '0.9rem', '1.1rem', '1.35rem', '1.75rem', '1.875rem', '1.9rem', '10px', '11pt', '15px', '19px', '2.125rem', '2.25rem',
      '2.375rem', '2.5rem', '2.6rem', '2.75rem', '2.875rem', '2rem', '3.125rem', '3.5rem', '3rem', '5.5px', '7px', '7rem', '87.5%', '9px', 'inherit',
      'clamp(0.875rem, calc(28cqi / var(--strum-cols,16)), 1.375rem)', 'clamp(0.875rem,1.4vw / var(--site-fill,1),1.125rem)',
      'clamp(0.875rem,1.5vw / var(--site-fill,1),1.125rem)', 'clamp(0.9375rem,1.5vw / var(--site-fill,1),1.25rem)',
      'clamp(1.5rem,3.6vw / var(--site-fill,1),3rem)',
      'clamp(1.75rem, calc(95cqi / var(--strum-cols,16)), 84px)', 'clamp(1.75rem,4.4vw / var(--site-fill,1),3.5rem)', 'clamp(1.75rem,4vw / var(--site-fill,1),3.25rem)',
      'clamp(1rem, calc(30cqi / var(--strum-cols,16)), 1.5rem)', 'clamp(1rem,2.2vw / var(--site-fill,1),1.75rem)', 'clamp(1rem,2vw / var(--site-fill,1),1.5rem)',
      'clamp(2.75rem,8vw / var(--site-fill,1),6rem)', 'var(--t-card)', 'var(--t-label)', 'var(--t-page)', 'var(--t-sec)'],
    z: ['0', '1', '2', '3', '4', '5', '6', '30', '40', '45', '51', '90', '95', '130', '140', '200', '300', '1000'],
  },
  'tabs/journey-theme.css': { fs: ['0.7813rem', '0.9063rem', '1.05rem', '1.75rem', '1.875rem', '16px', '18px'], z: ['120', '130', '140'] },
  'tabs/fab-tools.css': { fs: ['1.875rem', '2.25rem', '3.125rem'], z: ['100'] },
};
function checkDesignValues() {
  head('1fb. No new one-off text size or layer number (the --fs-* and --z-* names)');
  let bad = 0;
  const flag = m => { err(`1fb: ${m}`); TALLY.problems++; bad++; };
  const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
  // the top-level :root blocks' custom properties (not inside @media)
  const rootDefs = css => {
    const out = new Map(); let depth = 0, sel = '';
    for (let i = 0; i < css.length; i++) {
      const c = css[i];
      if (c === '{') {
        if (depth === 0 && sel.trim() === ':root') {
          const end = css.indexOf('}', i);
          for (const d of css.slice(i + 1, end).split(';')) { const k = d.indexOf(':'); if (k > 0) out.set(d.slice(0, k).trim(), d.slice(k + 1).trim()); }
          i = end; sel = ''; continue;
        }
        depth++; sel = '';
      } else if (c === '}') { depth--; sel = ''; }
      else if (depth === 0) sel = c === ';' ? '' : sel + c;
    }
    return out;
  };
  const read = f => { try { return strip(readFileSync(join(ROOT, f), 'utf8')); } catch { flag(`${f} is unreadable`); return ''; } };
  const src = Object.fromEntries(Object.keys(DESIGN_ONE_OFFS).map(f => [f, read(f)]));
  const appRoot = rootDefs(src['styles.css']), jRoot = rootDefs(src['tabs/journey-theme.css']);
  for (const [n, v] of Object.entries(DESIGN_FS_NAMES)) {
    if (appRoot.get(n) !== v) flag(`styles.css :root must define ${n}:${v} (found ${appRoot.has(n) ? appRoot.get(n) : 'nothing'})`);
    if (jRoot.get(n) !== v) flag(`tabs/journey-theme.css :root must define ${n}:${v}, the same block as styles.css (found ${jRoot.has(n) ? jRoot.get(n) : 'nothing'})`);
  }
  for (const [defs, f] of [[appRoot, 'styles.css'], [jRoot, 'tabs/journey-theme.css']])
    for (const n of defs.keys()) if (/^--fs-/.test(n) && !(n in DESIGN_FS_NAMES)) flag(`${f} defines ${n}, which is not one of the pinned --fs-* names: a new text size is Jonathan's call (add it to DESIGN_FS_NAMES with him)`);
  for (const [n, v] of Object.entries(DESIGN_T_NAMES))
    if (appRoot.get(n) !== v) flag(`styles.css :root must define ${n}:${v} (found ${appRoot.has(n) ? appRoot.get(n) : 'nothing'}): a title size moves every heading that uses it`);
  let prevZ = -Infinity;
  for (const [n, v] of Object.entries(DESIGN_Z_NAMES)) {
    if (appRoot.get(n) !== v) flag(`styles.css :root must define ${n}:${v} (found ${appRoot.has(n) ? appRoot.get(n) : 'nothing'}): moving a layer changes which one covers which`);
    if (+v <= prevZ) flag(`DESIGN_Z_NAMES must climb in order: ${n} is ${v}`);
    prevZ = +v;
  }
  for (const n of appRoot.keys()) if (/^--z-/.test(n) && !(n in DESIGN_Z_NAMES)) flag(`styles.css defines ${n}, which is not one of the pinned --z-* names: a new layer is Jonathan's call (add it to DESIGN_Z_NAMES with him)`);
  const fsByValue = new Map(Object.entries(DESIGN_FS_NAMES).map(([n, v]) => [v, n])), zByValue = new Map(Object.entries(DESIGN_Z_NAMES).map(([n, v]) => [v, n]));
  let nFs = 0, nZ = 0, named = 0;
  for (const [f, pins] of Object.entries(DESIGN_ONE_OFFS)) {
    const used = { fs: new Set(), z: new Set() };
    // property names in any case; the `font:` shorthand is read for its size (R1-3)
    const re = /(^|[{;\s])(font-size|z-index|font)\s*:\s*([^;{}]+?)\s*(?:!\s*important\s*)?(?=[;}])/gi; let m;
    const isApp = f === 'styles.css';
    while ((m = re.exec(src[f]))) {
      const prop = m[2].toLowerCase(), line = src[f].slice(0, m.index + m[1].length).split('\n').length;
      let v = m[3].trim();
      if (prop === 'font') {
        // a keyword alone (inherit, a system font) holds no size; otherwise the size is the first size-like token
        if (/^(inherit|initial|unset|revert|revert-layer|caption|icon|menu|message-box|small-caption|status-bar)$/i.test(v)) continue;
        const toks = []; let cur = '', par = 0;
        for (const ch of v) { if (ch === '(') par++; if (ch === ')') par--; if (/\s/.test(ch) && !par) { if (cur) toks.push(cur); cur = ''; } else cur += ch; }
        if (cur) toks.push(cur);
        const size = toks.map(t => t.split('/')[0]).find(t => /^(\d*\.?\d+(px|rem|em|pt|pc|%|vw|vh|vmin|vmax|ch|ex|cqi|cqw|cqh)|xx?-small|small|medium|x{0,3}-?large|larger|smaller|(clamp|calc|min|max)\(.*\)|var\(--(fs|t)-[\w-]+\))$/i.test(t));
        if (!size) { flag(`${f}:${line} font:${v} — 1fb cannot find the text size in this font shorthand: write the size as a var(--fs-*) name or one of the pinned one-offs`); continue; }
        v = size;
      }
      const kind = prop === 'z-index' ? 'z' : 'fs', shown = `${prop}:${m[3].trim()}`;
      kind === 'fs' ? nFs++ : nZ++;
      const nameRe = kind === 'fs' ? /^var\((--fs-[\w-]+)\)$/ : /^var\((--z-[\w-]+)\)$/, nm = v.match(nameRe);
      if (nm) {
        named++;
        if (!((kind === 'fs' ? DESIGN_FS_NAMES : DESIGN_Z_NAMES)[nm[1]])) flag(`${f}:${line} ${shown} — ${nm[1]} is not one of the names`);
        // the --z-* names exist only in styles.css's :root: on a Journey page var(--z-*) is undefined and the layer becomes auto (R1-2)
        else if (kind === 'z' && !isApp) flag(`${f}:${line} ${shown} — the Journey pages have no --z-* names (they are in styles.css only), so this layer would be auto: use one of ${pins.z.join(', ')} or ask Jonathan`);
        continue;
      }
      // the --z-* names exist in styles.css only (a Journey page has its own few layers: #save-msg's 120 is not the Games screen)
      const twin = kind === 'fs' ? fsByValue.get(v) : isApp ? zByValue.get(v) : undefined;
      if (twin) { flag(`${f}:${line} ${shown} — that is ${twin}: write var(${twin})`); continue; }
      used[kind].add(v);
      if (!pins[kind].includes(v)) flag(kind === 'fs'
        ? `${f}:${line} ${shown} is a NEW one-off text size — use a --fs-* name (styles.css :root lists them)`
        : isApp ? `${f}:${line} ${shown} is a NEW one-off layer number — use a --z-* name (styles.css :root lists them); a layer over the page goes at 55 or under, or 90 or over`
          : `${f}:${line} ${shown} is a NEW one-off layer number — the Journey pages have no --z-* names: use one of ${pins.z.join(', ')} or ask Jonathan`);
    }
    for (const kind of ['fs', 'z']) for (const v of pins[kind]) if (!used[kind].has(v))
      flag(`${f}: the pinned one-off ${kind === 'fs' ? 'font-size' : 'z-index'} ${v} is no longer used — take it off DESIGN_ONE_OFFS in tools/checks.mjs (a pin-only edit), so it cannot come back`);
  }
  if (!nFs || !nZ) flag(`read ${nFs} font-size and ${nZ} z-index declarations — it is blind`);
  const offs = Object.values(DESIGN_ONE_OFFS).reduce((n, p) => n + p.fs.length + p.z.length, 0);
  if (!bad) ok(`${nFs} font-size and ${nZ} z-index declarations in 3 stylesheets: ${named} use a name, the rest are among ${offs} pinned one-offs; ${Object.keys(DESIGN_FS_NAMES).length} --fs-* names (both :root blocks equal) and ${Object.keys(DESIGN_Z_NAMES).length} --z-* names in order`);
}

/* ════════════════════════════════════════════════════════════════════
   1t3. JOURNEY POPUP MARKUP ↔ APP MARKUP — 1t/1t2 cover the CSS these
   floating tools share with the main app; nothing covered the HTML
   itself. Found 2026-09-27: the six Journey pages' tool popups still
   used emoji (🎵⏱🎸) for the metronome/timer/tuner titles where
   index.html switched to inline SVG, and were missing the July "Tempo
   ladder" feature entirely (the toggle button + its ladder-box), even
   though the JS that drives it (toggleLadder/ladderClean/ladderMiss) has
   lived in fab-tools.js — already loaded on every Journey page — the
   whole time. This was a pure markup gap, not a missing feature: fixing
   it needed no JS changes at all.
   ════════════════════════════════════════════════════════════════════ */
/* Matches both the HTML-entity form these files actually use and the raw
   glyph, so a future hand-edit that pastes the literal character instead
   of the entity still trips this — found as a gap in the first cut,
   2026-09-27 review. */
const POPUP_EMOJI_RE = /<span class="tp-title"[^>]*>\s*(?:&#x1F3B5;|&#x23F1;|&#x1F3B8;|\u{1F3B5}|\u{23F1}️?|\u{1F3B8})/u;
/* The tags compared with index.html's: the six tuner string buttons and the popup titles' opening tags. */
const POPUP_A11Y_TAGS = [['a tuner string button', /<button class="ts-btn" data-string="(?!auto)[^"]*"[^>]*>/g], ['a popup title', /<span class="tp-title"[^>]*>/g]];
const POPUP_A11Y_TAG_TOTAL = 54;
/* The three tool popups the Journey pages share with the app; the tags above are compared popup by popup. */
const SHARED_POPUPS = ['metro-popup', 'timer-popup', 'tuner-popup'];
/* One tool popup's markup: from its opening <div> to the </div> that closes it (the <div>s in between are counted). */
function toolPopupHtml(src, id) {
  const start = src.indexOf(`<div class="tool-popup" id="${id}"`);
  if (start < 0) return null;
  const re = /<div\b|<\/div>/g;
  re.lastIndex = start;
  for (let m, depth = 0; (m = re.exec(src));) {
    depth += m[0] === '</div>' ? -1 : 1;
    if (!depth) return src.slice(start, m.index + m[0].length);
  }
  return null;
}
/* Which string each tuner button is, and the i18n key of its screen-reader name: checked on the app's buttons (the
   Journey pages must then equal them, above), with each static aria-label equal to that key's English. */
const TUNER_STRING_KEYS = { E2: 'diagram.stringLowE', A2: 'diagram.stringA', D3: 'diagram.stringD', G3: 'diagram.stringG', B3: 'diagram.stringB', E4: 'diagram.stringHighE' };
function checkJourneyPopupMarkup() {
  head('1t3. Journey popup markup (tool-popup HTML) matches the app');
  let bad = 0, pages = 0, tagsSeen = 0;
  let appHtml = '';
  try { appHtml = readFileSync(join(ROOT, 'index.html'), 'utf8'); } catch { }
  const flag = m => { err(m); TALLY.problems++; bad++; };
  for (const file of TAB_PAGES.filter(f => f.endsWith('.html'))) {
    let raw;
    try { raw = readFileSync(join(ROOT, file), 'utf8'); } catch { continue; }
    pages++;
    if (POPUP_EMOJI_RE.test(raw))
      flag(`${file}: a tool-popup title still uses an emoji icon — the app uses inline SVG for tools.metronome/timerTitle/tuner (CLAUDE.md: restyle both or neither applies to markup here too).`);
    const metroPopup = raw.match(/<div class="tool-popup" id="metro-popup"[\s\S]*?<div class="tool-popup" id="timer-popup"/);
    if (!metroPopup) { flag(`${file}: no metro-popup found — can't check for the Tempo ladder.`); continue; }
    if (!/class="ladder-toggle"/.test(metroPopup[0]) || !/class="ladder-box"/.test(metroPopup[0]))
      flag(`${file}: metro-popup is missing the Tempo ladder toggle/box that index.html's metronome popup has.`);
    /* Screen-reader names (2026-11-13): each tuner string button's tag and each popup title's tag are the app's, byte for
       byte (the string's name in aria-label, the heading role on the title). The page's tags are compared with the app's
       ONE BY ONE, in order (2026-11-16): as a set, a tag pasted over its neighbour (two low E buttons, no A) passed. */
    /* Only the popups the pages share with the app are read (SHARED_POPUPS), each against the app's popup of the same id: a
       title the app has somewhere else (a popup of its own) is not the pages' business and must not fail them. The tags are
       printed whole: a wrong data-i18n-attr key sits at their end. */
    const popups = SHARED_POPUPS.map(id => ({ id, app: toolPopupHtml(appHtml, id), page: toolPopupHtml(raw, id) }));
    for (const p of popups) if (p.app == null || p.page == null)
      flag(`${file}: #${p.id} not found in ${p.app == null ? 'index.html' : 'the page'} (or its <div>s never close): its screen-reader markup NOT compared`);
    for (const [what, re] of POPUP_A11Y_TAGS) {
      let seen = 0;
      for (const p of popups) {
        if (p.app == null || p.page == null) continue;
        const want = p.app.match(re) || [], got = p.page.match(re) || [];
        seen += got.length;
        if (got.length !== want.length) flag(`${file}: #${p.id} holds ${got.length} of the kind "${what}", index.html's #${p.id} holds ${want.length}: make the page's popup match the app's (add or remove the tag in the page, or in index.html if the page is right)`);
        for (let i = 0; i < Math.max(got.length, want.length); i++)
          if (got[i] !== want[i]) flag(`${file}: #${p.id}: ${what}, number ${i + 1} in the popup, is ${got[i] || 'missing'}; the app's number ${i + 1} is ${want[i] || 'missing'} (same tags, same order)`);
      }
      if (!seen) flag(`${file}: no ${what} found in #${SHARED_POPUPS.join(', #')}: the screen-reader markup NOT compared`);
      tagsSeen += seen;
    }
  }
  let pairs = 0;
  const i18n = loadI18nTable() || {};
  for (const [code, key] of Object.entries(TUNER_STRING_KEYS)) {
    const tag = (appHtml.match(new RegExp(`<button class="ts-btn" data-string="${code}"[^>]*>`)) || [])[0];
    const en = i18n[key] && i18n[key].en;
    if (!tag) { flag(`index.html: no tuner button for ${code}`); continue; }
    if (!en) { flag(`i18n.js: ${key} has no English`); continue; }
    if (!tag.includes(`data-i18n-attr="aria-label:${key}"`)) flag(`index.html: the ${code} tuner button is not named by ${key}: ${tag}`);
    else if (!tag.includes(`aria-label="${en}"`)) flag(`index.html: the ${code} tuner button's aria-label is not ${key}'s English "${en}": ${tag}`);
    else pairs++;
  }
  if (tagsSeen !== POPUP_A11Y_TAG_TOTAL) flag(`1t3: compared ${tagsSeen} tuner-button and popup-title tags on the Journey pages, pinned ${POPUP_A11Y_TAG_TOTAL} (6 pages x (6 buttons + 3 titles))`);
  if (!bad) ok(`${pages} Journey pages — no emoji tool-popup icons, all carry the Tempo ladder; ${tagsSeen} tuner-button and popup-title tags are the app's; the app's ${pairs} of 6 tuner buttons carry their own string's key and its English`);
}

/* ═════════════════════════════════════════════════════════════════
   1aj. THE ACTIVITY BOARD'S MODULE COLOURS — each module section on the
   teacher's Class activities board paints its heading a solid hue,
   hsl(--sec-h, --sec-s, --sec-wash-l), with the lightness set per palette
   on .t-board-section. Two kinds of text sit on that band: the module name
   (--text) and, in the corner, the card count (--text3, the tighter of the
   two).

   1s cannot judge any of it. Its palette is :root, and these are
   element-scoped custom properties, so `background-color:hsl(var(--sec-h),
   …)` resolves to nothing and the pair is skipped — which is exactly the
   shape of thing that drifts: "make the tint a bit stronger" moves one
   number and quietly takes the count below 4.5:1 in a palette nobody is
   looking at. So this check rebuilds all 13 washes from the stylesheet and
   scores them itself.

   The count is pinned for the same reason 1ad pins its title counts: a
   module losing its hue would otherwise just read as one fewer thing
   checked. A fourteenth module means typing 14 here, on purpose.
   ═════════════════════════════════════════════════════════════════ */
const BOARD_MODULE_HUES = 13;   // .t-board-section[data-module="1".."13"]
function checkBoardModuleColours() {
  head('1aj. Activity-board module colours');
  let bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  let css;
  try { css = readFileSync(join(ROOT, 'styles.css'), 'utf8'); }
  catch { flag('styles.css unreadable — 1aj cannot check this'); return; }
  const map = cssRuleMap(css);

  const rootByMedia = map.get(':root');
  const secByMedia = map.get('.t-board-section');
  if (!rootByMedia || !secByMedia) { flag('styles.css: no :root or no .t-board-section rule — 1aj cannot check this'); return; }
  const darkRootKey = [...rootByMedia.keys()].find(isDarkMedia);
  const darkSecKey = [...secByMedia.keys()].find(isDarkMedia);
  if (!darkRootKey) { flag('styles.css: no dark :root block — 1aj would silently check only the light palette'); return; }
  if (!darkSecKey) { flag('styles.css: .t-board-section has no dark override — the wash lightness must flip with the palette, or one of the two is wrong'); return; }

  const base = secByMedia.get('') || new Map();
  const dark = secByMedia.get(darkSecKey) || new Map();
  const washL = { light: base.get('--sec-wash-l'), dark: dark.get('--sec-wash-l') || base.get('--sec-wash-l') };
  if (!washL.light || !washL.dark) { flag('styles.css: .t-board-section sets no --sec-wash-l — the heading wash has no lightness to check'); return; }

  const pal = {
    light: Object.fromEntries(rootByMedia.get('') || []),
    dark: { ...Object.fromEntries(rootByMedia.get('') || []), ...Object.fromEntries(rootByMedia.get(darkRootKey)) },
  };
  // Every module's own hue+saturation, falling back to .t-board-section's
  // defaults — which is what Unsorted renders with, so a missing one is a
  // real value here, not a hole.
  const mods = [];
  for (const [sel, byMedia] of map) {
    const m = /^\.t-board-section\[data-module="(\d+)"\]$/.exec(sel);
    if (!m) continue;
    const d = byMedia.get('') || new Map();
    mods.push({ num: Number(m[1]), h: d.get('--sec-h') || base.get('--sec-h'), s: d.get('--sec-s') || base.get('--sec-s') });
  }
  if (mods.length !== BOARD_MODULE_HUES)
    flag(`styles.css: ${mods.length} module hues on the activity board, expected ${BOARD_MODULE_HUES} — if a module was added or dropped, bump BOARD_MODULE_HUES here`);

  let worst = { r: Infinity };
  for (const mod of mods) {
    if (!mod.h || !mod.s) { flag(`styles.css: .t-board-section[data-module="${mod.num}"] sets no --sec-h/--sec-s and .t-board-section has no default`); continue; }
    for (const mode of ['light', 'dark']) {
      const wash = cssRGB(`hsl(${mod.h},${mod.s},${washL[mode]})`);
      if (!wash) { flag(`styles.css: module ${mod.num}'s ${mode} wash hsl(${mod.h},${mod.s},${washL[mode]}) does not parse`); continue; }
      for (const token of ['--text', '--text3']) {
        const fg = cssRGB(cssVar(`var(${token})`, pal[mode]));
        if (!fg) { flag(`styles.css: ${token} missing from the ${mode} palette`); continue; }
        const r = ratio(fg, wash);
        if (r < worst.r) worst = { r, mode, num: mod.num, token };
        if (r < 4.5)
          flag(`styles.css: module ${mod.num}'s heading — ${r.toFixed(2)}:1 in ${mode} mode (${token} on the hsl(${mod.h},${mod.s},${washL[mode]}) wash); needs 4.5. Move --sec-wash-l away from mid-gray (${mode === 'light' ? 'lighter' : 'darker'}), or drop --sec-s.`);
      }
    }
  }
  if (bad === 0) ok(`${mods.length} module washes on the activity board — every heading and count ≥ 4.5:1 in both palettes (tightest ${worst.r.toFixed(2)}:1, module ${worst.num} ${worst.token} in ${worst.mode})`);
}

export { checkTabNoScroll, checkContrast, checkJourneyThemeDrift, checkFabToolsThemeDrift, checkDesignValues,
  checkJourneyPopupMarkup, checkBoardModuleColours };
