/* tools/checks/layout.mjs — page layout and controls: the big-screen fill, Journey clicks and retries, Manage, games
   groups, headings, sign-in, the rail, lesson columns, song tiles.
   Sections: 1df, 1ej, 1ek, 1el, 1ei, 1da, 1cz, 1eu, 1et, 1es.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged): tools/checks.mjs imports these and runs them in its main(), in its fixed order. Shared helpers and the
   run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { siteParts, siteSource } from '../site-src.mjs';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT, ok, err, head, TALLY, cssRuleMap, maskComments, jsFunctionBody } from './lib.mjs';

/* 1df. THE PAGE FILLS A BIG SCREEN (Jonathan, 2026-11-13: "the view should be maximized for whatever monitor is being
   used"; "grow everything"). site-fill.js holds the one copy of the factor: s = min(width / 1366, height / 657), never
   below 1, at most 3, and 1 at 760 px wide or less. This runs the real file in a stub window: the factor at the pinned
   sizes and over a grid, that 1366x657 and a phone set NOTHING on the page (no zoom, no --site-fill, no media rule
   rewritten), that 2560x1300 zooms the root and rewrites a height rule to the scaled height, that the page's script reads
   page pixels there (getBoundingClientRect, clientX, innerWidth, elementFromPoint) and window pixels again at 1, that a
   print puts everything back to 1, and that a page with odd styles or no matchMedia does not throw. Then the wiring:
   index.html loads it as a plain script in <head> after styles.css, and no viewport unit in styles.css is left bare (each
   is divided by var(--site-fill,1), or it would be zoomed twice). The teacher console (?teacher) is NOT enlarged
   (Jonathan, 2026-11-16: "Console at normal size, everything else as now"): 1 at every size, nothing set; its Live
   In-Class Games view fills through siteFillStage(true) (renderTeacherBody) and siteFillStage(false) takes it all back.
   Measured in a real browser: tools/smoke.mjs fillWalk, tools/console-layout-smoke.mjs (the console at 2560x1300). */
const FILL_ASSERTS = 44;
function checkSiteFill() {
  head('1df. The page fills a big screen (site-fill.js)');
  let bad = 0, asserts = 0;
  const flag = m => { err(`1df: ${m}`); TALLY.problems++; bad++; };
  const want = (c, m) => { asserts++; if (!c) flag(m); };
  const file = join(ROOT, 'site-fill.js');
  if (!existsSync(file)) { flag('site-fill.js is missing'); return; }
  const src = readFileSync(file, 'utf8');
  /* A stub window: sizes are set per case; the stylesheet holds two rules, one of them a height rule. */
  const boot = (w, h, opts = {}) => {
    const props = new Map(), listeners = {};
    const style = opts.oddStyle ? {} : { setProperty: (k, v) => props.set(k, String(v)), removeProperty: k => props.delete(k), getPropertyValue: k => props.get(k) || '' };
    const rules = [
      { media: { mediaText: '(min-width: 761px) and (max-height: 800px)' }, cssRules: [] },
      { media: { mediaText: 'print' }, cssRules: [] },
      { media: { mediaText: '(max-width: 760px)' }, cssRules: [{ cssText: '.x{}' }] },
    ];
    class DOMRect { constructor(x, y, w2, h2) { this.x = x; this.y = y; this.width = w2; this.height = h2; this.left = x; this.top = y; this.right = x + w2; this.bottom = y + h2; } }
    class Element {} Element.prototype.getBoundingClientRect = function () { return new DOMRect(200, 100, 600, 50); };
    Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get() { return 2560; } });
    class MouseEvent {} Object.defineProperty(MouseEvent.prototype, 'clientX', { configurable: true, get() { return 937; } });
    class Document {} Document.prototype.elementFromPoint = function (x, y) { return [x, y]; };
    const sent = [];
    class Event { constructor(t) { this.type = t; } }
    const win = { outerWidth: w, outerHeight: h + 100, location: { search: opts.search || '' }, devicePixelRatio: 1, DOMRect, Element, MouseEvent, Document, Event,
      addEventListener: (t, f) => { (listeners[t] = listeners[t] || []).push(f); },
      dispatchEvent: e => { sent.push(e.type); (listeners[e.type] || []).forEach(f => f(e)); return true; } };
    Object.defineProperty(win, 'innerWidth', { configurable: true, enumerable: true, get() { return win.__w; } });
    Object.defineProperty(win, 'innerHeight', { configurable: true, enumerable: true, get() { return win.__h; } });
    win.__w = w; win.__h = h;
    if (!opts.noMatchMedia) win.matchMedia = () => ({ addEventListener() {}, removeEventListener() {} });
    const rootEl = Object.assign(Object.create(Element.prototype), { style });
    win.window = win; win.document = { documentElement: rootEl, styleSheets: [{ get cssRules() { return rules; } }, { get cssRules() { throw new Error('SecurityError'); } }] };
    const ctx = vm.createContext(win);
    vm.runInContext(src, ctx, { filename: 'site-fill.js' });
    return { ctx, win, props, rules, listeners, sent, fire: t => (listeners[t] || []).forEach(f => f()) };
  };
  try {
    const f = boot(1366, 657).ctx.siteFillScale;
    want(typeof f === 'function', 'site-fill.js must define window.siteFillScale(width, height)');
    const near = (a, b) => Math.abs(a - b) < 0.001;
    want(f(1366, 657) === 1, `the factor at 1366x657 (a Chromebook) must be exactly 1, got ${f(1366, 657)}`);
    want(f(1366, 768) === 1, `the factor at 1366x768 (a Chromebook in full screen) must be 1, got ${f(1366, 768)}`);
    want(f(390, 844) === 1, `the factor at 390x844 (a phone) must be 1, got ${f(390, 844)}`);
    want(f(760, 4000) === 1, `the factor at 760 px wide must be 1, got ${f(760, 4000)}`);
    want(near(f(2560, 1300), 2560 / 1366), `the factor at 2560x1300 (the classroom display) must be about 1.874, got ${f(2560, 1300)}`);
    want(near(f(3200, 1650), 3200 / 1366), `the factor at 3200x1650 must be about 2.343, got ${f(3200, 1650)}`);
    want(near(f(1920, 950), 1920 / 1366), `the factor at 1920x950 must be about 1.406, got ${f(1920, 950)}`);
    want(near(f(2560, 900), 900 / 657), `a short wide window must take the height's factor (2560x900: about 1.370), got ${f(2560, 900)}`);
    want(f(20000, 20000) === 3, `the factor must stop at 3, got ${f(20000, 20000)} at 20000x20000`);
    let lo = Infinity, hi = -Infinity;
    for (let w = 0; w <= 8000; w += 37) for (let h = 0; h <= 5000; h += 41) { const s = f(w, h); lo = Math.min(lo, s); hi = Math.max(hi, s); }
    want(lo === 1 && hi === 3, `over a grid of 217 x 122 window sizes the factor must stay between 1 and 3, got ${lo} to ${hi}`);
    // 1366x657 and a phone: nothing is set on the page.
    for (const [w, h] of [[1366, 657], [1366, 768], [390, 844], [1280, 720]]) {
      const b = boot(w, h);
      want(b.props.size === 0 && b.rules[0].media.mediaText === '(min-width: 761px) and (max-height: 800px)', `at ${w}x${h} site-fill.js must set nothing on the page, but it set ${JSON.stringify([...b.props])} / ${b.rules[0].media.mediaText}`);
    }
    // The classroom display: the root is zoomed, the height rule reads the scaled height, the script reads page pixels.
    const big = boot(2560, 1300);
    const s = 2560 / 1366;
    want(Math.abs(+big.props.get('zoom') - s) < 0.001 && Math.abs(+big.props.get('--site-fill') - s) < 0.001, `at 2560x1300 the root must get zoom and --site-fill of about 1.874, got ${big.props.get('zoom')} / ${big.props.get('--site-fill')}`);
    want(big.rules[0].media.mediaText === '(min-width: 1426.19px) and (max-height: 1499.28px)', `at 2560x1300 the short-screen rule must read the scaled sizes, got "${big.rules[0].media.mediaText}"`);
    want(big.rules[1].media.mediaText === 'print', 'a print rule must not be touched');
    const r = vm.runInContext('new Element().getBoundingClientRect()', big.ctx);
    want(Math.abs(r.left - 200 / s) < 0.01 && Math.abs(r.width - 600 / s) < 0.01, `at 2560x1300 getBoundingClientRect must give page pixels (window pixels / 1.874), got left ${r.left}, width ${r.width}`);
    want(Math.abs(vm.runInContext('new MouseEvent().clientX', big.ctx) - 937 / s) < 0.01, 'at 2560x1300 a pointer\'s clientX must be in page pixels');
    want(Math.abs(vm.runInContext('innerWidth', big.ctx) - 1366) < 0.05, `at 2560x1300 innerWidth must read 1366 (page pixels), got ${vm.runInContext('innerWidth', big.ctx)}`);
    want(Math.abs(vm.runInContext('document.documentElement.clientWidth', big.ctx) - 1366) < 0.05 && vm.runInContext('new Element().clientWidth', big.ctx) === 2560, 'at 2560x1300 the root element\'s clientWidth must read page pixels (about 1366) and any other element\'s its own value');
    const efp = vm.runInContext('new Document().elementFromPoint(100, 50)', big.ctx);
    want(Math.abs(efp[0] - 100 * s) < 0.01 && Math.abs(efp[1] - 50 * s) < 0.01, 'at 2560x1300 elementFromPoint must take page pixels (it looks at window pixels x 1.874)');
    // A print goes back to 1, and comes back after.
    big.fire('beforeprint');
    want(!big.props.has('zoom') && !big.props.has('--site-fill') && big.rules[0].media.mediaText === '(min-width: 761px) and (max-height: 800px)', 'a print must put the zoom, --site-fill and the media rules back to 1');
    big.fire('afterprint');
    want(big.props.has('zoom') && big.rules[0].media.mediaText !== '(min-width: 761px) and (max-height: 800px)', 'after the print the fill must come back');
    // A resize down to the Chromebook takes it all back off; window pixels again.
    big.win.__w = 1366; big.win.__h = 657; big.win.outerWidth = 1366; big.fire('resize');
    want(big.props.size === 0 && big.rules[0].media.mediaText === '(min-width: 761px) and (max-height: 800px)', 'a resize down to 1366x657 must take the zoom and the media rewrite back off');
    want(vm.runInContext('new Element().getBoundingClientRect().left', big.ctx) === 200 && vm.runInContext('innerWidth', big.ctx) === 1366, 'at factor 1 the page must read window pixels unchanged');
    // Browser zoom on top: Ctrl+plus at 125% on the classroom display makes the window 2048 css px wide, outerWidth stays 2560.
    const bz = boot(2560, 1300); bz.win.outerWidth = 2560; bz.win.__w = 2048; bz.win.__h = 1040; bz.fire('resize');
    want(Math.abs(+bz.props.get('zoom') - s) < 0.001, `with the browser at 125% the factor must stay the 100% one (about 1.874) so Ctrl+plus still enlarges the page, got ${bz.props.get('zoom')}`);
    // A side panel is not browser zoom: 1920 outer, a 1560x950 page, outerHeight 1040 is the 1560x950 page's own factor.
    const side = boot(1560, 950); side.win.outerWidth = 1920; side.win.outerHeight = 1040; side.win.__w = 1561; side.fire('resize'); side.win.__w = 1560; side.fire('resize');
    want(Math.abs(+side.props.get('zoom') - 1560 / 1366) < 0.001, `a 360 px side panel beside a 1560x950 page must not read as 125% browser zoom: the factor must be about 1.142, got ${side.props.get('zoom')}`);
    // A Chromebook at 125% and at 67% browser zoom (outerWidth 1366): about 1.0002, and within 1% of 1 is 1: nothing set.
    for (const [w, h, ow] of [[1093, 526, 1366], [2049, 986, 1366]]) {
      const cb = boot(w, h); cb.win.outerWidth = ow; cb.win.outerHeight = 768; cb.win.__w = w + 1; cb.fire('resize'); cb.win.__w = w; cb.fire('resize');
      want(cb.props.size === 0, `a ${w}x${h} page in a ${ow}-wide window (a Chromebook at browser zoom) must set nothing, but it set ${JSON.stringify([...cb.props])}`);
    }
    /* The teacher console stays at its normal size (Jonathan, 2026-11-16: "Console at normal size, everything else as
       now"): the factor is 1 at every size, and nothing is set on the page; only its Live In-Class Games view (the
       projector's stage) fills, through siteFillStage, and leaving that view puts everything back. */
    let cmax = 0;
    for (let w = 0; w <= 8000; w += 37) for (let h = 0; h <= 5000; h += 41) cmax = Math.max(cmax, f(w, h, true));
    want(cmax === 1 && f(2560, 1300, true) === 1 && f(2560, 1300, false) === f(2560, 1300), `on the teacher console the factor must be 1 at every one of 26,474 window sizes (largest ${cmax}; 2560x1300 gave ${f(2560, 1300, true)}), and the student page's factor must not change`);
    for (const search of ['?teacher=true', '?teacher', '?x=1&teacher=true']) {
      const tc = boot(2560, 1300, { search });
      want(tc.props.size === 0 && tc.rules[0].media.mediaText === '(min-width: 761px) and (max-height: 800px)' && vm.runInContext('innerWidth', tc.ctx) === 2560 && vm.runInContext('new Element().getBoundingClientRect().left', tc.ctx) === 200,
        `the teacher console (${search}) at 2560x1300 must set nothing on the page (no zoom, no --site-fill, media rules as written, window pixels), but it set ${JSON.stringify([...tc.props])} / ${tc.rules[0].media.mediaText}`);
    }
    const st = boot(2560, 1300, { search: '?teacher=true' });
    want(vm.runInContext('typeof siteFillStage', st.ctx) === 'function', 'site-fill.js must define window.siteFillStage(on) for the console\'s Live In-Class Games view');
    vm.runInContext('siteFillStage(true)', st.ctx);
    want(Math.abs(+st.props.get('zoom') - s) < 0.001 && Math.abs(+st.props.get('--site-fill') - s) < 0.001 && st.rules[0].media.mediaText === '(min-width: 1426.19px) and (max-height: 1499.28px)' && Math.abs(vm.runInContext('innerWidth', st.ctx) - 1366) < 0.05 && st.sent.join() === 'resize',
      `the console's Live In-Class Games view (siteFillStage(true)) must fill 2560x1300 like the student site (zoom ${st.props.get('zoom')}, media "${st.rules[0].media.mediaText}", innerWidth ${vm.runInContext('innerWidth', st.ctx)}) and send one resize (sent: ${st.sent.join() || 'none'})`);
    vm.runInContext('siteFillStage(false)', st.ctx);
    want(st.props.size === 0 && st.rules[0].media.mediaText === '(min-width: 761px) and (max-height: 800px)' && vm.runInContext('innerWidth', st.ctx) === 2560 && vm.runInContext('new MouseEvent().clientX', st.ctx) === 937 && st.sent.join() === 'resize,resize',
      `leaving Live In-Class Games (siteFillStage(false)) must put the zoom, --site-fill, the media rules and window pixels back together, and send a resize (set ${JSON.stringify([...st.props])}, media "${st.rules[0].media.mediaText}", sent: ${st.sent.join()})`);
    const sp = boot(2560, 1300); vm.runInContext('siteFillStage(false)', sp.ctx);
    want(Math.abs(+sp.props.get('zoom') - s) < 0.001 && !sp.sent.length, `siteFillStage must do nothing on a student page (zoom ${sp.props.get('zoom')}, sent: ${sp.sent.join() || 'none'})`);
    // Wiring: the console's one view painter switches the stage on for Live In-Class Games only.
    const rtb = (readFileSync(join(ROOT, 'teacher-core.js'), 'utf8').match(/\nfunction renderTeacherBody\(\)\{([\s\S]*?)\n\}/) || [])[1] || '';
    want(/^\s*\/\*[\s\S]*?\*\/\s*if\(typeof siteFillStage==='function'\) siteFillStage\(teacherView==='livequiz'\);/.test(rtb) || /^\s*if\(typeof siteFillStage==='function'\) siteFillStage\(teacherView==='livequiz'\);/.test(rtb),
      'teacher-core.js renderTeacherBody must start by calling siteFillStage(teacherView===\'livequiz\') (the console fills only on Live In-Class Games)');
    let threw = null;
    try { boot(2560, 1300, { oddStyle: true }); boot(2560, 1300, { noMatchMedia: true }); } catch (e) { threw = e.message; }
    want(threw === null, `site-fill.js must not throw on a page with odd root styles or no matchMedia: ${threw}`);
  } catch (e) { flag('site-fill.js threw in the stub window — ' + e.message); }
  // Wiring: a plain script in <head>, after styles.css.
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const headEnd = html.indexOf('</head>'), css = html.indexOf('<link rel="stylesheet" href="styles.css">'), tag = html.indexOf('<script src="site-fill.js"></script>');
  want(tag > css && css >= 0 && tag < headEnd, 'index.html must load site-fill.js as a plain <script src="site-fill.js"></script> in <head>, after styles.css (not defer: the factor must be there before the first paint)');
  // The six Song Journey pages (Part 2): the same plain script in <head>, after their two stylesheets.
  const journeys = readdirSync(join(ROOT, 'tabs')).filter(f => f.endsWith('.html')).sort();
  const unwired = journeys.filter(f => { const h = readFileSync(join(ROOT, 'tabs', f), 'utf8').replace(/<!--[\s\S]*?-->/g, ''); const e = h.indexOf('</head>'), c = h.indexOf('<link rel="stylesheet" href="fab-tools.css">'), t = h.indexOf('<script src="../site-fill.js"></script>'); return !(t > c && c >= 0 && t < e); });
  want(journeys.length === 6 && !unwired.length, `each of the 6 Song Journey pages must load ../site-fill.js as a plain script in <head> after fab-tools.css (${journeys.length} pages found; not wired: ${unwired.join(', ') || 'none'})`);
  // No bare viewport unit in the site's stylesheets.
  const bare = [];
  for (const css of ['styles.css', 'tabs/journey-theme.css', 'tabs/fab-tools.css']) readFileSync(join(ROOT, css), 'utf8').replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).split('\n').forEach((l, i) => {
    for (const m of l.matchAll(/(?<![\w.#-])-?(?:\d+\.?\d*|\.\d+)(?:dvh|svh|lvh|vh|vw|vmin|vmax)(?![\w-])(?!\s*\/\s*var\(--site-fill,1\))/g)) bare.push(`${css}:${i + 1} ${m[0]}`);
  });
  want(!bare.length, `every viewport unit in styles.css, tabs/journey-theme.css and tabs/fab-tools.css must be divided by var(--site-fill,1) (the root zoom enlarges it already): ${bare.slice(0, 6).join(', ')}${bare.length > 6 ? ' …' : ''}`);
  if (asserts !== FILL_ASSERTS) flag(`ran ${asserts} assertions, pinned ${FILL_ASSERTS} — a branch stopped running (or update the pin with the change)`);
  if (!bad) ok(`1df: the factor is 1 at 1366x657, 1366x768, 1280x720 and 390x844 (nothing set), about 1.874 at 2560x1300 (root zoomed, the short-screen rule rewritten, page pixels for the script), 1 to 3 over 26,474 sizes; print, resize, browser zoom and odd pages; the console at 1 at every size, its Live In-Class Games view filling and going back; wired in the <head> of index.html and the ${journeys.length} Song Journey pages; no bare viewport unit in the 3 stylesheets (${asserts} assertions)`);
}

/* 1ej. NO CLICK MID-SEEK (Friday check 2026-11-14). While an <audio> is seeking it is not paused, and currentTime
   already reads the new place, so a Metronome scheduler that runs then queues a click into the silence and the
   same beat again after 'seeked' (Song Journey pages: 5 doubled and 2 stray clicks in 20 slow seeks before the
   fix, 0 after). All three schedulers wait out a seek: clickTick in tabs/journey.js, and the calls of
   snipScheduleClick (app/snippets.js, snipTick) and pcScheduleClick (app/cards.js, pcFrame). */
function checkNoClickMidSeek() {
  head('1ej. Metronome clicks: none queued while the track is seeking (Journey pages, snippets, practice cards)');
  let bad = 0;
  const flag = m => { err(`1ej: ${m}`); TALLY.problems++; bad++; };
  const read = f => { try { return readFileSync(join(ROOT, f), 'utf8'); } catch { flag(`${f} is missing`); return ''; } };
  const j = read('tabs/journey.js'), sn = read('app/snippets.js'), pc = read('app/cards.js');
  const ji = j.indexOf('var clickTick = function(){');
  const jBody = ji < 0 ? '' : j.slice(ji, j.indexOf('clickQ.push(', ji));
  if (!jBody) flag('could not find clickTick (var clickTick = function(){ … clickQ.push) in tabs/journey.js: renamed or moved? this check went blind');
  else if (!/if\(a\.seeking\)\{ clickRaf = requestAnimationFrame\(clickTick\); return; \}/.test(jBody)) flag('tabs/journey.js clickTick no longer waits out a seek before it queues a click (if(a.seeking){ clickRaf = requestAnimationFrame(clickTick); return; })');
  const calls = [['app/snippets.js', 'snipTick', sn, /snipScheduleClick\(/], ['app/cards.js', 'pcFrame', pc, /pcScheduleClick\(/]];
  for (const [f, fn, src, re] of calls) {
    const body = jsFunctionBody(src, fn);
    if (!body) { flag(`could not find ${fn} in ${f}: renamed or moved? this check went blind`); continue; }
    const lines = body.split('\n').filter(l => re.test(l));
    if (!lines.length) flag(`${f} ${fn} no longer calls ${re.source.slice(0, -2)}: this check went blind`);
    for (const l of lines) if (!/!audio\.seeking/.test(l)) flag(`${f} ${fn}: ${l.trim().slice(0, 120)} — the call must skip a seeking track (&& !audio.seeking)`);
  }
  if (!bad) ok('3 of 3 Metronome schedulers skip a seeking track (journey.js clickTick, snipTick, pcFrame)');
}

/* 1ek. THE JOURNEY "NOT SAVED YET" LINE TELLS THE TRUTH (Friday check 2026-11-14). journey.saveRetry says the page
   "keeps trying on its own", so tabs/journey.js must retry a refused save by itself: a timer set in flushSave's catch
   and an 'online' listener. And the line must be on screen: tabs/journey-theme.css floats #save-msg while it has
   text (ticking a box scrolls the page down to the next layer). */
function checkJourneySaveRetry() {
  head('1ek. Journey pages: "Not saved yet" is on screen and the page really retries on its own');
  let bad = 0;
  const flag = m => { err(`1ek: ${m}`); TALLY.problems++; bad++; };
  const read = f => { try { return readFileSync(join(ROOT, f), 'utf8'); } catch { flag(`${f} is missing`); return ''; } };
  const j = read('tabs/journey.js'), css = read('tabs/journey-theme.css'), i18n = read('i18n.js');
  const body = jsFunctionBody(j, 'flushSave') || '';
  if (!body) flag('could not find flushSave in tabs/journey.js: this check went blind');
  else if (!/setSaveMsg\('journey\.saveRetry'\);[\s\S]{0,200}saveRetryTimer = setTimeout\(function\(\)\{ if\(gen === loadGen\) flushSave\(false\); \}, SAVE_RETRY_MS\);/.test(body))
    flag("flushSave's catch shows journey.saveRetry but no longer sets the retry timer (saveRetryTimer = setTimeout(… flushSave(false) …, SAVE_RETRY_MS))");
  if (!/window\.addEventListener\('online', function\(\)\{ if\(dirty\) flushSave\(false\); \}\);/.test(j)) flag("tabs/journey.js lost its 'online' retry (window.addEventListener('online', … flushSave(false) …))");
  if (!/#save-msg:not\(:empty\)\{position:fixed;/.test(css)) flag('tabs/journey-theme.css no longer floats #save-msg while it has text (#save-msg:not(:empty){position:fixed;…}): the line is off screen after a tick scrolls the page');
  if (!/'journey\.saveRetry':\s*\{ en: '[^']*keeps trying on its own[^']*',\s*es: '[^']*Sigue intentando solo[^']*' \}/.test(i18n)) flag('journey.saveRetry no longer says it keeps trying (EN + ES): if the retry changed, change the words and this pin together');
  if (!bad) ok('Journey "Not saved yet": floats on screen, retries every SAVE_RETRY_MS and when back online, EN + ES say so');
}

/* 1el. MANAGE SHOWS ONE SECTION AT A TIME, STUDENTS FIRST (Jonathan, 2026-11-15). teacher-manage-layout.js is RUN
   here (a VM): its four sections in order (Students, Accounts, Song files, Backup), Students opens when this browser
   has nothing saved, saved junk, or storage that throws; a saved section opens when it is one of the four; exactly
   one tab is selected and exactly one section is not hidden, and each section holds what it was given. Source pins:
   all 3 of renderTeacherManage's paints go through teacherManageLayoutHtml, and the dashboard's "Open Manage" (requests
   to join) opens Accounts. A browser walk of every section: tools/manage-layout-smoke.mjs.
   2026-12-07 (Jonathan: Built songs, Song files and Backup each their own page; "the set up part of the menu could be
   manage and everything else can live under that"): FIVE sections, Built songs its own after Song files, and the
   sidebar's "Set up" group is now "Manage": TEACHER_NAV (teacher-core.js) holds one item per section, in this order,
   each ['manage', <the section's label>, <key>], then Games; the group starts open. Later 2026-12-07: SIX, Lyric
   sheets (teacher-sheets.js) after Built songs.
   2026-12-13 (Jonathan picked the console review's new left panel): five rail groups (In class, Songs, Students, Manage,
   Behind the scenes). Manage's rail group is Roster, Who gets in, Games on/off, Backup; Song files and Import a song sit in
   the second fold (Behind the scenes, starts folded), Lyric sheets in Songs. The tab strip is Roster | Who gets in | Backup
   only: 3 tabs when a set-up section is shown, NONE when Song files, Import a song or Lyric sheets is. */
const MANAGE_SECTIONS_WANT = ['students', 'accounts', 'songs', 'built', 'sheets', 'backup'];
const TABS_WANT = ['students', 'accounts', 'backup'];   // 2026-12-13: the strip carries only the set-up sections
const MANAGE_LABELS_WANT = ['Roster', 'Who gets in', 'Song files', 'Import a song', 'Lyric sheets', 'Backup'];   // 2026-12-07: + Lyric sheets (teacher-sheets.js)
function checkManageLayout() {
  head('1el. Manage: one section at a time, Students by default');
  let bad = 0;
  const flag = m => { err(`1el: ${m}`); TALLY.problems++; bad++; };
  const read = f => { try { return readFileSync(join(ROOT, f), 'utf8'); } catch { flag(`${f} is missing`); return ''; } };
  const src = read('teacher-manage-layout.js'), manage = read('teacher-manage.js'), acc = read('teacher-accounts.js');
  if (!src) return;
  const run = stored => {
    const ls = stored === 'THROW' ? { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } } : { getItem: () => stored, setItem() {} };
    const box = { localStorage: ls, escHtml: s => String(s), escAttr: s => String(s), teacherBackupLastLine: () => ({ due: false }), teacherView: 'manage' };
    vm.createContext(box);
    vm.runInContext(src + `\n;this.__out = { keys: TEACHER_MANAGE_SECTIONS.map(s => s[0]), def: TEACHER_MANAGE_DEFAULT,
      labels: TEACHER_MANAGE_SECTIONS.map(s => s[1]),
      html: teacherManageLayoutHtml({ accounts: '<i>ACC</i>', songs: '<i>SONGS</i>', built: '<i>BUILT</i>', sheets: '<i>SHEETS</i>', backup: '<i>BACKUP</i>' }, '<i>STUDENTS</i>') };`, box, { filename: 'teacher-manage-layout.js (1el)' });
    return box.__out;
  };
  const shown = html => {
    const tabs = [...html.matchAll(/<button [^>]*role="tab"[^>]*data-manage-tab="(\w+)"[^>]*aria-selected="(true|false)"/g)].map(m => [m[1], m[2] === 'true']);
    const panes = [...html.matchAll(/<div role="(?:tabpanel|region)"[^>]*data-manage-pane="(\w+)"( hidden)?>(.*?)<\/div>(?=<div role="(?:tabpanel|region)"|$)/g)].map(m => [m[1], !m[2], m[3]]);
    return { tabs, panes, tab: tabs.filter(t => t[1]).map(t => t[0]), pane: panes.filter(p => p[1]).map(p => p[0]) };
  };
  const cases = [['nothing saved', null, 'students'], ['saved junk', 'constructor', 'students'], ['storage throws', 'THROW', 'students'], ['saved Accounts', 'accounts', 'accounts'], ['saved Backup', 'backup', 'backup']];
  const noStrip = [['saved Song files', 'songs'], ['saved Import a song', 'built'], ['saved Lyric sheets', 'sheets']];
  let n = 0, labels = null;
  for (const [name, stored, want] of cases) {
    let r;
    try { r = run(stored); } catch (e) { flag(`teacher-manage-layout.js would not run (${name}): ${e.message}`); return; }
    if (r.keys.join() !== MANAGE_SECTIONS_WANT.join()) { flag(`the sections are [${r.keys.join(', ')}]; want [${MANAGE_SECTIONS_WANT.join(', ')}] in that order`); return; }
    if (r.def !== 'students') { flag(`TEACHER_MANAGE_DEFAULT is '${r.def}'; Manage opens on Students by default (Jonathan, 2026-11-15)`); return; }
    const s = shown(r.html);
    const N = MANAGE_SECTIONS_WANT.length, T = TABS_WANT.length;
    if (s.tabs.length !== T || s.panes.length !== N) { flag(`${name}: drew ${s.tabs.length} tabs and ${s.panes.length} sections; want ${T} and ${N}`); continue; }
    if (s.tabs.map(t => t[0]).join() !== TABS_WANT.join()) { flag(`${name}: the tabs are [${s.tabs.map(t => t[0]).join(', ')}]; want [${TABS_WANT.join(', ')}] (Roster | Who gets in | Backup)`); continue; }
    if (s.tab.join() !== want || s.pane.join() !== want) flag(`${name}: selected tab [${s.tab.join(', ')}], shown section [${s.pane.join(', ')}]; want exactly '${want}'`);
    const own = { students: 'STUDENTS', accounts: 'ACC', songs: 'SONGS', built: 'BUILT', sheets: 'SHEETS', backup: 'BACKUP' };
    for (const [k, , inner] of s.panes) if (inner !== `<i>${own[k]}</i>`) flag(`${name}: section '${k}' holds "${inner.slice(0, 60)}", not what it was given`);
    n++;
    if (n === 1) labels = r.labels;
  }
  let nNoStrip = 0;
  for (const [name, stored] of noStrip) {
    let r;
    try { r = run(stored); } catch (e) { flag(`teacher-manage-layout.js would not run (${name}): ${e.message}`); return; }
    const s = shown(r.html);
    if (s.tabs.length !== 0 || /data-manage-tabs/.test(r.html)) flag(`${name}: drew ${s.tabs.length} tabs; Song files, Import a song and Lyric sheets are pages of their own and carry NO tab strip`);
    else if (s.pane.join() !== stored) flag(`${name}: shown section [${s.pane.join(', ')}]; want '${stored}'`);
    else nNoStrip++;
  }
  if (labels && labels.join() !== MANAGE_LABELS_WANT.join()) flag(`the section labels are [${(labels || []).join(', ')}]; want [${MANAGE_LABELS_WANT.join(', ')}] (2026-12-13)`);
  /* The sidebar's Manage group (2026-12-13): Roster, Who gets in, Games on/off, Backup; the second fold, Behind the scenes, holds
     Song files and Import a song; Lyric sheets is in Songs. Labels are the sections' own (the page title reads them). */
  const core = read('teacher-core.js');
  const navM = /\nconst TEACHER_NAV=\[([\s\S]*?)\n\];/.exec(core);
  const line = navM ? (navM[1].split('\n').find(l => /group:'Manage'/.test(l)) || '') : '';
  const lineBack = navM ? (navM[1].split('\n').find(l => /group:'Behind the scenes'/.test(l)) || '') : '';
  const itemsOf = l => [...l.matchAll(/\['(\w+)','([^']*)'(?:,'(\w+)')?\]/g)].map(m => [m[1], m[2], m[3] || '']);
  const items = itemsOf(line);
  const lab = k => (labels || [])[MANAGE_SECTIONS_WANT.indexOf(k)];
  const wantItems = [['manage', lab('students'), 'students'], ['manage', lab('accounts'), 'accounts'], ['games', 'Games on/off', ''], ['manage', lab('backup'), 'backup']];
  const wantBack = itemsOf(lineBack).filter(i => i[0] === 'manage');
  if (JSON.stringify(wantBack) !== JSON.stringify([['manage', lab('songs'), 'songs'], ['manage', lab('built'), 'built']])) flag(`the "Behind the scenes" group's Manage items are ${JSON.stringify(wantBack)}; want Song files then Import a song, with the sections' labels`);
  if (!/group:'Songs'[^\n]*\['manage','Lyric sheets','sheets'\]/.test(navM ? navM[1] : '')) flag(`the Songs group must carry ['manage','Lyric sheets','sheets']`);
  if (!/group:'Behind the scenes', fold:'backstage'/.test(navM ? navM[1] : '') || !/gc-teacher-side-backstage'\)==='1'/.test(core)) flag(`the "Behind the scenes" fold (key 'gc-teacher-side-backstage', '1' = open) must start folded`);
  if (!line) flag(`teacher-core.js TEACHER_NAV has no group:'Manage' (the sidebar group that replaced "Set up", 2026-12-07)`);
  else if (JSON.stringify(items) !== JSON.stringify(wantItems)) flag(`the sidebar's Manage group is ${JSON.stringify(items)}; want Roster, Who gets in, Games on/off, Backup: ${JSON.stringify(wantItems)}`);
  /* Every sidebar item has its icon (teacherNavItemHtml: TEACHER_NAV_ICON[v-sec] for a Manage section, else [v]); Lyric sheets
     had none until 2026-12-07 (review item 14). */
  const iconM = /\nconst TEACHER_NAV_ICON=\{([\s\S]*?)\n\};/.exec(core);
  const icons = new Set(iconM ? [...iconM[1].matchAll(/^\s*'?([\w-]+)'?:'</gm)].map(m => m[1]) : []);
  const allItems = navM ? [...navM[1].matchAll(/\['(\w+)','([^']*)'(?:,'(\w+)')?\]/g)].map(m => m[3] && m[3] !== 'students' ? m[1] + '-' + m[3] : m[1]) : [];
  const noIcon = allItems.filter(k => !icons.has(k));
  if (!iconM || !allItems.length) flag(`could not read TEACHER_NAV_ICON or TEACHER_NAV in teacher-core.js (renamed? this check went blind)`);
  else if (noIcon.length) flag(`sidebar item(s) with no icon in TEACHER_NAV_ICON: ${noIcon.join(', ')}`);
  if (/group:'Set up'/.test(navM ? navM[1] : '')) flag(`TEACHER_NAV still has a "Set up" group: it became "Manage" (2026-12-07)`);
  if (!/\nlet teacherSideGroupOpen=true;\ntry\{ teacherSideGroupOpen=localStorage\.getItem\('gc-teacher-side-manage'\)!=='0'; \}catch\(e\)\{\}/.test(core)) flag(`the sidebar's Manage group must start open: let teacherSideGroupOpen=true; then localStorage 'gc-teacher-side-manage' !== '0'`);
  if (!/if\(navBtn && navBtn\.dataset\.manageSection\)\{ teacherManageOpen\(navBtn\.dataset\.manageSection\); return; \}/.test(core)) flag(`a sidebar Manage item no longer opens Manage on its section (teacherShellClick: teacherManageOpen(navBtn.dataset.manageSection))`);
  const paints = (manage.match(/box\.innerHTML=teacherManageLayoutHtml\(panes, head\+/g) || []).length;
  if (paints !== 3) flag(`renderTeacherManage paints through teacherManageLayoutHtml ${paints} times; want all 3 (no students, all archived, the roster)`);
  if (!/data-access-open\]'\)\) teacherManageOpen\('accounts'\);/.test(acc)) flag(`the dashboard's "Open Manage" (requests to join, teacher-accounts.js) no longer opens Manage on Accounts (teacherManageOpen('accounts'))`);
  if (!bad) ok(`Manage: ${n} of ${cases.length} storage cases open the right one of ${MANAGE_SECTIONS_WANT.length} sections (Roster by default); 3 of 3 paints sectioned; "Open Manage" → Accounts; the sidebar's Manage group lists Roster, Who gets in, Games on/off, Backup (open by default), Behind the scenes holds Song files and Import a song (folded); tab strip: 3 tabs on ${n} set-up cases, none on ${nNoStrip} of ${noStrip.length} song pages; ${allItems.length} of ${allItems.length} sidebar items have an icon`);
}

/* 1ei. The Games page is grouped by what each game teaches (Jonathan, 2026-11-14): chord switching, rhythm and
   tempo, finger strength, the notes on the low E and A strings, then the other games in a closed "More games".
   The table is GAMES_GROUPS in coach-hub.js. The real GAMES_META, GAMES_GROUPS and gamesHubGroupsHtml are RUN
   here (a VM, t() returns the key): every GAMES_META key is in exactly one group (a new game with no group fails
   and says where to add it), no group names a game that does not exist, the five group keys in their order, the
   fold is the last group, the page's first card is Open Chord Switch ('fvnext'; Jonathan, 2026-12-21, ahead of Power Chord Switch and Change Up), the cards come out in the table's order
   and count, five level-3 headings, and "More games" renders closed with its count. Source pins: openGamesScreen
   closes it before drawing the hub (every visit), gamesRenderHub draws from gamesHubGroupsHtml, each card shows
   its "what you need" tag from gamesNeedHtml (run for every game: "Needs a quiet room" for the mic games, pinned in
   GAMES_MIC_KEYS; 2026-12-03), the fold stores nothing, and the five headings are in
   i18n.js in both languages. tools/smoke.mjs opens the fold and a game in it for real. */
const GAMES_GROUP_KEYS = ['chords', 'rhythm', 'fingers', 'notes', 'more'];
const GAMES_MIC_KEYS = ['power', 'fret', 'cc', 'radar', 'noterunner', 'fretrunner', 'fingergym', 'simonguitar'];
function checkGamesGroups() {
  head('1ei. Games page groups: every game in one group, Open Chord Switch first, "More games" closed');
  let bad = 0;
  const flag = m => { err(`1ei: ${m}`); TALLY.problems++; bad++; };
  let src = '';
  try { src = readFileSync(join(ROOT, 'coach-hub.js'), 'utf8'); } catch { flag('coach-hub.js is missing'); return; }
  const start = src.indexOf('const gIco =');
  const fnAt = src.search(/function\s+gamesHubGroupsHtml\s*\(/);
  const body = jsFunctionBody(src, 'gamesHubGroupsHtml');
  if (start < 0 || fnAt < start || !body) { flag('could not cut gIco … GAMES_META … GAMES_GROUPS … gamesHubGroupsHtml out of coach-hub.js (renamed or moved? this check went blind)'); return; }
  const cut = src.slice(start, src.indexOf(body, fnAt) + body.length);
  const box = { t: (k, p) => (p && p.n !== undefined ? `${k}#${p.n}` : k), gcIco: () => '<svg></svg>' };
  let r;
  try {
    vm.createContext(box);
    vm.runInContext(cut + `
;this.__out = { meta: GAMES_META.map(g => g.key), groups: GAMES_GROUPS.map(g => ({ key: g.key, fold: !!g.fold, games: g.games.slice(), headKey: g.headKey })),
  html: gamesHubGroupsHtml(g => '<button class="games-card" data-k="' + g.key + '"></button>'), closedAtLoad: gamesMoreOpen === false };`, box, { filename: 'coach-hub.js (1ei cut)' });
    r = box.__out;
  } catch (e) { flag(`the Games page grouping would not run: ${e.message}`); return; }
  const where = {};
  for (const g of r.groups) for (const k of g.games) (where[k] = where[k] || []).push(g.key);
  for (const k of r.meta) {
    if (!where[k]) flag(`game '${k}' is in GAMES_META but in no group: add it to the grouping table GAMES_GROUPS in coach-hub.js, under the heading that says what it teaches (or in 'more')`);
    else if (where[k].length > 1) flag(`game '${k}' is in ${where[k].length} groups (${where[k].join(', ')}): each game sits in exactly one`);
  }
  for (const k of Object.keys(where)) if (!r.meta.includes(k)) flag(`GAMES_GROUPS names '${k}', which is not a GAMES_META key`);
  const keys = r.groups.map(g => g.key);
  if (keys.join(',') !== GAMES_GROUP_KEYS.join(',')) flag(`the groups are [${keys.join(', ')}]; Jonathan's grouping is [${GAMES_GROUP_KEYS.join(', ')}] in that order (2026-11-14)`);
  const folds = r.groups.filter(g => g.fold).map(g => g.key);
  if (folds.join() !== 'more' || keys[keys.length - 1] !== 'more') flag(`"More games" ('more') must be the one fold and the last group (folds: [${folds.join(', ')}])`);
  const order = [...r.html.matchAll(/data-k="([^"]+)"/g)].map(m => m[1]);
  const want = r.groups.flatMap(g => g.games);
  if (order[0] !== 'fvnext' || order[1] !== 'power' || order[2] !== 'cc') flag(`the first cards on the Games page are [${order.slice(0, 3).join(', ')}]; Open Chord Switch ('fvnext') is first, then Power Chord Switch ('power') and Change Up ('cc') (Jonathan, 2026-12-21; it was Power Chord Switch first, 2026-11-04 and 2026-12-03)`);
  if (order.join() !== want.join() || order.length !== r.meta.length) flag(`the page draws ${order.length} cards [${order.join(', ')}]; the table has ${want.length} and GAMES_META ${r.meta.length}`);
  const heads = [...r.html.matchAll(/<(\w+) class="games-section-head" role="heading" aria-level="3">([^<]*)</g)].map(m => m[2]);
  const wantHeads = r.groups.map(g => g.fold ? `${g.headKey}#${g.games.length}` : g.headKey);
  if (heads.join() !== wantHeads.join()) flag(`the headings drawn are [${heads.join(', ')}]; want one level-3 heading per group [${wantHeads.join(', ')}] (the fold's with its count)`);
  const det = r.html.match(/<details\b[^>]*>/g) || [];
  if (det.length !== 1) flag(`${det.length} <details> on the Games page; want exactly one, "More games"`);
  else if (/\sopen(\s|>|=)/.test(det[0]) || !r.closedAtLoad) flag(`"More games" renders open (${det[0]}); it opens closed on every visit`);
  const fold = r.html.match(/<details\b[\s\S]*?<\/details>/);
  if (fold && !/<summary class="games-more-summary"><span class="games-section-head" role="heading" aria-level="3">/.test(fold[0])) flag('"More games" heading must sit INSIDE its <summary> (a heading role on the summary hides the control)');
  const foldGames = r.groups.find(g => g.fold);
  if (fold && foldGames && [...fold[0].matchAll(/data-k="([^"]+)"/g)].map(m => m[1]).join() !== foldGames.games.join()) flag('the cards inside "More games" are not the fold group\'s games');
  /* Source pins: the rest of the wiring. */
  const open = jsFunctionBody(src, 'openGamesScreen') || '';
  if (!/gamesMoreOpen\s*=\s*false;[^]*?gamesShow\('hub'\)/.test(open)) flag('openGamesScreen must set gamesMoreOpen = false before gamesShow(\'hub\'): "More games" opens closed on every visit');
  const hub = jsFunctionBody(src, 'gamesRenderHub') || '';
  if (!/\$\{gamesHubGroupsHtml\(card\)\}/.test(hub)) flag('gamesRenderHub no longer draws the cards through gamesHubGroupsHtml(card)');
  if (/GAMES_META\.filter\(\s*g\s*=>\s*!?g\.guitar\s*\)/.test(hub)) flag('gamesRenderHub still splits the page by the guitar flag (the two old sections)');
  if (!/<span class="games-card-foot">\$\{gamesNeedHtml\(g\)\}/.test(hub)) flag('each card must show its "what you need" tag through gamesNeedHtml(g) (games-card-foot)');
  /* The tag itself, RUN for every game (2026-12-03, ideas item 8: his room is loud): a mic game says "Needs a quiet
     room", a guitar game the mic does not grade (Riff Roulette) "Grab your guitar", the rest "No guitar needed". The
     mic games are pinned: a new game the mic grades gets mic:true and joins GAMES_MIC_KEYS. */
  const needSrc = jsFunctionBody(src, 'gamesNeedHtml');
  if (!needSrc) flag('gamesNeedHtml is gone from coach-hub.js (the card\'s "Needs a quiet room" / "Grab your guitar" / "No guitar needed" tag)');
  else {
    const nbox = { t: k => k, GAMES_META: null, gcIco: () => '<svg></svg>' };
    try {
      vm.createContext(nbox);
      vm.runInContext(cut + `
;function gamesNeedHtml(g)${needSrc}
;this.__need = GAMES_META.map(g => ({ key: g.key, mic: !!g.mic, guitar: !!g.guitar, html: gamesNeedHtml(g) }));`, nbox, { filename: 'coach-hub.js (1ei need cut)' });
      const rows = nbox.__need;
      const mics = rows.filter(g => g.mic).map(g => g.key).sort();
      if (mics.join() !== [...GAMES_MIC_KEYS].sort().join()) flag(`the games marked mic:true are [${mics.join(', ')}]; the games the mic grades are [${GAMES_MIC_KEYS.join(', ')}]`);
      let tagged = 0;
      for (const g of rows) {
        const want = g.mic ? 'games.hub.needsQuiet' : g.guitar ? 'games.hub.sectionGuitar' : 'games.hub.sectionNoGuitar';
        const others = ['games.hub.needsQuiet', 'games.hub.sectionGuitar', 'games.hub.sectionNoGuitar'].filter(k => k !== want);
        if (g.mic && !g.guitar) flag(`'${g.key}' has mic:true but not guitar:true`);
        if (!g.html.includes('class="games-card-need') || !g.html.includes(want) || others.some(k => g.html.includes(k))) flag(`'${g.key}' card tag is ${JSON.stringify(g.html)}; want ${want} only`);
        else tagged++;
      }
      if (!bad) ok(`1ei: ${tagged} of ${rows.length} card tags right (${mics.length} "Needs a quiet room", ${rows.filter(g => !g.mic && g.guitar).length} "Grab your guitar", ${rows.filter(g => !g.guitar).length} "No guitar needed")`);
    } catch (e) { flag(`gamesNeedHtml would not run: ${e.message}`); }
  }
  const toggle = jsFunctionBody(src, 'gamesOnMoreToggle') || '';
  if (!toggle || /Storage|save[A-Z(]|progress|currentUser/.test(toggle + body)) flag('"More games" must store nothing: gamesOnMoreToggle and gamesHubGroupsHtml touch no storage, save or progress');
  let i18n = '';
  try { i18n = readFileSync(join(ROOT, 'i18n.js'), 'utf8'); } catch { flag('i18n.js is missing'); }
  for (const g of r.groups) {
    const m = i18n.match(new RegExp(`'${g.headKey.replace(/\./g, '\\.')}':\\s*\\{\\s*en:\\s*'([^']*)',\\s*es:\\s*'([^']*)'`));
    if (!m || !m[1] || !m[2]) flag(`${g.headKey} needs both en and es in i18n.js`);
    else if (g.fold && !(m[1].includes('{n}') && m[2].includes('{n}'))) flag(`${g.headKey} must show the count ({n}) in both languages`);
  }
  if (!bad) ok(`1ei: ${r.meta.length} of ${r.meta.length} games in exactly one of ${r.groups.length} groups [${keys.join(', ')}], first three cards ${order.slice(0, 3).join(", ")}, ${order.length} cards in table order, ${heads.length} level-3 headings, "More games (${foldGames.games.length})" closed, stores nothing`);
}

/* 1da. Title boxes are headings for screen readers (2026-11-13, research 2 item 1). Most screen-reader users
   move through a page by its headings, and the site drew its titles as styled <div>/<span> boxes. They keep
   their tag and class (nothing looks different) and carry role="heading" aria-level="N": the header's <h1>
   is level 1, a page, view or dialog title 2, its sections 3 (4 under m4w2's Part headings), the console's
   deeper sections 4 to 6.
   Ratchet: every element with a class in HEADING_CLASSES, in the app parts, coach-hub.js, the console parts
   and index.html, is an <h1>..<h6> or has the role with a level, so a new title box of a listed kind fails;
   so does a listed class set through the DOM (className / classList.add / setAttribute('class')) with no
   heading role set right after it, since the scan cannot read that. Every role="heading" has one role
   attribute and a level 1..6, sits on no button, link, summary or form control (the role would hide the
   control), on nothing clickable or focusable (tabindex, onclick), not inside a <button> or <a> of the same
   markup, and on no <h*> tag. Each kind's levels and counts are pinned (HEADING_ROLE_PINS: a lost heading, a
   new one, a changed level or a swap between kinds all fail). The module folds are EXECUTED: caModFoldHtml
   turns a module's heading <div> into its fold's <summary>, which must lose the role, for both callers (the
   Completed fold, on the real caModuleHeadHtml, keeps the module name as one level-3 heading INSIDE the
   summary; the Unfinished fold's tag from activities-list.js, which has no such span, keeps none: a wrapper there
   would change what .ca-mod-head>span:first-child styles). The same run pins which fold starts OPEN
   (2026-11-16): only the newest module, unless the student opened or closed it, or it holds the open card
   or a Level up swap (FOLD_DEFAULT_CASES cases rendered through both real callers, the student's choice made
   by the real caOnModFoldToggle on the fold's own data-fold-key). */
const HEADING_CLASSES = ['set-eyebrow-title', 'stp-sec-label', 'stp-part-title', 'jl-title', 'review-head',
  'mr-assess-head', 'ca-today-head', 'ca-hero-title', 'ca-card-title', 'ca-mod-head', 'resume-title',
  'rp-meta-title', 'games-logo', 'games-section-head', 'games-game-title', 'tp-title',
  't-title', 'ta-list-title', 't-board-head', 'ta-roll-head', 'ta-set-head', 'stu-section-head', 'stu-set-head', 'stu-detail-name'];
/* Each kind (its listed class, else its first class, else its tag) -> 'levelxcount ...' in source order of levels. */
const HEADING_ROLE_PINS = {
  '<span>': '2x1 3x1 4x1', 'ca-card-title': '3x2', 'ca-hero-title': '3x2', 'ca-mod-head': '3x3', 'ca-today-head': '3x2',
  'games-game-title': '3x1', 'games-logo': '2x2', 'games-section-head': '3x1', 'jl-title': '3x1', 'mr-assess-head': '3x1',
  'kp-mod-head': '4x1', 'resume-title': '3x1', 'review-head': '3x1', 'rp-meta-title': '2x1',
  'set-eyebrow-title': '2x1', 'stp-part-title': '3x1', 'stp-sec-label': '3x1 4x1', 'stu-detail-name': '3x1',
  'stu-section-head': '3x3 4x6 5x2', 'stu-set-head': '6x1', 'ta-set-head': '3x1', 't-board-forunit-head': '4x1', 't-board-head': '3x2', 't-scard-lbl': '3x3 5x2', 't-title': '2x1',
  'ta-list-title': '3x1', 'ta-roll-head': '3x1', 'tp-title': '2x3',
};
/* How many open / closed cases the module-fold run below makes (which fold starts open). */
const FOLD_DEFAULT_CASES = 13;
const HEADING_ROLE_TOTAL = Object.values(HEADING_ROLE_PINS).reduce((n, v) => n + v.split(' ').reduce((m, x) => m + +x.split('x')[1], 0), 0);
function a11yScanTags(src) {
  const out = [];
  for (const m of src.matchAll(/<([a-zA-Z][a-zA-Z0-9]*)\b/g)) {
    if (src[m.index - 1] === '^') continue;   // a regex source (caModFoldHtml's replace), not markup
    let i = m.index + m[0].length, depth = 0, quote = null;
    for (; i < src.length && i - m.index < 4000; i++) {
      const c = src[i];
      if (depth) { if (c === '{') depth++; else if (c === '}') depth--; continue; }
      if (src.startsWith('${', i)) { depth = 1; i++; continue; }
      if (quote) { if (c === quote) quote = null; continue; }
      if (c === '"' || (c === "'" && src[i - 1] === '=')) { quote = c; continue; }
      if (c === '>') break;
    }
    const text = src.slice(m.index, i + 1);
    const cls = /\bclass=(["'])((?:(?!\1)[^$]|\$\{[^}]*\})*)\1/.exec(text);
    out.push({ tag: m[1].toLowerCase(), text, at: m.index, line: src.slice(0, m.index).split('\n').length,
      classes: cls ? cls[2].replace(/\$\{[^}]*\}/g, ' ').split(/\s+/).filter(Boolean) : [] });
  }
  return out;
}
/* Is position `at` inside an open <button> or <a> of the same markup (a JS template or string, else the file)? */
function a11yInsideControl(src, at, isJs) {
  const from = isJs ? src.lastIndexOf('`', at - 1) + 1 : 0;
  const seg = src.slice(from, at);
  const last = re => { let k = -1; for (const m of seg.matchAll(re)) k = m.index; return k; };
  return last(/<button\b/g) > last(/<\/button>/g) || last(/<a[\s>]/g) > last(/<\/a>/g);
}
function checkTitleHeadings() {
  head('1da. Title boxes carry a heading role (screen readers)');
  let bad = 0, roles = 0, titled = 0;
  const flag = m => { err(`1da: ${m}`); TALLY.problems++; bad++; };
  const files = [...siteParts('app.js', ROOT), 'coach-hub.js', ...siteParts('teacher.js', ROOT), 'index.html'];
  const perClass = Object.fromEntries(HEADING_CLASSES.map(c => [c, 0]));
  const kinds = {};
  for (const f of files) {
    let src;
    try { src = readFileSync(join(ROOT, f), 'utf8'); } catch { flag(`${f} is missing: title headings NOT checked there`); continue; }
    const isJs = f.endsWith('.js');
    for (const tg of a11yScanTags(src)) {
      const isH = /^h[1-6]$/.test(tg.tag);
      const role = /\srole="heading"/.test(tg.text);
      const lvl = (/\saria-level="(\d)"/.exec(tg.text) || [])[1];
      const control = /^(button|a|summary|input|select|textarea|label|details)$/.test(tg.tag) || /\srole="(button|link|checkbox|radio|tab)"/.test(tg.text);
      const hit = tg.classes.filter(c => c in perClass);
      /* A control wearing a title class (the module fold's <summary>) is checked the other way: no role. */
      if (hit.length && !control) {
        hit.forEach(c => perClass[c]++); titled++;
        if (!isH && !(role && lvl)) flag(`${f}:${tg.line}: <${tg.tag} class="${hit.join(' ')}"> is a title box with no role="heading" aria-level="N" (add both; keep the tag and class so nothing looks different)`);
      }
      if (role) {
        roles++;
        const kind = hit[0] || tg.classes[0] || `<${tg.tag}>`;
        kinds[kind] = kinds[kind] || {};
        kinds[kind][lvl || '?'] = (kinds[kind][lvl || '?'] || 0) + 1;
        if (!lvl || +lvl < 1 || +lvl > 6) flag(`${f}:${tg.line}: role="heading" with no aria-level 1..6`);
        if ((tg.text.match(/\srole=/g) || []).length > 1) flag(`${f}:${tg.line}: two role attributes on one tag (the browser keeps the first): ${tg.text.slice(0, 120)}`);
        if (isH) flag(`${f}:${tg.line}: <${tg.tag}> is already a heading; drop the role`);
        if (control)
          flag(`${f}:${tg.line}: role="heading" on a <${tg.tag}> control would hide it from a screen reader: put the role on the title text inside`);
        if (/\s(?:tabindex|onclick)=/.test(tg.text))
          flag(`${f}:${tg.line}: role="heading" on something clickable or focusable (tabindex / onclick): a screen reader would read a heading and never offer the control`);
        if (a11yInsideControl(src, tg.at, isJs))
          flag(`${f}:${tg.line}: role="heading" inside a <button> or <a>: a heading inside a control hides the control's role`);
      }
    }
    /* A title box made through the DOM cannot be read by the scan above: it must set its role right there. */
    if (isJs) for (const m of src.matchAll(/(?:\.className\s*=\s*|\.classList\.add\(\s*|\.setAttribute\(\s*['"]class['"]\s*,\s*)(['"`])([^'"`]*)\1/g)) {
      const hit = m[2].split(/[\s,'"]+/).filter(c => c in perClass);
      if (hit.length && !/setAttribute\(\s*['"]role['"]\s*,\s*['"]heading['"]\s*\)/.test(src.slice(m.index, m.index + 400)))
        flag(`${f}:${src.slice(0, m.index).split('\n').length}: a ${hit.join(' ')} title box made through the DOM with no setAttribute('role', 'heading') (and aria-level) right after it`);
    }
  }
  const none = HEADING_CLASSES.filter(c => !perClass[c]);
  if (none.length) flag(`no element found with class ${none.join(', ')}: renamed? Update HEADING_CLASSES (the ratchet went blind for it)`);
  const kindPins = Object.fromEntries(Object.entries(kinds).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, Object.keys(v).sort().map(l => `${l}x${v[l]}`).join(' ')]));
  for (const k of new Set([...Object.keys(kindPins), ...Object.keys(HEADING_ROLE_PINS)]))
    if (kindPins[k] !== HEADING_ROLE_PINS[k]) flag(`role="heading" on ${k}: levels x counts ${kindPins[k] || 'none'}, HEADING_ROLE_PINS pins ${HEADING_ROLE_PINS[k] || 'none'} (a heading lost, added, moved to another kind or given another level: fix it, or change the pin on purpose)`);
  if (roles !== HEADING_ROLE_TOTAL) flag(`${roles} elements carry role="heading", HEADING_ROLE_PINS adds up to ${HEADING_ROLE_TOTAL}`);
  /* The module folds: run the real caModFoldHtml on both callers' heading html. */
  let foldsRun = 0, foldDefaults = 0;
  try {
    const a2 = siteSource('app.js', ROOT);
    const fold = /function caModFoldHtml\([^)]*\)\{[\s\S]*?\n\}/.exec(a2);
    const doneHead = /function caModuleHeadHtml\([^)]*\)\{[\s\S]*?\n\}/.exec(a2);
    const todoTag = (/function headHtml\(sec\)\{[\s\S]*?\? `(<div class="ca-mod-head"[^>]*>)/.exec(a2) || [])[1];
    if (!fold || !doneHead || !todoTag) flag('could not find caModFoldHtml, caModuleHeadHtml or headHtml\'s tag: the module folds NOT checked');
    else {
      const sb = { caOpenId: null, caModFoldOpen: {}, escAttr: x => String(x), escHtml: x => String(x), t: (k, p) => k === 'ca.moduleHead' ? `Module ${p.n} — ${p.mod}` : `${p.done} of ${p.total}`,
        tf: (o, f) => o[f], caIsVisible: () => true, classActivities: { a: true } };
      const sec = 'var sec = { mod: { num: 4, name: "Open Chords" }, ids: ["a", "b"] };';
      const runs = [['the Completed fold (caModuleHeadHtml)', `${fold[0]}; ${doneHead[0]}; ${sec} caModFoldHtml('done', sec, caModuleHeadHtml(sec, { a: {}, b: {} }), '<CARDS/>', [], 4, null)`, 1],
        ['the Unfinished fold (headHtml in activities-list.js)', `${fold[0]}; ${sec} caModFoldHtml('todo', sec, ${JSON.stringify(todoTag + 'Module 4 — Open Chords</div>')}, '<CARDS/>', [], 4, null)`, 0]];
      for (const [what, code, inside] of runs) {
        const out = String(vm.runInNewContext(code, sb));
        foldsRun++;
        const summary = (/<summary\b[^>]*>[\s\S]*<\/summary>/.exec(out) || [''])[0];
        const heads = summary.match(/<span role="heading" aria-level="3"[^>]*>Module 4 — Open Chords<\/span>/g) || [];
        if (!/^<details[^>]*><summary class="ca-mod-head ca-mod-summary"[^>]*>[\s\S]*<\/summary><CARDS\/><\/details>$/.test(out) || /<summary[^>]*\srole=/.test(out))
          flag(`${what}: caModFoldHtml no longer turns the module heading into a clean <summary> (a <summary> with role="heading" stops being the fold's button): got ${out.slice(0, 200)}`);
        else if (heads.length !== inside || (summary.match(/role="heading"/g) || []).length !== inside)
          flag(`${what}: the <summary> holds ${(summary.match(/role="heading"/g) || []).length} heading(s), want ${inside}${inside ? ' (the module name, level 3)' : ''}: ${summary.slice(0, 240)}`);
      }
      /* Which fold starts OPEN (Friday check 2026-11-16: `sec.mod.num === newest` could become `true` or `false` and nothing above saw it).
         Rendered through the two REAL call sites (review of 2026-11-16: cases that called caModFoldHtml themselves stayed green when a caller
         passed the wrong `newest` or no `swap`): the Completed fold is the real caFinishedGroupHtml; the Unfinished fold is the two statements
         of the page's renderer that build its body (`const restNewest = …; const body = …;`), run as they are with the real headHtml. Modules
         3, 5, 4 and a group with no module, one context per case. Only the newest module starts open; a student's own open / close wins over
         that, and it is made the way the page makes it: the real caOnModFoldToggle, given the data-fold-key the fold was rendered with (which
         must be "<fold>:<module>"); a fold holding the open card (caOpenId) or a Level up swap is open whatever was set. */
      const J = JSON.stringify;
      const parts = { caNewestModNum: /function caNewestModNum\([^)]*\)\{[\s\S]*?\n\}/.exec(a2), caOnModFoldToggle: /function caOnModFoldToggle\([^)]*\)\{[\s\S]*?\n\}/.exec(a2),
        caFinishedGroupHtml: /function caFinishedGroupHtml\([^)]*\)\{[\s\S]*?\n\}/.exec(a2), headHtml: /function headHtml\(sec\)\{[\s\S]*?\n\s*\}/.exec(a2),
        "the Unfinished fold's call site (const restNewest … const body …)": /const restNewest = [^\n]*\n(?:\s*const grid = [^\n]*\n)?\s*const body = restGroups\.some\([\s\S]*?\n\s*: (?:restFlat\.map\(|grid\(restFlat\))[^\n]*;\n/.exec(a2) };
      /* Every card on the page goes through caCardOut (app/activities.js, 2026-11-25: it notes how the open card
         was built, for caRedrawOpenCard); the real one runs here, with no render recording (caOpenRec null). */
      const cardOut = /function caCardOut\([^)]*\)\{[\s\S]*?\n\}/.exec(a2);
      const lost = Object.keys(parts).filter(k => !parts[k]).concat(cardOut ? [] : ['caCardOut']);
      if (lost.length) flag(`could not find ${lost.join(', ')}: which module fold starts open is NOT checked`);
      else {
        const order = [3, 5, 4];
        const groups = [...order.map(n => ({ sec: { mod: { num: n, name: 'M' + n }, ids: ['a' + n, 'b' + n] }, cards: [{ id: 'a' + n }, { id: 'b' + n }] })), { sec: { mod: null, ids: ['u1'] }, cards: [{ id: 'u1' }] }];
        const prelude = `${Object.values(parts).slice(0, 4).map(m => m[0]).join('\n')}\n${fold[0]}\n${doneHead[0]}\n${cardOut[0]}
          function __todoBody(restGroups, restFlat, swapIn, swap){ ${Object.values(parts)[4][0]}\n return body; }
          var __groups = ${J(groups)}, __byId = { z: { id: 'z' } }; __groups.forEach(g => g.cards.forEach(a => { __byId[a.id] = a; }));
          function __render(foldName, swap){
            const swapIn = a => (swap && a.id === swap.from) ? __byId[swap.to] : a, flat = __groups.reduce((x, g) => x.concat(g.cards), []);
            return foldName === 'todo' ? __todoBody(__groups, flat, swapIn, swap) : caFinishedGroupHtml(__groups, flat, __byId, swap);
          }
          function __toggle(foldKey, open){ caOnModFoldToggle({ dataset: { foldKey }, open, contains: () => false }); }`;
        const tagOf = (html, num) => (String(html).match(/<details class="ca-mod-fold"[^>]*>/g) || [])[order.indexOf(num)] || '';
        // [what, fold, module, the student's own toggles before it [fold, module, open], caOpenId, swap, open?]
        const cases = [
          ['Unfinished: the newest module, nothing set', 'todo', 5, [], null, null, true],
          ['Unfinished: an older module, nothing set', 'todo', 4, [], null, null, false],
          ['Completed: the newest module, nothing set', 'done', 5, [], null, null, true],
          ['Completed: an older module, nothing set', 'done', 3, [], null, null, false],
          ['Unfinished: the newest module after the student closed it', 'todo', 5, [['todo', 5, false]], null, null, false],
          ['Unfinished: an older module after the student opened it', 'todo', 4, [['todo', 4, true]], null, null, true],
          ['Completed: the newest module after the student closed it', 'done', 5, [['done', 5, false]], null, null, false],
          ['Unfinished: the newest module, closed in the Completed fold only', 'todo', 5, [['done', 5, false]], null, null, true],
          ['Unfinished: an older module holding the open card', 'todo', 4, [], 'b4', null, true],
          ['Unfinished: an older module the student closed, holding the open card', 'todo', 4, [['todo', 4, false]], 'b4', null, true],
          ['Unfinished: an older module holding a Level up swap', 'todo', 3, [], null, { from: 'a3', to: 'z' }, true],
          ['Completed: an older module holding a Level up swap', 'done', 4, [], null, { from: 'b4', to: 'z' }, true],
          ['Unfinished: an older module when the open card and the swap are in other modules', 'todo', 4, [], 'a5', { from: 'a3', to: 'z' }, false]];
        for (const [what, foldName, num, toggles, openId, swap, want] of cases) {
          const c = vm.createContext({ caOpenId: openId, caOpenRec: null, caModFoldOpen: {}, caFinishedOpen: false, snipState: null, pcState: null, songFileCancelWaitIn() {}, caStopRoundsIn() {},
            escAttr: x => String(x).replace(/"/g, '&quot;'), escHtml: x => String(x), t: k => k, tf: (o, f) => o[f], caIsVisible: () => true, classActivities: {}, caActivityCardHtml: a => `<CARD ${a.id}/>`, caKindRowHtml: a => `<CARD ${a.id}/>` });
          vm.runInContext(prelude, c);
          for (const [tFold, tNum, tOpen] of toggles) {
            const shown = (/data-fold-key="([^"]*)"/.exec(tagOf(vm.runInContext(`__render(${J(tFold)}, null)`, c), tNum)) || [])[1];
            vm.runInContext(`__toggle(${J(shown == null ? '' : shown)}, ${tOpen})`, c);
          }
          const tag = tagOf(vm.runInContext(`__render(${J(foldName)}, ${J(swap)})`, c), num);
          foldDefaults++;
          if (!tag) { flag(`the module fold (${what}): no <details class="ca-mod-fold"> was rendered for module ${num}`); continue; }
          if (!tag.includes(` data-fold-key="${foldName}:${num}"`)) flag(`the module fold (${what}): its tag does not carry data-fold-key="${foldName}:${num}", the key the student's own open / close is kept under: ${tag}`);
          if (/\sopen(?=[\s>])/.test(tag) !== want) flag(`the module fold: ${what} starts ${want ? 'CLOSED' : 'OPEN'}, want ${want ? 'open' : 'closed'} (only the newest module starts open; the student's own choice, the open card and a Level up swap come first): ${tag}`);
        }
      }
    }
  } catch (e) { flag(`running caModFoldHtml threw (${e.message}): the module folds NOT checked`); }
  if (foldDefaults !== FOLD_DEFAULT_CASES) flag(`${foldDefaults} module-fold open / closed cases ran, pinned ${FOLD_DEFAULT_CASES}`);
  /* The Semester 1 fold (Jonathan, 2026-12-18): Modules 1 to 3 only, CLOSED by default, forced open by the open card,
     its own module folds on the 's1:' key with only the newest open. Runs the real caSemester1GroupHtml. */
  try {
    const a2 = siteSource('app.js', ROOT), J = JSON.stringify;
    const grab = re => (re.exec(a2) || [])[0];
    const src = [grab(/const CA_SEMESTER_1_THROUGH = \d+;/), grab(/function caIsSemester1\([^)]*\)\{[^\n]*\}/), grab(/let caSemester1Open = (?:true|false);/),
      grab(/function caSemester1GroupHtml\([^)]*\)\{[\s\S]*?\n\}/), grab(/function caNewestModNum\([^)]*\)\{[\s\S]*?\n\}/), grab(/function caModFoldHtml\([^)]*\)\{[\s\S]*?\n\}/),
      grab(/const caModFoldOpen = \{\};/), grab(/function caCardOut\([^)]*\)\{[\s\S]*?\n\}/)];
    if (src.some(x => !x)) flag('could not find the Semester 1 fold (CA_SEMESTER_1_THROUGH, caIsSemester1, caSemester1Open, caSemester1GroupHtml): NOT checked');
    else {
      const mk = n => ({ mod: { num: n, name: 'M' + n }, ids: ['a' + n] });
      const secs = [mk(3), mk(2), mk(1)];
      const run = openId => {
        const c = vm.createContext({ caOpenId: openId, caOpenRec: null, escAttr: x => String(x).replace(/"/g, '&quot;'), escHtml: x => String(x), t: (k, p) => k + ':' + J(p),
          caModuleHeadHtml: sec => `<div class="ca-mod-head" role="heading" aria-level="3">M${sec.mod.num}</div>`, caActivityCardHtml: a => `<CARD ${a.id}/>`, caKindRowHtml: a => `<CARD ${a.id}/>` });
        vm.runInContext(src.join('\n') + `\nvar __out = [caIsSemester1({mod:{num:3}}), caIsSemester1({mod:{num:4}}), caIsSemester1({mod:null}), null];`, c);
        // The section objects must be the same ones in the todo / done groups (the function finds them by identity).
        vm.runInContext(`var __s = ${J(secs)}; __out[3] = caSemester1GroupHtml(__s, [{ sec: __s[0], cards: [{ id: 'a3' }] }], [{ sec: __s[2], cards: [{ id: 'a1' }] }], {}, null);`, c);
        return c.__out;
      };
      const shut = run(null), held = run('a1');
      const top = h => (String(h).match(/^<details class="[^"]*ca-s1-group"[^>]*>/) || [''])[0];
      const folds = h => String(h).match(/<details class="ca-mod-fold"[^>]*>/g) || [];
      const want = [[shut[0] === true && shut[1] === false && shut[2] === false, 'caIsSemester1 is Modules 1-3 only (3 yes, 4 no, Unsorted no)'],
        [top(shut[3]) && !/\sopen(?=[\s>])/.test(top(shut[3])), 'the Semester 1 fold starts closed'],
        [/\sopen(?=[\s>])/.test(top(held[3])), 'the Semester 1 fold opens when it holds the open card'],
        [folds(shut[3]).length === 2 && /data-fold-key="s1:3"/.test(folds(shut[3])[0]) && /\sopen(?=[\s>])/.test(folds(shut[3])[0]) && !/\sopen(?=[\s>])/.test(folds(shut[3])[1]), 'inside it, one fold per module that has a card (s1:3, s1:1), only the newest open']];
      want.forEach(([c, m]) => { if (!c) flag('Semester 1 fold: ' + m); });
      if (want.every(([c]) => c)) ok('Semester 1 fold: Modules 1-3 only, closed by default, opens for the open card, module folds keyed s1:N with only the newest open (4 cases)');
    }
  } catch (e) { flag(`running caSemester1GroupHtml threw (${e.message}): the Semester 1 fold NOT checked`); }
  if (!bad) ok(`${titled} title boxes of ${HEADING_CLASSES.length} kinds in ${files.length} files all carry a heading role; ${roles} role="heading" in ${Object.keys(kindPins).length} kinds, levels and counts pinned, each with one level, on no control, nothing clickable, nothing inside a button or link; no title box made through the DOM; ${foldsRun} module folds run: clean <summary>, the Completed one keeps the module name as a heading inside; ${foldDefaults} open / closed cases through both real callers: only the newest module starts open, the student's own choice (the real toggle, on the fold's own key), the open card and a Level up swap come first`);
}

/* 1cz. Google sign-in always shows the account chooser (2026-11-13). Students share school Chromebooks. A popup made
   without prompt 'select_account' can pass straight through as whichever Google account the browser is still signed
   in to, so the next student could land in the last student's progress. This RUNS the real signIn() (app/boot.js)
   in a vm with a stub Firebase and reads what its provider was given. Then it counts, in every script and page of
   the site (all folders but the tooling), the words GoogleAuthProvider and signInWith outside comments, however
   the code is spelled (a bracket call, a provider passed in, a sign-in kept in a variable): pinned at 1 each, all
   inside signIn(), so a second sign-in path cannot appear without this check reading it. */
const SIGNIN_PROVIDER_SITES = 1, SIGNIN_CALL_SITES = 1, SIGNIN_PARAM_SITES = 1, SIGNIN_WORDS_RAW = 7;
function checkSignInAccountChooser() {
  head('1cz. Google sign-in always asks which account');
  let bad = 0;
  const flag = m => { err(`1cz: ${m}`); TALLY.problems++; bad++; };
  let appSrc = '';
  try { appSrc = siteSource('app.js', ROOT); } catch { }
  const body = jsFunctionBody(appSrc, 'signIn');
  if (!body) { flag('no function signIn() in the app parts: this check went blind (renamed? update 1cz)'); return; }
  const made = [], opened = [];
  class GoogleAuthProvider {
    constructor() { this.params = null; made.push(this); }
    setCustomParameters(o) { this.params = Object.assign({}, o); }
    addScope() {}
  }
  // What the provider holds AT the moment the popup opens: a chooser set after it is too late.
  const open = p => { opened.push({ params: p && p.params ? Object.assign({}, p.params) : null }); return new Promise(() => {}); };
  const sandbox = {
    window: {}, currentUser: null, firebase: { auth: { GoogleAuthProvider } },
    auth: { signInWithPopup: open, signInWithRedirect: open },
    showAuthError() {}, loadFirestoreSdk: () => Promise.resolve(), t: k => k,
  };
  try { vm.runInNewContext(`(function signIn()${body})()`, sandbox, { timeout: 2000 }); }
  catch (e) { flag(`signIn() threw in the stub: ${e.message}`); }
  if (opened.length !== 1) flag(`signIn() opened ${opened.length} sign-ins in one click, expected 1`);
  else {
    const p = opened[0].params;
    if (!p || p.prompt !== 'select_account') flag(`signIn() opens Google's popup with ${p ? JSON.stringify(p) : 'no custom parameters'}: it must set prompt 'select_account' (setCustomParameters), or a shared Chromebook can sign the next student in as the last one`);
  }
  /* Every place that names a Google provider or a sign-in, in the site's own scripts and pages (every folder but
     tools/ and the repo's own tooling; minified files too), counted as the bare words outside comments (maskComments, which tells a regex
     literal from a quote; stripJsComments loses its place at escAttr's /"/g in app/boot.js): a bracket call
     (auth['signInWithPopup']), a provider passed in or a sign-in function kept in a variable still says them. */
  const files = [];
  const SKIP_DIRS = new Set(['.git', '.claude', '.github', 'tools', 'node_modules', 'audio', 'docs']);
  const walk = d => {
    let names = [];
    try { names = readdirSync(join(ROOT, d), { withFileTypes: true }); } catch { }
    for (const e of names) {
      const rel = d ? `${d}/${e.name}` : e.name;
      if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(rel); }
      else if (/\.(js|mjs|html)$/.test(e.name)) files.push(rel);
    }
  };
  walk('');
  const uncomment = (f, src) => f.endsWith('.html')
    ? src.replace(/<!--[\s\S]*?-->/g, m => m.replace(/[^\n]/g, ' ')).replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi, (m, a, js, z) => a + maskComments(js) + z)
    : maskComments(src);
  const PROVIDER_RE = /GoogleAuthProvider/g, CALL_RE = /signInWith/g, PARAMS_RE = /setCustomParameters/g;
  const providers = [], calls = [], params = [];
  let raw = 0;
  for (const f of files) {
    const text = readFileSync(join(ROOT, f), 'utf8');
    raw += (text.match(/GoogleAuthProvider|signInWith|setCustomParameters/g) || []).length;
    const src = uncomment(f, text);
    for (const [re, out] of [[PROVIDER_RE, providers], [CALL_RE, calls], [PARAMS_RE, params]]) {
      for (const m of src.matchAll(re)) out.push(`${f}:${src.slice(0, m.index).split('\n').length}`);
    }
  }
  const inBody = maskComments(body);
  if (providers.length !== SIGNIN_PROVIDER_SITES) flag(`${providers.length} places name GoogleAuthProvider outside comments (${providers.join(', ') || 'none'}), pinned at ${SIGNIN_PROVIDER_SITES}: a new sign-in path must ask which account too; run it here like signIn() and update the pin`);
  if (calls.length !== SIGNIN_CALL_SITES) flag(`${calls.length} places name signInWith… outside comments (${calls.join(', ') || 'none'}), pinned at ${SIGNIN_CALL_SITES}: a new sign-in path must ask which account too; run it here like signIn() and update the pin`);
  /* One place sets the provider's parameters (the chooser): a second one, in a branch the run above never takes, could
     replace it (setCustomParameters keeps only the last object). */
  /* The same words counted with the comments IN: a statement the comment masker misreads (a regex literal holding a
     slash-star, say) could hide a real call from the counts above, never from this one. A new comment naming them
     needs this pin moved too. */
  if (raw !== SIGNIN_WORDS_RAW) flag(`GoogleAuthProvider / signInWith / setCustomParameters appear ${raw} times in the site's files, comments included, pinned at ${SIGNIN_WORDS_RAW}: read each new one (a comment: move the pin; code: see above)`);
  if (params.length !== SIGNIN_PARAM_SITES) flag(`${params.length} places call setCustomParameters (${params.join(', ') || 'none'}), pinned at ${SIGNIN_PARAM_SITES}: a second call can replace prompt 'select_account' on a path the run above does not take`);
  if ((inBody.match(PROVIDER_RE) || []).length !== SIGNIN_PROVIDER_SITES || (inBody.match(CALL_RE) || []).length !== SIGNIN_CALL_SITES || (inBody.match(PARAMS_RE) || []).length !== SIGNIN_PARAM_SITES) flag('the provider, its parameters and the sign-in call are not all inside signIn(), so the run above did not read them');
  if (!bad) ok(`signIn() ran: 1 popup, prompt 'select_account'; ${files.length} site files read (comments left out): GoogleAuthProvider ${providers.length}x (${providers.join(', ')}), signInWith ${calls.length}x (${calls.join(', ')}), setCustomParameters ${params.length}x (${params.join(', ')}), all inside signIn() (${raw} with comments, pinned); the chooser was set before the popup opened`);
}
/* 1eu. THE LEFT MENU IS SLIM WHERE IT HAS NOTHING TO SHOW (Look 1, Part 5,
   Jonathan, 2026-11-17). A student who never pressed the arrow (no
   railCollapsed saved) gets the slim strip off Modules and the wide menu on
   Modules, and that automatic state is never written; a saved '1' or '0'
   wins on every page; pressing the arrow saves (and, when localStorage
   throws, is kept in the page: R3-5). Runs the REAL
   railAutoSync / setRailCollapsed / toggleRailCollapsed in the 0b context
   with a stub body and storage, then the REAL syncExploreNav and
   restoreRailCollapsed over a stub location: Modules = no page open and an
   empty hash, a page's hash is slim, and #search (a panel over the page
   under it) changes nothing, on Modules or off it (review round 3, R3-1:
   Search on Modules folded the module and set picker away). tools/smoke.mjs
   (railDefaultWalk) clicks the arrow and reloads in a real browser. */
function checkRailDefault(ctx) {
  head('1eu. Left menu: slim off Modules, wide on Modules, for a student with no saved choice; a saved choice wins');
  let bad = 0, cases = 0;
  const flag = m => { err('1eu: ' + m); TALLY.problems++; bad++; };
  if (!ctx) { flag('cannot run — the 0b render context is unavailable'); return; }
  const run = x => vm.runInContext(x, ctx);
  for (const fn of ['railAutoSync', 'setRailCollapsed', 'toggleRailCollapsed', 'syncExploreNav', 'restoreRailCollapsed']) if (run(`typeof ${fn}`) !== 'function') { flag(`${fn}() not found (renamed? update 1eu with it)`); return; }
  const doc = ctx.document, keepBody = doc.body, keepGid = doc.getElementById, keepHash = ctx.location.hash;
  const set = new Set();
  const body = { classList: { contains: c => set.has(c), toggle: (c, on) => { const v = on === undefined ? !set.has(c) : !!on; v ? set.add(c) : set.delete(c); return v; }, add: c => set.add(c), remove: c => set.delete(c) }, style: { setProperty() {} } };
  try {
    doc.body = body;
    doc.getElementById = id => (id === 'rail-collapse-btn' ? null : keepGid(id));
    const store = run('localStorage');
    const want = (cond, msg) => { cases++; if (!cond) flag(msg); };
    const state = () => ({ slim: set.has('rail-collapsed'), saved: store.getItem('railCollapsed') });
    // No saved choice.
    store.removeItem('railCollapsed'); set.clear();
    run('railAutoSync(false)'); let s1 = state();
    want(s1.slim && s1.saved === null, `no saved choice, off Modules: want the slim strip and nothing saved, got ${JSON.stringify(s1)}`);
    run('railAutoSync(true)'); s1 = state();
    want(!s1.slim && s1.saved === null, `no saved choice, on Modules: want the wide menu and nothing saved, got ${JSON.stringify(s1)}`);
    // A saved choice wins on every page.
    for (const v of ['1', '0']) {
      store.setItem('railCollapsed', v); set.clear(); if (v === '1') set.add('rail-collapsed');
      run('railAutoSync(true)'); const a = state(); run('railAutoSync(false)'); const b = state();
      want(a.slim === (v === '1') && b.slim === (v === '1') && a.saved === v && b.saved === v, `saved '${v}': the menu must stay ${v === '1' ? 'slim' : 'wide'} on Modules and off it, got ${JSON.stringify([a, b])}`);
    }
    // Pressing the arrow saves.
    store.removeItem('railCollapsed'); set.clear();
    run('toggleRailCollapsed()'); const c = state();
    want(c.slim && c.saved === '1', `the arrow must save the student's choice: got ${JSON.stringify(c)}`);
    /* A locked-down profile (localStorage throws): the press is kept in the page, so the next page change keeps it. */
    store.removeItem('railCollapsed'); set.clear(); run('railPressedChoice = null');
    const keepStore = ctx.localStorage;
    ctx.localStorage = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() {} };
    try { run('toggleRailCollapsed()'); run('railAutoSync(true)'); want(set.has('rail-collapsed'), 'localStorage throws: the arrow press must survive going back to Modules (railPressedChoice)'); }
    finally { ctx.localStorage = keepStore; }
    store.removeItem('railCollapsed'); set.clear(); run('railPressedChoice = null');
    /* syncExploreNav for real: every screen hidden except `open` (none = Modules). */
    let open = null;
    doc.getElementById = id => { if (id === 'rail-collapse-btn') return null; const e = keepGid(id); e.hasAttribute = a => a === 'hidden' && id !== open; return e; };
    const sync = (hash, screen) => { ctx.location.hash = hash; open = screen; run('syncExploreNav()'); return set.has('rail-collapsed'); };
    want(sync('', null) === false, 'syncExploreNav on Modules (no page, empty hash): want the wide menu');
    want(sync('#search', null) === false, 'Search opened on Modules: the menu must stay wide (#search is no page)');
    want(sync('', 'songs-screen') === true, 'an empty hash while a page is still open is not Modules: want the slim strip');
    want(sync('#songs', 'songs-screen') === true, 'syncExploreNav on Songs: want the slim strip');
    want(sync('#search', null) === true, 'Search opened after Songs: the menu must stay as it was (slim)');
    want(sync('', null) === false && store.getItem('railCollapsed') === null, 'back on Modules: want the wide menu, and nothing saved');
    /* restoreRailCollapsed for real: the guess at load follows the same rule. */
    // The old aliases and a deep link too (review R4-4): each starts slim.
    for (const [hash, slim] of [['#search', false], ['#songs', true], ['', false], ['#keep-practicing', true], ['#daily-review', true], ['#class-activities/ca-15', true]]) {
      set.clear(); ctx.location.hash = hash; run('restoreRailCollapsed()');
      want(set.has('rail-collapsed') === slim, `a load on '${hash}' with nothing saved: want the ${slim ? 'slim strip' : 'wide menu'}`);
    }
    set.clear(); run('railPressedChoice = null');
  } catch (e) { flag('the rail code threw — ' + e.message); }
  finally { doc.body = keepBody; doc.getElementById = keepGid; ctx.location.hash = keepHash; }
  if (cases !== 18) flag(`ran ${cases} cases, pinned 18`);
  if (!bad) ok(`1eu: railAutoSync run for real: no saved choice gives the slim strip off Modules and the wide menu on Modules and saves nothing; a saved '1' / '0' wins on both; the arrow saves, and holds when localStorage throws; the real syncExploreNav and restoreRailCollapsed: wide on Modules, slim on a page, #search changes nothing; a load on an old alias or a deep link starts slim (${cases} cases)`);
}
/* 1et. A LESSON STEP WITH ITS CHORDS BESIDE IT (Look 1, Part 4, Jonathan,
   2026-11-17). buildLesson marks a step .step-2col exactly when it has chord
   diagrams or a figure and no tab; styles.css lays that out in two columns in
   ONE STEP view at 1100px and wider, with Mark done pinned to the bottom and
   a copy of the "You've got it when:" line beside it. Renders EVERY set in
   English and Spanish through the real buildSet and reads each step's markup:
   the mark matches the rule both ways, the diagrams are drawn once, every
   figure of a two-column step sits in .step-2col-media (not in the text), the
   got-it copy is there exactly when the text has a got-it line, and only on a
   two-column step; a step's tap dots are ONE .rep-dots, after the text's
   got-it line, and (rendered again as a 1100px window in One step view) in
   the done row beside the copy instead (R3-2: moved, never copied); then
   reads the CSS (two columns, sticky bottom, screen
   only). tools/smoke.mjs (lessonTwoColWalk) presses Mark done on one. */
function checkLessonTwoCol(sets, ctx) {
  head('1et. Lesson: a step with chord diagrams or a figure and no tab is the two-column kind (One step view)');
  let bad = 0, steps = 0, two = 0, dotted = 0, besideN = 0, listN = 0;
  const flag = m => { err('1et: ' + m); TALLY.problems++; bad++; };
  if (!ctx || !sets) { flag('cannot run — the 0b render context is unavailable'); return; }
  const buildSet = vm.runInContext('typeof buildSet === "function" ? buildSet : null', ctx);
  if (!buildSet) { flag('buildSet() not found'); return; }
  const shown = [];
  try {
    for (const lang of ['en', 'es']) {
      vm.runInContext(`setLang(${JSON.stringify(lang)})`, ctx);
      for (const w of sets) {
        if (w.comingSoon) continue;
        const html = String(buildSet(w) || '');
        // Each step up to its own end (the done row closes it): the last step of a list is followed by other panels.
        const lis = html.split(/(?=<li class="step[ "])/).slice(1).map(x => { const e = x.indexOf('</button></div></div></li>', x.indexOf('class="step-done-row"')); return e >= 0 ? x.slice(0, e + 26) : x; });
        for (const li of lis) {
          steps++;
          const tab = /class="tab[ "]|class="tab-choice-group"/.test(li), chords = /class="chord-diagrams"/.test(li), fig = /class="step-figure/.test(li);
          const is2 = /<div class="step-detail step-2col">/.test(li), want = !tab && (chords || fig);
          if (is2) two++;
          const where = `${w.id} ${lang} step ${(/data-key="([^"]+)"/.exec(li) || [])[1]}`;
          if (is2 !== want) { flag(`${where}: ${is2 ? 'is' : 'is not'} two-column, but it has ${[tab && 'a tab', chords && 'chord diagrams', fig && 'a figure'].filter(Boolean).join(', ') || 'none of tab / diagrams / figure'}`); continue; }
          if ((li.match(/class="chord-diagrams"/g) || []).length > 1) flag(`${where}: the chord diagrams are drawn twice`);
          const copy = /class="step-done-gotit"/.test(li);
          if (!is2) { if (copy || /step-2col-media/.test(li)) flag(`${where}: a one-column step carries the two-column parts`); continue; }
          const text = (/<span class="st-text">([\s\S]*?)<\/span><div class="step-body">/.exec(li) || [])[1];
          const media = (/<div class="step-2col-media">([\s\S]*?)(?=<\/div><(?:div class="(?:sdr|step-resp|step-folds|dk|ear)|\/div>))/.exec(li) || [, ''])[1];
          if (text == null) { flag(`${where}: no .st-text before .step-body`); continue; }
          if (/class="step-figure/.test(text)) flag(`${where}: a figure is still in the text (it belongs in .step-2col-media)`);
          if (fig && !/<div class="step-2col-media"><span class="step-figure/.test(li)) flag(`${where}: the figure is not first in .step-2col-media`);
          if (chords && !/<div class="step-2col-media">[\s\S]*class="chord-diagrams"/.test(li)) flag(`${where}: the chord diagrams are not in .step-2col-media`);
          const hasGot = /<span class="got-it"><span class="got-it-lab">/.test(text);
          if (copy !== hasGot) flag(`${where}: the got-it copy beside Mark done is ${copy ? 'there' : 'missing'} while the text ${hasGot ? 'has' : 'has no'} got-it line`);
          if (copy && !/<div class="step-done-row"><span class="step-done-gotit"><span class="step-done-gotit-lab">/.test(li)) flag(`${where}: the got-it copy is not first in the done row`);
          const nd = (li.match(/class="rep-dots[ "]/g) || []).length;
          if (nd > 1) flag(`${where}: ${nd} sets of tap dots (one per step: moved beside Mark done, never copied)`);
          if (nd) { dotted++; if (!/<\/span><div class="rep-dots[ "][\s\S]*<\/span><div class="step-body">/.test(li) || /class="step-done-row">[\s\S]*class="rep-dots[ "]/.test(li)) flag(`${where}: outside the 1100px One step layout the tap dots belong right after the text's own got-it line`); }
          if (shown.length < 1 && lang === 'en') shown.push(where);
          void media;
        }
      }
    }
    /* The same sets as a 1100px+ window in One step view (R3-2): each
       two-column step's ONE .rep-dots sits in the done row, right after the
       got-it copy and before Mark done, and no longer in the text. */
    const keepMM = ctx.matchMedia, store = vm.runInContext('localStorage', ctx), keepView = store.getItem('stationView');
    ctx.matchMedia = q => ({ matches: /min-width:\s*1100px/.test(q), addEventListener() {}, addListener() {} });
    /* And All steps view at 1100px (review R4-2): the dots stay right after the text's got-it line. */
    try {
      store.setItem('stationView', 'list');
      for (const lang of ['en', 'es']) {
        vm.runInContext(`setLang(${JSON.stringify(lang)})`, ctx);
        for (const w of sets) {
          if (w.comingSoon) continue;
          const html = String(buildSet(w) || '');
          const lis = html.split(/(?=<li class="step[ "])/).slice(1).map(x => { const e = x.indexOf('</button></div></div></li>', x.indexOf('class="step-done-row"')); return e >= 0 ? x.slice(0, e + 26) : x; });
          for (const li of lis) {
            if (!/<div class="step-detail step-2col">/.test(li) || !/class="rep-dots[ "]/.test(li)) continue;
            const where = `${w.id} ${lang} step ${(/data-key="([^"]+)"/.exec(li) || [])[1]} (1100px, All steps)`;
            if (/<div class="step-done-row">(?:(?!<\/div><\/div><\/li>)[\s\S])*class="rep-dots[ "]/.test(li) || !/<span class="got-it"><span class="got-it-lab">[^<]*<\/span>(?:(?!<\/span>)[\s\S])*<\/span><div class="rep-dots[ "]/.test(li)) flag(`${where}: in All steps view the tap dots must stay right after the text's got-it line, not in the done row`);
            else listN++;
          }
        }
      }
      store.setItem('stationView', 'focus');
      for (const lang of ['en', 'es']) {
        vm.runInContext(`setLang(${JSON.stringify(lang)})`, ctx);
        for (const w of sets) {
          if (w.comingSoon) continue;
          const html = String(buildSet(w) || '');
          const lis = html.split(/(?=<li class="step[ "])/).slice(1).map(x => { const e = x.indexOf('</button></div></div></li>', x.indexOf('class="step-done-row"')); return e >= 0 ? x.slice(0, e + 26) : x; });
          for (const li of lis) {
            if (!/<div class="step-detail step-2col">/.test(li)) continue;
            const nd = (li.match(/class="rep-dots[ "]/g) || []).length;
            if (!nd) continue;
            const where = `${w.id} ${lang} step ${(/data-key="([^"]+)"/.exec(li) || [])[1]} (1100px, One step)`;
            if (nd > 1) flag(`${where}: ${nd} sets of tap dots (one per step)`);
            else if (!/<div class="step-done-row"><span class="step-done-gotit"><span class="step-done-gotit-lab">[^<]*<\/span>(?:(?!<\/span>)[\s\S])*<\/span><div class="rep-dots[ "](?:(?!<\/div>)[\s\S])*<\/div><button[^>]*class="step-done-btn/.test(li)) flag(`${where}: the tap dots are not beside the got-it copy, before Mark done`);
            else besideN++;
          }
        }
      }
    } finally {
      ctx.matchMedia = keepMM;
      if (keepView === null) store.removeItem('stationView'); else store.setItem('stationView', keepView);
    }
  } catch (e) { flag('the page threw — ' + e.message); }
  finally { try { vm.runInContext('setLang("en")', ctx); } catch (e) { /* restored by the next check */ } }
  if (two < 180) flag(`only ${two} two-column steps rendered in EN + ES (102 per language on 2026-11-17): the rule stopped matching`);
  if (dotted !== 64 || besideN !== dotted || listN !== dotted) flag(`two-column steps with tap dots: ${dotted} in the text, ${besideN} beside Mark done at 1100px in One step view, ${listN} after the text in All steps view at 1100px (pinned 64, 64 and 64, 32 per language on 2026-11-18)`);
  const rules = cssRuleMap(readFileSync(join(ROOT, 'styles.css'), 'utf8'));
  const m = '@media screen and (min-width:1100px)';
  const d = sel => { const x = rules.get(sel); return x && x.get(m); };
  const grid = d('.dp.focus .step-detail.step-2col'), row = d('.dp.focus .step-2col > .step-done-row');
  if (!grid || grid.get('display') !== 'grid' || !/minmax\(0,\s*1fr\)\s+minmax\(0,\s*1fr\)/.test(grid.get('grid-template-columns') || '')) flag(`.dp.focus .step-detail.step-2col must be a two-column grid inside ${m}`);
  // bottom:-60px = the scroller's 60px bottom padding (.app-layout .main), so the row sits on the screen's bottom edge.
  if (!row || row.get('position') !== 'sticky' || row.get('bottom') !== '-60px') flag(`.dp.focus .step-2col > .step-done-row must be position:sticky; bottom:-60px inside ${m} (Mark done pinned to the bottom of the screen)`);
  const plain = rules.get('.step-done-gotit'), pd = plain && plain.get('');
  if (!pd || pd.get('display') !== 'none') flag('.step-done-gotit must be display:none outside One step view (All steps and print read as before)');
  if (!bad) ok(`1et: ${steps} lesson steps rendered (EN + ES), ${two} two-column: the mark matches "diagrams or a figure, no tab" both ways, diagrams drawn once, figures in the media column, the got-it copy exactly where the text has one; ${dotted} with tap dots, one set each, after the text's got-it line and (${besideN}) beside Mark done at 1100px in One step view, (${listN}) still after it in All steps view at 1100px; the two-column grid, the sticky Mark done row and the hidden copy read from styles.css`);
}
/* 1es. THE SONG LIST (Jonathan, 2026-12-13: "can we have a menu of all the songs on the website... like where is
   sweet child?"; he picked "One A–Z list of every song", then "Let's also have a column of what type of version
   exists"). Runs the REAL songsTakeModuleSongs + songsAllSongs + songsLibraryHtml in the 0b context:
   - every song in the module data (but the Module 1 "Student choice" line) is on a row, and every Songs-list CARD
     (each song's main card and its extras) is on exactly one row, by card id, so a card a merge drops goes red; a
     Core row opens songsCoreBestCard; made-up built songs, planted one set at a time (SONG_LIST_PLANTS): two "Creep"s
     by two artists are two rows, also with a no-artist "Creep" first or last; a "Luna" by another band is its own
     row, alone, so the loose title-only merge (coded() in songsAllSongs) is the path it walks; a "Luna" by Peso
     Pluma is a link on the Core row, never its Play Along; a "Bad Moon Rising" by CCR (the module song's own artist)
     leaves the module song on its coded card; a "12-bar blues in E" with no artist takes the module song (its
     Spanish name is "Blues de 12 compases en E") and a "House of the Rising Sun" by Traditional is a link on ca-60's
     row (its Spanish title says "Tradicional"), also in other capitals (review R4-1: songsLibSongs keeps that one
     apart, so only the list's English-title merge joins it); each plant is run in Spanish too, and every card and module song keeps
     its row's star key there (review R3-1: rows merge by the ENGLISH title and artist on both pages); the pinned
     merges (La Bamba, Let It Be, Sweet Child, Just Like Heaven) hold their card, their videos and their Core tag;
   - Find folds apostrophes, straight or curly, and accents ("aint", "ain’t", "Sweet Child O’ Mine", "heavens",
     "mananitas" each find their song);
   - the Versions column: the tags inside the card (Full / Power chords, parts, recordings, keys) and the links
     (the song's other cards, Song Journey, videos), in English and Spanish; a song with videos only has no Play
     Along button and no tags;
   - every inline handler on the list compiles;
   - FAVORITES (Jonathan, 2026-12-13): every row's star key (songsFavKeyOf, the key progress/{uid}.songFavs stores)
     is the same on the Spanish page as on the English one, row by row (rows matched by card id and module entry, not
     by title: a few titles are Spanish there), unique, a key the save accepts (songFavIsKey), and on the English page
     the row's own list key.
     The keys on the list today are pinned (FAV_KEYS_PINNED, review R1-3): a key that disappears or changes fails,
     because the stars students stored under it would be counted and shown nowhere (a song added is fine). A built
     song (an 'sb-' id) is keyed by its id, so a title corrected and published again keeps its key; a title that
     folds to no key draws no star. Each planted same-title case keeps one key per row; two made-up coded "Creep"
     cards by Radiohead and by TLC, with SONG_FAV_KEEPS's line 'creep': 'radiohead' planted, are keyed "creep" and
     "creep tlc" in both languages, and a star on TLC's presses its star alone and keeps its row alone under My
     favorites (same title, another artist: their stars never mix); a made-up module song "Creep" by another artist,
     which lands on Radiohead's row, leaves that row "creep" (the row's card decides the artist, review R3-4); with a
     keeper "Zork" - Alpha Hidden, a "Zork" with no artist that opens Beta's row keys it "zork beta" (a card that
     names no artist: the row's, review R4-5).
   The Core songs' best card (below) is unchanged. tools/smoke.mjs (songListWalk) presses Find, Show and a Play
   Along in a real browser. */
/* Each plant runs alone: [title, artist] built songs in this order, the rows added, and the rows of those titles
   (artist shown for a planted main or a Core row; P<n> = the n-th plant, "card" = a real card). */
const SONG_LIST_PLANTS = {
  '"Creep" by Radiohead, then by TLC': { list: [['Creep', 'Radiohead'], ['Creep', 'TLC']], add: 2, rows: ['Radiohead: P0', 'TLC: P1'] },
  '"Creep" with no artist first, then by Radiohead and by TLC': { list: [['Creep', ''], ['Creep', 'Radiohead'], ['Creep', 'TLC']], add: 2, rows: ['Radiohead: P0 + P1', 'TLC: P2'] },
  '"Creep" by Radiohead and by TLC, then with no artist': { list: [['Creep', 'Radiohead'], ['Creep', 'TLC'], ['Creep', '']], add: 2, rows: ['Radiohead: P0 + P2', 'TLC: P1'] },
  '"Luna" by Zoé alone (another band)': { list: [['Luna', 'Zoé']], add: 1, rows: ['Peso Pluma, Junior H +module CORE: card', 'Zoé: P0'] },
  '"Luna" by Peso Pluma, Junior H (the Core song\'s artist)': { list: [['Luna', 'Peso Pluma, Junior H']], add: 0, rows: ['Peso Pluma, Junior H +module CORE: card + P0'] },
  '"Bad Moon Rising" by CCR (the module song\'s artist; its coded card ca-78 says Creedence Clearwater Revival)': { list: [['Bad Moon Rising', 'CCR']], add: 1, rows: [' +module: card', 'CCR: P0'] },
  /* Two made-up MODULE songs of one title (review 2026-12-13 Q1-2): the row that takes the first one's artist takes
     its key too (the module pass's `have.ak = ak`), so the second stays a song of its own. */
  '"Creep" with no artist, and module songs "Creep" by Radiohead and by TLC': { list: [['Creep', '']], mod: [['Creep', 'Radiohead'], ['Creep', 'TLC']], keeps: { creep: 'radiohead' }, add: 2, rows: ['Radiohead +module: P0', ' +module: none'] },
  '"12-bar blues in E" with no artist (the module song\'s name is Spanish on the Spanish page)': { list: [['12-bar blues in E', '']], add: 0, rows: [' +module: P0'] },
  '"House of the Rising Sun" by Traditional (ca-60\'s artist, "Tradicional" in its Spanish title)': { list: [['House of the Rising Sun', 'Traditional']], add: 0, rows: [' +module: card + P0'] },
  '"House Of The Rising Sun" by Traditional (ca-60\'s title in other capitals, so songsLibSongs keeps it apart and the list merges it by the English title and artist)': { list: [['House Of The Rising Sun', 'Traditional']], add: 0, rows: [' +module: card + P0'] },
};
/* 35: main's 26 (genre, difficulty) + 4 (review fixes: title and artist, Luna, Find) + 5 (the one planted case became
   one case per SONG_LIST_PLANTS entry, 6), 2026-12-13; + 5 (favorites: one key per row in EN and ES, unique, the
   list key, the pinned keys, a built song's id key), same day; + 1 (same title, another artist: two star keys), same
   day; + 2 (review R3-1: two plants whose song is named another way in Spanish; every plant also run in Spanish),
   2026-12-14; + 1 (review R3-4: a module song on another artist's card keeps the card's key), same day; + 1 (review
   R4-1: a plant only the list's English-title merge puts on ca-60's row), same day; + 1 (review R4-5: a row whose card
   names no artist keys by the row's artist), same day; + 5 (VIDEO-ONLY SONGS: the list has no row without a card, the
   list and the page split the rows, the site search, the page refused but for the teacher, no app part calls it),
   2026-12-14. */
const SONG_LIST_CASES = 54;
/* Every star key on the list on 2026-12-13 (58 songs; progress/{uid}.songFavs stores these), split on 2026-12-14 when
   the songs with no card left the students' list (VIDEO-ONLY SONGS, app/explore.js): FAV_KEYS_PINNED, the 23 keys of
   the list, must each stay on it; FAV_KEYS_VIDEO_ONLY, the 35 of the songs with no card, must each still be some row's
   key (on the Video-only songs page, or back on the list with a card), and the page holds exactly these. Take one out
   only for a song that left the site, never to make a renamed key pass: keep the old key instead (songsFavKeyOf); a
   song that gets a card moves from the second list to the first. */
const FAV_KEYS_PINNED = ['ain t no sunshine', 'all along the watchtower', 'arsenal efectivo', 'bad moon rising', 'cielito lindo',
  'de colores', 'ella', 'highway to hell', 'house of the rising sun', 'i was made for lovin you', 'just like heaven', 'la bamba',
  'las mananitas', 'let it be', 'luna', 'madrecita querida', 'perdon mama', 'seven nation army', 'smells like teen spirit',
  'stand by me', 'sweet child o mine', 'the cure', 'vuelve a la vida'];
const FAV_KEYS_PINNED_N = 23;
const FAV_KEYS_VIDEO_ONLY = ['12 bar blues in e', 'back in black', 'beat it', 'blackbird', 'blitzkrieg bop', 'boom boom', 'brown eyed girl',
  'buffalo soldier', 'come as you are', 'crazy train', 'de musica ligera', 'ella baila sola', 'esta danada', 'hallelujah',
  'happy birthday', 'hey jude', 'hotel california', 'i m yours', 'jingle bells', 'knockin on heaven s door', 'mad world',
  'mary had a little lamb', 'no woman no cry', 'oye mi amor', 'purple haze', 'riptide', 'sailor song', 'shallow',
  'smoke on the water', 'the simpsons theme', 'three little birds', 'twinkle twinkle', 'wagon wheel', 'wonderwall', 'zombie'];
const FAV_KEYS_VIDEO_ONLY_N = 35;
async function checkSongTiles(ctx) {
  head('1es. Songs: one list of every song, one row each, with a Versions column');
  let bad = 0, cases = 0;
  const flag = m => { err('1es: ' + m); TALLY.problems++; bad++; };
  if (!ctx) { flag('cannot run — the 0b render context is unavailable'); return; }
  const run = x => vm.runInContext(x, ctx);
  if (run('typeof songsAllSongs') !== 'function' || run('typeof songsTakeModuleSongs') !== 'function') { flag('songsAllSongs() / songsTakeModuleSongs() not found in app/explore.js (renamed? update 1es with it)'); return; }
  let L;
  try {
    L = JSON.parse(run(`(() => {
      const out = {};
      songsTakeModuleSongs();
      /* Every row, the video-only ones too (songsAllRows: the merge); the students' list and the Video-only songs page
         split them (VIDEO-ONLY SONGS, 2026-12-14). */
      const rows = songsAllRows();
      const shown = songsAllSongs(), vo = songsVideoOnlySongs();
      out.shown = shown.map(r => r.key); out.vo = vo.map(r => r.key).sort();
      out.shownNoCard = shown.filter(r => !r.main).map(r => r.key); out.voCard = vo.filter(r => r.main).map(r => r.key);
      out.shownGenres = shown.map(r => r.genre);
      out.n = rows.length;
      out.keys = rows.map(r => r.key);
      out.titles = rows.map(r => r.tk);
      out.module = songsModuleEntries.map(e => songsSongKey(songsNameParts(e.song).title));
      out.request = songsHubList.filter(s => s.request === true).length;
      out.lib = songsLibSongs().map(s => songsSongKey(s.title));
      /* Cards, not titles: every Songs-list card (each song's main card and its extras) is on some row, once. */
      const cardsOf = rs => rs.flatMap(r => [r.main, ...r.extras.map(x => x.a)]).filter(Boolean).map(a => a.id);
      const libCards = () => songsLibSongs().flatMap(s => [s.main, ...s.extras.map(x => x.a)]).map(a => a.id);
      out.libCards = libCards(); out.rowCards = cardsOf(rows);
      const coreWrong = rs => rs.filter(r => r.core && r.main !== songsCoreBestCard(songJourneySlug(r.sg))).map(r => r.title + ' opens ' + (r.main && r.main.id));
      out.coreWrong = coreWrong(rows);
      /* Planted (made-up built songs, taken out again): two songs with one title by two artists are two rows; a built
         song titled like a Core song never takes over the Core row (by another artist: its own row; by the same
         artist: a link on the Core row). */
      const keepCA = window.CLASS_ACTIVITIES;
      const mk = (id, title) => ({ id, view: 'card', library: true, optional: true, title, title_es: title, intro: 'x', intro_es: 'x',
        card: { track: id, caption: 'c', caption_es: 'c', sections: [{ label: 'A', fromBar: 1, bars: 1, notes: [{ note: 'C', frets: [['A', 3], ['D', 2], ['B', 1]], beats: 4 }] }], checks: [] }, steps: [] });
      const P = id => /^sb-es1plant\\d$/.test(id) ? 'P' + id.slice(-1) : null;
      out.plant = {};
      const keepME = songsModuleEntries;
      try {
        for (const [name, { list, mod, keeps }] of Object.entries(${JSON.stringify(SONG_LIST_PLANTS)})) {
          /* mod: made-up MODULE songs too (review 2026-12-13 Q1-2), put back after the plant's last read (below). */
          Object.assign(SONG_FAV_KEEPS, keeps || {});   // as a real second song of a title needs its SONG_FAV_KEEPS line
          songsModuleEntries = keepME.concat((mod || []).map(([t, ar], i) => ({ song: { name: '"' + t + '" — ' + ar, type: 'Choice' }, idx: 9000 + i })));
          window.CLASS_ACTIVITIES = keepCA.concat(list.map(([t, ar], i) => mk('sb-es1plant' + i, '"' + t + '"' + (ar ? ' - ' + ar : '') + ' — Play Along')));
          const pr = songsAllRows(), tks = list.map(([t]) => songsSongKey(t)), pc = cardsOf(pr);
          const fk = pr.filter(r => tks.includes(r.tk)).map(r => r.favKey);
          /* The same plant on the Spanish page: every card and module song keeps its row's star key. */
          const favBy = rs => Object.fromEntries(rs.flatMap(r => [r.main, ...r.extras.map(x => x.a)].filter(Boolean).map(a => [a.id, r.favKey]).concat(r.sg ? [['module song ' + r.idx, r.favKey]] : [])));
          const fEn = favBy(pr);
          setLang('es'); const fEs = favBy(songsAllRows()); setLang('en');
          Object.keys(keeps || {}).forEach(k => delete SONG_FAV_KEEPS[k]);
          out.plant[name] = { add: pr.length - rows.length, lost: libCards().filter(id => !pc.includes(id)), twice: pc.filter((id, i) => pc.indexOf(id) !== i), coreWrong: coreWrong(pr),
            favTwice: fk.filter((k, i) => fk.indexOf(k) !== i),
            esDiff: Object.keys(Object.assign({}, fEn, fEs)).filter(id => fEn[id] !== fEs[id]).map(id => id + ': EN ' + JSON.stringify(fEn[id]) + ', ES ' + JSON.stringify(fEs[id])),
            rows: pr.filter(r => tks.includes(r.tk)).map(r => { const m = r.main && P(r.main.id);
              return (m || r.core ? r.artist : '') + (r.sg ? ' +module' : '') + (r.core ? ' CORE' : '') + ': ' + (m || (r.main ? 'card' : 'none')) + r.extras.map(x => P(x.a.id)).filter(Boolean).map(p => ' + ' + p).join(''); }).sort() };
        }
      } finally { window.CLASS_ACTIVITIES = keepCA; songsModuleEntries = keepME; delete SONG_FAV_KEEPS.creep; setLang('en'); }
      /* Same title, another artist: two made-up coded cards (not built: a built song is keyed by its id), with
         SONG_FAV_KEEPS's line planted; TLC's starred. All taken off again. */
      const keepFavs = songFavs, keepShow = songsLibShow;
      out.sameTitle = {};
      try {
        window.CLASS_ACTIVITIES = keepCA.concat([mk('ca-9911', '"Creep" - Radiohead — Play Along'), mk('ca-9912', '"Creep" - TLC — Play Along')]);
        SONG_FAV_KEEPS.creep = 'radiohead';
        const keysOf = () => { const rs = songsAllSongs(); return ['ca-9911', 'ca-9912'].map(id => (rs.find(r => r.main && r.main.id === id) || {}).favKey || null); };
        out.sameTitle.en = keysOf();
        setLang('es'); out.sameTitle.es = keysOf(); setLang('en');
        /* A module song of the title by another artist (made up, taken off again) lands on the first coded card's row,
           Radiohead's (coded() in songsAllSongs): the row's card, not the module song, decides its star key, so
           Radiohead's stars stay under "creep" (review R3-4). */
        const keepMod = songsModuleEntries.slice();
        try {
          songsModuleEntries.push({ song: { name: '"Creep" — Rdhd', type: 'Choice', added: '2026-01-01' }, idx: -1 });
          out.sameTitle.mod = keysOf(); setLang('es'); out.sameTitle.modEs = keysOf(); setLang('en');
        } finally { songsModuleEntries.length = 0; keepMod.forEach(e => songsModuleEntries.push(e)); }
        songFavs = { [out.sameTitle.en[1]]: true };
        const stars = h => [...h.matchAll(/class="sh-fav-btn" aria-pressed="(true|false)"[^>]*onclick="songsFavToggle\\(&quot;([^&]*)&quot;\\)"/g)].filter(m => /^creep/.test(m[2]));
        songsLibShow = 'all'; out.sameTitle.pressed = stars(songsLibraryHtml()).map(m => m[2] + ':' + m[1]).sort();
        songsLibShow = 'fav'; out.sameTitle.favRows = stars(songsLibraryHtml()).map(m => m[2]);
      } finally { delete SONG_FAV_KEEPS.creep; window.CLASS_ACTIVITIES = keepCA; songFavs = keepFavs; songsLibShow = keepShow; setLang('en'); }
      /* Review R4-5: made-up coded "Zork" - Alpha (the keeper), "Zork" and "Zork" - Beta. With Alpha Hidden the
         no-artist card opens the row Beta's card is a link on: the key takes the row's artist, so Beta's song keeps
         "zork beta" and never shows the keeper's stars. All taken off again. */
      const keepHid = hiddenActivityIds;
      out.keeper = {};
      try {
        window.CLASS_ACTIVITIES = keepCA.concat([mk('ca-9913', '"Zork" - Alpha — Play Along'), mk('ca-9914', '"Zork" — Play Along'), mk('ca-9915', '"Zork" - Beta — Play Along')]);
        SONG_FAV_KEEPS.zork = 'alpha';
        const keysOf = () => { const rs = songsAllSongs(); return ['ca-9913', 'ca-9914', 'ca-9915'].map(id => (rs.find(r => r.main && (r.main.id === id || r.extras.some(x => x.a.id === id))) || {}).favKey || null); };
        out.keeper.shown = keysOf();
        hiddenActivityIds = { 'ca-9913': true };
        out.keeper.en = keysOf(); setLang('es'); out.keeper.es = keysOf(); setLang('en');
      } finally { delete SONG_FAV_KEEPS.zork; hiddenActivityIds = keepHid; window.CLASS_ACTIVITIES = keepCA; setLang('en'); }
      const by = k => rows.find(r => r.key === k) || null;
      const pick = r => r && { main: r.main ? r.main.id : null, core: r.core, tag: r.tag, sg: !!r.sg, lang: r.lang, vers: songsVersionsHtml(r) };
      out.pins = {};
      for (const k of ['la bamba', 'let it be', 'sweet child o mine', 'just like heaven', 'all along the watchtower', 'madrecita querida', 'smoke on the water', 'luna']) out.pins[k] = pick(by(k));
      out.genres = rows.map(r => [r.key, r.genre]);
      out.levels = rows.map(r => [r.key, r.level]);
      out.levelKeys = Object.values(SONG_LEVELS).flat();
      out.levelEn = rows.map(r => r.level).join(',');
      out.genreKeys = Object.values(SONG_GENRES).flat();
      const tally = rs => SONG_GENRE_ORDER.map(g => rs.filter(r => r.genre === g).length).join(',');
      out.tallyEn = tally(rows);
      /* Soul (2026-12-14; Reggae until then: its three songs have no card and left the list). */
      songsLibGenre = 'soul';
      const rg = songsLibraryHtml();
      out.soulRows = (rg.match(/<tr class="sh-lib-song[ "]/g) || []).length;
      out.soulSel = /<option value="soul" selected>/.test(rg);
      songsLibGenre = 'all';
      out.genreOpts = (html0 => (html0.match(/<option value="/g) || []).length)(songsLibraryHtml());
      /* Find folds apostrophes, straight or curly, on both sides; accents stay folded. */
      out.finds = {};
      const keepFind = songsFind;
      try {
        for (const q of ['aint', 'ain\u2019t', 'Sweet Child O\u2019 Mine', 'lovin you', 'mananitas']) { songsFind = q; out.finds[q] = [...songsLibraryHtml().matchAll(/<span class="sh-lib-title">([^<]*)/g)].map(m => m[1]); }
      } finally { songsFind = keepFind; }
      const rowId = r => (r.main ? r.main.id : '') + '|' + (r.sg ? r.idx : '');
      out.favEn = rows.map(r => [rowId(r), r.favKey, r.key]);
      setLang('es');
      const rowsEs = songsAllRows();
      out.favEs = rowsEs.map(r => [rowId(r), r.favKey, r.key]);
      out.favValid = rows.concat(rowsEs).filter(r => !songFavIsKey(r.favKey)).map(r => r.title);
      /* A built song published again with its title corrected keeps its key; a title that folds to nothing draws no
         star (made-up cards, taken off again). */
      const mkPin = (id, title) => ({ id, view: 'card', library: true, optional: true, title: '"' + title + '" - Gigi — Play along', title_es: '"' + title + '" - Gigi — Toca', card: { track: id, sections: [] }, steps: [] });
      const keyOfId = id => (songsAllSongs().find(r => r.main && r.main.id === id) || {}).favKey;
      const acts = window.CLASS_ACTIVITIES;
      try {
        acts.push(mkPin('sb-pin00001', 'Sailor Snog')); const k1 = keyOfId('sb-pin00001');
        acts[acts.length - 1] = mkPin('sb-pin00001', 'Sailer Song'); out.builtKeys = [k1, keyOfId('sb-pin00001')];
        acts[acts.length - 1] = mkPin('ca-990', '\uc0ac\ub791');
        const kr = songsAllSongs().find(r => r.main && r.main.id === 'ca-990');
        out.noKey = kr ? { key: kr.favKey, star: songsFavBtnHtml(kr) } : null;
      } finally { while (acts.length && /^(sb-pin00001|ca-990)$/.test(acts[acts.length - 1].id)) acts.pop(); }
      out.tallyEs = tally(rowsEs);
      out.levelEs = rowsEs.map(r => r.level).join(',');
      out.es = { watch: songsVersionsHtml(by('all along the watchtower')), sweet: songsVersionsHtml(by('sweet child o mine')) };
      setLang('en');
      const html = songsLibraryHtml();
      out.handlers = [...html.matchAll(/on(?:click|change)="([^"]*)"/g)].map(m => m[1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'));
      out.bad = out.handlers.filter(h => { try { new Function(h); return false; } catch (e) { return true; } });
      out.smokeRow = /<tr class="sh-lib-song">(?:(?!<\\/tr>).)*?class="sh-lib-title">Smoke on the Water<(?:(?!<\\/tr>).)*?<\\/tr>/.exec(html);
      out.smokeRow = out.smokeRow ? out.smokeRow[0] : '';
      out.listRows = (html.match(/<tr class="sh-lib-song[ "]/g) || []).length;
      out.listPlays = (html.match(/class="sh-lib-play/g) || []).length;
      return JSON.stringify(out);
    })()`));
  } catch (e) { flag('the song list threw — ' + e.message); return; }
  cases++;
  const dup = L.keys.filter((k, i) => L.keys.indexOf(k) !== i), dupC = L.rowCards.filter((k, i) => L.rowCards.indexOf(k) !== i);
  if (dup.length || dupC.length) flag(`songs drawn twice: rows ${JSON.stringify(dup)}, cards ${JSON.stringify(dupC)} (one row per song, each card once)`);
  cases++;
  const missM = L.module.filter(k => !L.titles.includes(k)), missL = L.libCards.filter(id => !L.rowCards.includes(id));
  if (missM.length || missL.length) flag(`songs left off the list: module data ${JSON.stringify(missM)}, Songs-list cards ${JSON.stringify(missL)} (no row opens or links them)`);
  cases++;
  if (L.coreWrong.length) flag(`a Core row does not open its best card (songsCoreBestCard): ${JSON.stringify(L.coreWrong)}`);
  for (const [name, want] of Object.entries(SONG_LIST_PLANTS)) {
    cases++;
    const g = L.plant[name], wantRows = [...want.rows].sort();
    if (!g || g.add !== want.add || g.lost.length || g.twice.length || g.coreWrong.length || g.favTwice.length || g.esDiff.length || JSON.stringify(g.rows) !== JSON.stringify(wantRows))
      flag(`planted built ${name}: ${g ? `${g.add} rows added (want ${want.add}), rows ${JSON.stringify(g.rows)} (want ${JSON.stringify(wantRows)}), cards left off ${JSON.stringify(g.lost)}, cards twice ${JSON.stringify(g.twice)}, Core rows taken over ${JSON.stringify(g.coreWrong)}, star keys on two rows ${JSON.stringify(g.favTwice)}, star keys that change on the Spanish page ${JSON.stringify(g.esDiff)} (a star would not follow the student across EN/ES)` : 'not run'}`);
  }
  cases++;
  const ST = L.sameTitle || {};
  if (JSON.stringify(ST.en) !== '["creep","creep tlc"]' || JSON.stringify(ST.es) !== JSON.stringify(ST.en) || JSON.stringify(ST.pressed) !== '["creep tlc:true","creep:false"]' || JSON.stringify(ST.favRows) !== '["creep tlc"]')
    flag(`same title, another artist (made-up coded "Creep" by Radiohead and by TLC, SONG_FAV_KEEPS 'creep': 'radiohead'): their stars must not mix. Keys EN ${JSON.stringify(ST.en)} (want ["creep","creep tlc"]), ES ${JSON.stringify(ST.es)}; TLC starred, stars pressed ${JSON.stringify(ST.pressed)} (want ["creep tlc:true","creep:false"]), My favorites keeps ${JSON.stringify(ST.favRows)} (want ["creep tlc"])`);
  cases++;
  if (JSON.stringify(ST.mod) !== '["creep","creep tlc"]' || JSON.stringify(ST.modEs) !== JSON.stringify(ST.mod))
    flag(`a module song "Creep" by another artist (made up) lands on Radiohead's row: the row's card must decide its star key, so Radiohead's stars stay under "creep" (review R3-4). Keys EN ${JSON.stringify(ST.mod)} (want ["creep","creep tlc"]), ES ${JSON.stringify(ST.modEs)}`);
  cases++;
  const KP = L.keeper || {};
  if (JSON.stringify(KP.shown) !== '["zork","zork","zork beta"]' || JSON.stringify(KP.en) !== '[null,"zork beta","zork beta"]' || JSON.stringify(KP.es) !== JSON.stringify(KP.en))
    flag(`made-up coded "Zork" - Alpha (the keeper, SONG_FAV_KEEPS 'zork': 'alpha'), "Zork" and "Zork" - Beta: with Alpha Hidden the no-artist card opens Beta's row, which must keep "zork beta" (the row's artist when its card names none, review R4-5). Keys of Alpha, no artist, Beta: shown ${JSON.stringify(KP.shown)} (want ["zork","zork","zork beta"]), Alpha Hidden EN ${JSON.stringify(KP.en)} (want [null,"zork beta","zork beta"]), ES ${JSON.stringify(KP.es)}`);
  cases++;
  if (L.request !== 1 || L.keys.some(k => /student choice/.test(k))) flag(`the Module 1 "Student choice" line must stay off the list (${L.request} request lines in the data)`);
  const has = (h, ...xs) => xs.every(x => h.includes(x));
  const P = L.pins, W = (k, c, m) => { cases++; if (!c) flag(`${k}: ${m} — got ${JSON.stringify(P[k])}`); };
  W('la bamba', P['la bamba'] && P['la bamba'].main === 'ca-59' && P['la bamba'].sg && !P['la bamba'].core && has(P['la bamba'].vers, '>Tutorial</button>'), 'one row: its Play Along card ca-59 and its Tutorial video, not Core');
  W('let it be', P['let it be'] && P['let it be'].main === 'ca-62' && P['let it be'].core && P['let it be'].tag === 'Core' && has(P['let it be'].vers, "songsHubVid(", "'journey')"), 'one row: Core, its Play Along ca-62, its Song Journey');
  W('sweet child o mine', P['sweet child o mine'] && P['sweet child o mine'].main === 'ca-33' && P['sweet child o mine'].core && has(P['sweet child o mine'].vers, '<span class="sh-ver">Full / Power chords</span>', "'journey')", "'backing')\">Solo track (Em)</button>") && !/>Single notes<|>Speed Up and Memorize It<|&quot;ca-28&quot;|&quot;ca-54&quot;/.test(P['sweet child o mine'].vers), 'one row: Core, its Play Along ca-33, one "Full / Power chords" tag, Song Journey and the Solo track (Em); with nothing released, no link to a card students cannot open (Single notes ca-28, Speed Up ca-54)');
  W('just like heaven', P['just like heaven'] && P['just like heaven'].main === 'ca-90' && P['just like heaven'].sg && has(P['just like heaven'].vers, '<span class="sh-ver">Advanced rhythm</span>', '<span class="sh-ver">Lead</span>'), 'one row: ca-90 with its parts Advanced rhythm and Lead as versions');
  W('all along the watchtower', P['all along the watchtower'] && P['all along the watchtower'].main === 'ca-29' && has(P['all along the watchtower'].vers, '<span class="sh-ver">Jimi Hendrix / Neil Young</span>', 'songsLibraryOpen(&quot;ca-58&quot;)">Strum pattern</button>') && !has(P['all along the watchtower'].vers, '>Lyrics/Chords<', '>Tab<'), 'its two recordings as one tag, the Strum pattern card as a link, and never its views (Lyrics/Chords, Tab)');
  W('madrecita querida', P['madrecita querida'] && has(P['madrecita querida'].vers, '<span class="sh-ver">Key of G / F</span>'), 'its two keys as one tag');
  W('luna', P['luna'] && P['luna'].main === 'ca-32' && P['luna'].core && P['luna'].lang === 'es', 'Core, its Play Along ca-32, a Spanish song (songLang on ca-27 and ca-32: the Spanish button shows it)');
  /* VIDEO-ONLY SONGS (2026-12-14; until then "a song with videos only: a row with no Play Along button, its Tutorial
     and Original links"): Smoke on the Water has no card, so it is not on the students' list at all. Its links are on
     the Video-only songs page (VO, below). */
  W('smoke on the water', P['smoke on the water'] && !P['smoke on the water'].main && P['smoke on the water'].sg && !L.smokeRow && !L.shown.includes('smoke on the water') && L.vo.includes('smoke on the water'), 'a song with videos only: off the students\' list, on the Video-only songs page');
  cases++;
  // 'lovin you' (2026-12-14) in place of 'heavens': Knockin' on Heaven's Door has no card and left the list.
  const FIND_WANT = { 'aint': "Ain't No Sunshine", 'ain\u2019t': "Ain't No Sunshine", 'Sweet Child O\u2019 Mine': "Sweet Child O' Mine", 'lovin you': "I Was Made For Lovin' You", 'mananitas': 'Las Mañanitas' };
  const findBad = Object.entries(FIND_WANT).filter(([q, want]) => !(L.finds[q] || []).includes(want)).map(([q]) => q + ' -> ' + JSON.stringify(L.finds[q]));
  if (findBad.length) flag(`Find must fold apostrophes (straight or curly) and accents: ${findBad.join('; ')}`);
  cases++;
  if (!has(L.es.watch, '<span class="sh-ver">Acordes completos / de potencia</span>', '>Recorrido de la canción</button>', '>Patrón de rasgueo</button>') || !has(L.es.sweet, '>Pista para solos (Em)</button>'))
    flag(`Spanish: the Versions column is not in Spanish (${L.es.watch.slice(0, 200)} … ${L.es.sweet.slice(0, 200)})`);
  /* GENRE (Jonathan, 2026-12-13: "make them both sortable by genre", "add a drop down genre menu"): every song on
     the list has a genre from SONG_GENRES (none falls to "Other"), every SONG_GENRES title is a real song, the
     Spanish page gives the same genres (a few titles are Spanish there), and the drop-down filters. */
  cases++;
  const noGenre = L.genres.filter(([, g]) => g === 'other').map(([k]) => k);
  if (noGenre.length) flag(`${noGenre.length} of ${L.genres.length} songs have no genre (add each to SONG_GENRES in app/explore.js): ${JSON.stringify(noGenre)}`);
  cases++;
  const ghost = L.genreKeys.filter(k => !L.keys.includes(k));
  if (ghost.length) flag(`SONG_GENRES names songs that are not on the list (renamed? merge key typo?): ${JSON.stringify(ghost)}`);
  cases++;
  if (L.tallyEs !== L.tallyEn) flag(`the Spanish page sorts songs into other genres (counts per genre EN ${L.tallyEn}, ES ${L.tallyEs})`);
  /* DIFFICULTY (Jonathan, 2026-12-13): every song on the list has a level from SONG_LEVELS, every SONG_LEVELS title is
     a real song, and the Spanish page gives the same levels. */
  cases++;
  const noLevel = L.levels.filter(([, l]) => !l).map(([k]) => k);
  if (noLevel.length) flag(`${noLevel.length} of ${L.levels.length} songs have no difficulty (add each to SONG_LEVELS in app/explore.js): ${JSON.stringify(noLevel)}`);
  cases++;
  const ghostL = L.levelKeys.filter(k => !L.keys.includes(k)), twiceL = L.levelKeys.filter((k, i) => L.levelKeys.indexOf(k) !== i);
  if (ghostL.length || twiceL.length) flag(`SONG_LEVELS names songs that are not on the list ${JSON.stringify(ghostL)} or a song twice ${JSON.stringify(twiceL)}`);
  cases++;
  if (L.levelEs !== L.levelEn) flag('the Spanish page gives some songs another difficulty');
  cases++;
  const nSoul = L.shownGenres.filter(g => g === 'soul').length;
  if (!L.soulSel || L.soulRows !== nSoul || nSoul < 2 || L.genreOpts < 5) flag(`the Genre drop-down: Soul picked shows ${L.soulRows} rows (want ${nSoul} of the students' list), selected ${L.soulSel}, ${L.genreOpts} options`);
  /* FAVORITES: one star key per row, the same in both languages. */
  cases++;
  const esBy = new Map(L.favEs.map(([id, k]) => [id, k]));
  const favDiff = L.favEn.filter(([id, k]) => esBy.get(id) !== k).map(([id, k]) => `${id}: EN "${k}", ES "${esBy.get(id)}"`);
  const esKeyDiff = L.favEs.filter(([, fk, k]) => fk !== k).length;
  if (favDiff.length || L.favEs.length !== L.favEn.length || new Set(L.favEn.map(x => x[0])).size !== L.favEn.length)
    flag(`a row's favorite key changes with the language (a star would not follow the student across EN/ES): ${favDiff.length} of ${L.favEn.length} rows differ, ${L.favEs.length} Spanish rows: ${JSON.stringify(favDiff.slice(0, 3))}`);
  cases++;
  const favKeys = L.favEn.map(x => x[1]), favTwice = favKeys.filter((k, i) => favKeys.indexOf(k) !== i);
  if (favTwice.length || L.favValid.length) flag(`favorite keys drawn twice ${JSON.stringify(favTwice)} (two songs of one title by two artists: add the title to SONG_FAV_KEEPS in app/explore.js with the artist of the song that had it first) or refused by songFavIsKey ${JSON.stringify(L.favValid)}`);
  cases++;
  const favNotKey = L.favEn.filter(([, fk, k]) => fk !== k);
  if (favNotKey.length) flag(`${favNotKey.length} English rows whose favorite key is not their list key: ${JSON.stringify(favNotKey.slice(0, 3))}`);
  cases++;
  /* Re-pinned 2026-12-14 (VIDEO-ONLY SONGS): the 58 keys of 2026-12-13 split into the 23 on the students' list
     (FAV_KEYS_PINNED: each must stay there) and the 35 of the songs with no card (FAV_KEYS_VIDEO_ONLY: each must still
     be some row's key, on the Video-only songs page or back on the list, so the stars stored under it come back with
     the song). favKeys are every row's (songsAllRows). */
  const shownFav = new Set(L.favEn.filter(([, , k]) => L.shown.includes(k)).map(x => x[1]));
  const favGone = FAV_KEYS_PINNED.filter(k => !shownFav.has(k)), voGone = FAV_KEYS_VIDEO_ONLY.filter(k => !favKeys.includes(k));
  if (favGone.length || FAV_KEYS_PINNED.length !== FAV_KEYS_PINNED_N || voGone.length || FAV_KEYS_VIDEO_ONLY.length !== FAV_KEYS_VIDEO_ONLY_N)
    flag(`favorite keys gone from the students' list (renamed or removed): ${JSON.stringify(favGone)} of ${FAV_KEYS_PINNED.length} pinned (want ${FAV_KEYS_PINNED_N}); keys of the video-only songs gone from every row: ${JSON.stringify(voGone)} of ${FAV_KEYS_VIDEO_ONLY.length} pinned (want ${FAV_KEYS_VIDEO_ONLY_N}). Stars students stored under those keys would be orphaned: counted and shown nowhere. Keep each song's key (songsFavKeyOf in app/explore.js)`);
  cases++;
  if (!L.builtKeys || L.builtKeys[0] !== 'sb pin00001' || L.builtKeys[1] !== L.builtKeys[0] || !L.noKey || L.noKey.key !== '' || L.noKey.star !== '')
    flag(`a built song's star key must be its id, kept when its title is corrected (got ${JSON.stringify(L.builtKeys)}), and a title that folds to no key must draw no star (got ${JSON.stringify(L.noKey)})`);
  cases++;
  /* 90 (2026-12-14; 100 until then): the students' list lost its 35 video-only rows and their links; 95 today. */
  if (L.bad.length || L.handlers.length < 90) flag(`${L.bad.length} of ${L.handlers.length} inline handlers on the list do not compile: ${JSON.stringify(L.bad.slice(0, 3))}`);
  /* CORE TILES OPEN THE BEST CARD (Jonathan, 2026-12-08): the REAL songsPlayAlongCard(slug) with nothing assigned or
     dated gives each Core song's power-chord whole-song card (pinned; Let It Be its library card), and caIsPlayAlongOnly() lets it open; Hidden
     falls back a layer, both Hidden gives none; a one-layer link (openSongLink) to an unreleased layer still finds none. */
  const CORE_BEST = { 'all-along-the-watchtower': 'ca-29', 'the-cure': 'ca-30', 'seven-nation-army': 'ca-31', 'luna': 'ca-32', 'sweet-child-o-mine': 'ca-33', 'let-it-be': 'ca-62' };
  try {
    const r = JSON.parse(run(`(() => {
      const keepH = hiddenActivityIds, out = { best: {}, play: {} };
      try {
        hiddenActivityIds = {};
        for (const slug of ${JSON.stringify(Object.keys(CORE_BEST))}) { const a = songsPlayAlongCard(slug); out.best[slug] = a ? a.id : null; out.play[slug] = !!a && caIsPlayAlongOnly(a); }
        out.layer2 = (songsPlayAlongCard('luna', 2) || {}).id || null;
        hiddenActivityIds = { 'ca-31': true }; out.hid1 = (songsPlayAlongCard('seven-nation-army') || {}).id || null;
        out.hid1play = !!songsPlayAlongCard('seven-nation-army') && caIsPlayAlongOnly(songsPlayAlongCard('seven-nation-army'));
        out.hid1old = caIsPlayAlongOnly((window.CLASS_ACTIVITIES || []).find(a => a.id === 'ca-31'));
        hiddenActivityIds = { 'ca-62': true }; out.hidLib = (songsPlayAlongCard('let-it-be') || {}).id || null;
        hiddenActivityIds = { 'ca-31': true, 'ca-25': true }; out.hid2 = (songsPlayAlongCard('seven-nation-army') || {}).id || null;
      } finally { hiddenActivityIds = keepH; }
      return JSON.stringify(out);
    })()`));
    for (const [slug, id] of Object.entries(CORE_BEST)) {
      cases++;
      if (r.best[slug] !== id) flag(`Core tile "${slug}" with nothing assigned opens ${r.best[slug]}, pinned ${id} (its power-chord whole-song card)`);
      if (!r.play[slug]) flag(`Core tile "${slug}": caIsPlayAlongOnly(${r.best[slug]}) is false, so the card would not open before its date`);
    }
    cases++;
    if (r.layer2 !== null) flag(`openSongLink('luna', 2) with nothing released finds ${r.layer2}; a one-layer link must still wait for that layer's card`);
    if (r.hid1 !== 'ca-25' || !r.hid1play || r.hid1old) flag(`ca-31 Hidden: the tile must fall back to ca-25 (openable) and ca-31 must not open, got ${r.hid1} / ${r.hid1play} / ${r.hid1old}`);
    if (r.hidLib !== null) flag(`ca-62 Hidden: the Let It Be tile must fall back to Song Journey, got ${r.hidLib}`);
    if (r.hid2 !== null) flag(`ca-31 and ca-25 Hidden: the tile must find no card, got ${r.hid2}`);
  } catch (e) { flag('the Core best-card run threw — ' + e.message); }
  /* VIDEO-ONLY SONGS (Jonathan, 2026-12-14: "Move them to a different page but hide it"), run for real:
     - the students' list: no row without a card (songsAllSongs, and the drawn list: one Play Along button a row);
     - the list and the Video-only songs page split every row: none on both, none on neither, and the page holds the
       35 songs pinned (FAV_KEYS_VIDEO_ONLY; a song that gets a card leaves it: re-pin on purpose);
     - the site search (buildSearchIndex, real) indexes no video-only song and every song on the list;
     - the page refuses anyone but the teacher in the console: the real renderer here (a student's page), then its own
       source run with the mode and the account set (a student with ?teacher, the teacher on the student page, signed
       out); for the teacher in the console it draws the 35 rows, Smoke on the Water with its Tutorial and Original;
     - no app part calls it: its one appearance in the app's code is its definition (no rail entry, no route). */
  let voOk = 0;
  cases++;
  if (L.shownNoCard.length || L.listRows !== L.shown.length || L.listPlays !== L.listRows) flag(`the students' Songs list must have 0 video-only rows: ${L.shownNoCard.length} rows with no card ${JSON.stringify(L.shownNoCard.slice(0, 3))}, ${L.listRows} rows drawn with ${L.listPlays} Play Along buttons for ${L.shown.length} songs`);
  else voOk++;
  cases++;
  const both = L.shown.filter(k => L.vo.includes(k)), neither = L.keys.filter(k => !L.shown.includes(k) && !L.vo.includes(k));
  if (both.length || neither.length || L.voCard.length || JSON.stringify(L.vo) !== JSON.stringify([...FAV_KEYS_VIDEO_ONLY].sort()))
    flag(`the Video-only songs page: ${L.vo.length} songs ${JSON.stringify(L.vo)} (pinned ${FAV_KEYS_VIDEO_ONLY.length}: ${JSON.stringify([...FAV_KEYS_VIDEO_ONLY].sort().filter(k => !L.vo.includes(k)))} missing), on the list too ${JSON.stringify(both)}, on neither ${JSON.stringify(neither)}, with a card ${JSON.stringify(L.voCard)}`);
  else voOk++;
  let S = null;
  try {
    S = JSON.parse(await run(`(async () => {
      const keepE = ensureAllModuleData; ensureAllModuleData = async () => true;
      let ix = [];
      try { ix = await buildSearchIndex(); } finally { ensureAllModuleData = keepE; }
      songsTakeModuleSongs();
      const found = new Set(ix.filter(e => e.kind === 'song').map(e => e.songKey));
      const shownNames = songsAllSongs().map(r => r.key), voNames = songsVideoOnlySongs().map(r => r.key);
      return JSON.stringify({ songs: found.size, vo: voNames.length, shown: shownNames.length, voFound: voNames.filter(n => found.has(n)), shownLost: shownNames.filter(n => !found.has(n)) });
    })()`));
  } catch (e) { flag('the site search run threw — ' + e.message); }
  cases++;
  if (!S || S.voFound.length || S.shownLost.length || S.vo < 35 || !S.shown) flag(`the site search must index no video-only song and every song on the Songs page: ${JSON.stringify(S)}`);
  else voOk++;
  /* Find's song results, run (Friday check, 2026-12-25): every song is found by its artist in EITHER language and by its own chords, D7 and
     Gm included; and a picked song's title leaves the Songs page's box when the rail opens the page again, a student's own words do not. */
  let G = null;
  try {
    G = JSON.parse(await run(`(async () => {
      const keepE = ensureAllModuleData, keepIx = searchIndex, keepGet = document.getElementById, keepGo = goExploreHash, keepRoute = routeExploreHash, keepPaint = songsLibRepaint, keepFind = songsFind, keepHist = globalThis.history;
      const out = { songs: 0, chordLost: [], artistLost: [], picks: 0, pickBad: [] };
      ensureAllModuleData = async () => true;
      const res = { innerHTML: '' };
      try {
        searchIndex = await buildSearchIndex();
        songsTakeModuleSongs();
        const rows = songsAllSongs(), songs = searchIndex.filter(e => e.kind === 'song');
        out.songs = rows.length;
        document.getElementById = id => (id === 'search-results' ? res : null);
        for (const r of rows) {
          const e = songs.find(x => x.songKey === r.key);
          const own = (e && e.chords) || [];
          if (own.length >= 2) { runSearch([...own, 'D7', 'Em'].join(' ')); if (!res.innerHTML.replace(/<[^>]*>/g, '').includes(escHtml(r.title.slice(-5)))) out.chordLost.push(r.key);   // the end of the title: a result's text starts with … when it is long
          }
          const names = [r.main, r.sg].flatMap(o => o ? [o.title || o.name, o.title_es || o.name_es] : []).map(s => String(s || '').split(' \u2014 ')[0]).filter(Boolean);
          for (const n of [...names, r.artistEn].filter(Boolean)) if (!e || !searchFold(n).split(/[\\s,]+/).filter(Boolean).every(w => e.hay.includes(w))) out.artistLost.push(r.key + ': ' + n);
        }
        goExploreHash = () => {}; routeExploreHash = () => {}; songsLibRepaint = () => {};
        globalThis.history = { state: null, replaceState() {} };
        document.getElementById = id => (id === 'songs-screen' ? { hasAttribute: () => true } : null);
        for (const r of rows) {
          searchGoSong(r.key); out.picks++;
          if (songsFind !== r.title.slice(0, 80)) out.pickBad.push(r.key + ' not in the box');
          toggleSongsHub(); if (songsFind !== '') out.pickBad.push(r.key + ' left in the box');
        }
        songsFindSet('my own words'); toggleSongsHub(); if (songsFind !== 'my own words') out.pickBad.push('the student\\'s own words were cleared');
      } finally { ensureAllModuleData = keepE; searchIndex = keepIx; document.getElementById = keepGet; goExploreHash = keepGo; routeExploreHash = keepRoute; songsLibRepaint = keepPaint; songsFind = keepFind; globalThis.history = keepHist; }
      return JSON.stringify(out);
    })()`));
  } catch (e) { flag('the song search run threw \u2014 ' + e.message); }
  cases++;
  if (!G || !G.songs || G.chordLost.length || G.artistLost.length) flag(`Find must list every song for its own chords plus D7 and Em, and by title and artist in both languages: ${JSON.stringify(G)}`);
  else voOk++;
  cases++;
  if (!G || G.picks !== G.songs || G.pickBad.length) flag(`a song picked in Find fills the Songs page's box, and the rail opens the whole list again: ${JSON.stringify(G && G.pickBad)}`);
  else voOk++;
  const appSrc = siteSource('app.js', ROOT);
  const pick = name => { const m = new RegExp(`function\\s+${name}\\s*\\(`).exec(appSrc); return m ? appSrc.slice(m.index, appSrc.indexOf('{', m.index)) + jsFunctionBody(appSrc, name) : ''; };
  const voSrc = pick('songsVideoOnlyAllowed') + '\n' + pick('songsVideoOnlyHtml');
  const REFUSED = '<p class="sh-lib-none">This page is only for the teacher.</p>';
  let V = null;
  try {
    const as = (mode, user) => run(`(() => { const IS_TEACHER_MODE = ${mode}, currentUser = ${JSON.stringify(user)}, TEACHER_EMAIL = 'teacher@x.test';
      ${voSrc}
      return songsVideoOnlyHtml(); })()`);
    V = { real: run('songsVideoOnlyHtml()'), stuConsole: as(true, { uid: 's', email: 'stu@x.test' }), teacherApp: as(false, { uid: 't', email: 'teacher@x.test' }), out: as(true, null), teacher: as(true, { uid: 't', email: 'teacher@x.test' }) };
  } catch (e) { flag('the Video-only songs page threw — ' + e.message); }
  cases++;
  const refusedAll = V && ['real', 'stuConsole', 'teacherApp', 'out'].every(k => V[k] === REFUSED);
  const tRows = V ? (V.teacher.match(/<tr class="sh-vo-song">/g) || []).length : 0;
  const smokeVo = V ? (/<tr class="sh-vo-song">(?:(?!<\/tr>).)*?>Smoke on the Water<(?:(?!<\/tr>).)*?<\/tr>/.exec(V.teacher) || [''])[0] : '';
  if (!voSrc.includes('function songsVideoOnlyHtml') || !refusedAll || tRows !== FAV_KEYS_VIDEO_ONLY_N || !/href="https:\/\/www\.youtube\.com\/[^"]*"[^>]*>Tutorial<\/a>/.test(smokeVo) || !/>Original<\/a>/.test(smokeVo))
    flag(`the Video-only songs page must refuse anyone but the teacher in the console and list the ${FAV_KEYS_VIDEO_ONLY_N} songs for the teacher: ${V ? JSON.stringify({ real: V.real.slice(0, 80), stuConsole: V.stuConsole.slice(0, 80), teacherApp: V.teacherApp.slice(0, 80), signedOut: V.out.slice(0, 80), teacherRows: tRows, smoke: smokeVo.slice(0, 300) }) : 'not run'}`);
  else voOk++;
  cases++;
  const voCalls = (maskComments(appSrc).match(/\bsongsVideoOnlyHtml\s*\(/g) || []).length;
  if (voCalls !== 1) flag(`songsVideoOnlyHtml appears ${voCalls} times in the app's code (want 1, its definition): only the teacher console may draw the Video-only songs page`);
  else voOk++;
  if (cases !== SONG_LIST_CASES) flag(`ran ${cases} cases, pinned ${SONG_LIST_CASES}`);
  if (!bad) ok(`1es: the song list run for real: ${L.n} songs, one row each (${L.module.length} from the module data, ${L.lib.length} Songs-list songs, ${L.libCards.length} of ${L.libCards.length} Songs-list cards on a row by id, merged by title and artist; the Student choice line left off; ${Object.keys(SONG_LIST_PLANTS).length} plants of same-title built songs, each alone, kept apart or merged as pinned, every star key the same in Spanish); La Bamba, Let It Be, Sweet Child, Just Like Heaven, Watchtower, Madrecita and a video-only song off the list read right in the Versions column (tags inside the card, links outside it, never a view), in Spanish too; ${L.handlers.length} inline handlers compile; ${L.favEn.length} of ${L.favEn.length} rows keep one favorite key in English and Spanish (${esKeyDiff} with another list key in Spanish), unique, the English list key, ${FAV_KEYS_PINNED.length - favGone.length} of ${FAV_KEYS_PINNED_N} pinned keys still on the list and ${FAV_KEYS_VIDEO_ONLY.length - voGone.length} of ${FAV_KEYS_VIDEO_ONLY_N} of the video-only songs kept, a built song keyed by its id, no star for no key, two coded "Creep"s by two artists starred apart (SONG_FAV_KEEPS planted); with nothing assigned the 6 Core songs open their best card (the power-chord cards ca-29..ca-33, openable before release, and Let It Be's ca-62; Hidden falls back a layer, a one-layer link still waits); VIDEO-ONLY SONGS ${voOk} of 7: the students' list ${L.shown.length} songs, 0 with no card, the Video-only songs page the other ${L.vo.length} of ${L.n}, the site search ${S ? S.songs : '?'} song entries with none of the ${S ? S.vo : '?'} video-only ones, the page refused 4 of 4 times for anyone but the teacher in the console and drawn with ${FAV_KEYS_VIDEO_ONLY_N} rows for the teacher, called by no app part`);
}

export { checkSiteFill, checkNoClickMidSeek, checkJourneySaveRetry, checkManageLayout, checkGamesGroups,
  checkTitleHeadings, checkSignInAccountChooser, checkRailDefault, checkLessonTwoCol, checkSongTiles };
