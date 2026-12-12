#!/usr/bin/env node
/* lint.mjs — the site's "name checker": ESLint over every shipped script, page by page (2026-11-13).

     node tools/lint.mjs              a short report; exits 0 (report-only), even when the linter cannot run (it says so)
     node tools/lint.mjs --strict     exit 1 when any error-level finding is left (see "Strict" below), 2 when it cannot run
     node tools/lint.mjs --verbose    also list every no-unused-vars warning
     node tools/lint.mjs --github     also print GitHub annotations (::warning per finding, ::notice with counts)
     node tools/lint.mjs --root=DIR   lint another site folder (a scratch copy with a planted fault)

   Zero dependencies itself. It runs ESLint fetched by npx at the exact versions pinned in eslint.config.mjs
   (`npx --yes -p eslint@X -p globals@Y node tools/lint.mjs --inner …`), so nothing is installed in the repo and
   nothing here ships. npx needs the network the first time; after that it uses npm's cache. It runs on GitHub
   (.github/workflows/checks.yml, job "lint", never failing the run); it is NOT part of tools/checks.mjs.

   ── Why page by page ──
   Every script on a page shares one global scope, so a name declared at the top of one script is a global in all
   the others. The pages:
     index.html     its <script src> tags (the app parts, i18n.js, …) and the scripts it loads LATER on demand:
                    the arcade parts (COACH_JS_PARTS), the console parts (TEACHER_JS_PARTS), module-N.js and the
                    "Hear It First" files trainer-site-adapter.js loads (its `var need = [...]` line) and the Finger View
                    files fingerview-site-adapter.js loads (its literal loadScriptOnce('fingerview…') names)
     tabs/*.html    each Song Journey page: its <script src> tags and its inline <script> blocks
     other *.html   in the repo root and tabs/: their scripts and inline blocks
     sw.js          alone, with the service-worker globals
     lyrics.html's Worker  lyrics/shape.js, lyrics/engine.js, lyrics/worker.js, with the worker globals
   Pass 1 collects each script's own top-level names (its declarations, and what it puts on `window`).
   Pass 2 lints each script once per page it is on, with the names the page's OTHER scripts declare as globals.
   A finding on a shared script (i18n.js, tuner.js, …) is printed once, with the pages it shows on when that is
   not all of them.

   ── Inline handlers ──
   The site builds most of its buttons as HTML strings: `onclick="caOpen(${jsonAttrArg(id)})"`. ESLint cannot see
   inside a string, so this file pulls every on*="…" / on*='…' attribute value out of every script and HTML page,
   puts each `${…}` back as the placeholder $TPL$, undoes the HTML entities and JS escapes, and lints the result
   as a function body on the same page. A value pasted in by string concatenation ('…go(\'' + id + '\')…') is a
   placeholder too. A name built from a placeholder (`pc${kind}Play()`) cannot be checked and is counted as
   "dynamic". An attribute inside a comment (JS, or <!-- --> in a page) is not a handler and is not read. A value
   that does not parse is read once more with any placeholder that sits straight after a string's closing quote
   dropped ('${id}'${extraArg}: that placeholder is a piece of code, `,5`); one that still does not parse is
   counted as "skipped" (listed with --verbose).

   ── Load order ──
   Its own check: a statement that runs when its script loads (not inside a function) and uses a name that only a
   LATER script on that page declares. Order = the page's non-deferred scripts in document order, then its
   deferred ones, then the on-demand ones (arcade, console, Hear It First, modules). `typeof x` is not a use. Code
   inside an IIFE ((function(){…})(), (() => {…})(), .call(this)) runs at load and is checked too.

   ── What it cannot see ──
     * Reachability. A name that only the console (teacher-*.js) or the arcade (coach-*.js) declares, called from
       inside an app FUNCTION, is not flagged: on index.html those scripts share the page, and the app loads them
       before calling in (ensureCoachJs / ensureTeacherJs). Calling one before its script loaded is a run-time bug
       this tool cannot see (tools/slow-load.mjs and the smoke walk can).
     * Load order through a call: top-level code that calls a function of its own, which then uses a later name.
     * Handlers set any other way: el.setAttribute('onclick', '…'), el.onclick = '…' strings, a computed
       attribute name (`on${k}="…"`), or a handler value split over lines.

   ── Reading the report ──
   load-order findings print first, then no-undef with the untagged lines first (GitHub shows only the first few
   annotations of a step). Each no-undef line is `file:lines name`, tagged when it applies:
     [guarded]      THIS use is protected by a `typeof name` test: inside the branch of an if / ?: whose test has it,
                    on the right of an && / || whose left has it, or after `if (…typeof name…) return;` earlier in
                    the same block (the call is meant to be skipped when the name is absent)
     [write]        the name is assigned, never declared: it becomes a global in sloppy mode (it works, but a typo
                    in such a name would silently make a second variable)
     [handler]      inside an inline on*="…" handler in an HTML string
     [pages: …]     only on those pages (the script is on other pages where the name exists)

   ── Strict ──
   --strict exits 1 when any error-level finding is left, except no-undef lines tagged [guarded]: a typeof guard
   on a name that one page lacks is the design (fab-tools.js on a Journey page), not a bug. */
import { readFileSync, readdirSync, existsSync, realpathSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve, relative, delimiter, posix } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { siteParts } from './site-src.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const TOOL_ROOT = resolve(HERE, '..');
const argv = process.argv.slice(2);
const flag = n => argv.includes('--' + n);
const opt = (n, d) => { const a = argv.find(x => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const ROOT = resolve(opt('root', TOOL_ROOT));
/* The linter could not run (no site, no network for npx, a wrong ESLint): say so, and still exit 0 unless --strict,
   so the report-only job never fails for a reason that is not a finding. */
function cannotRun(why) {
  console.error('lint: the linter did not run: ' + why);
  if (flag('github')) console.log(`::warning title=lint did not run::${why.replace(/\r?\n/g, ' ')}`);
  process.exit(flag('strict') ? 2 : 0);
}
if (!existsSync(join(ROOT, 'index.html'))) cannotRun(`${ROOT} has no index.html`);

const configMod = await import(pathToFileURL(join(TOOL_ROOT, 'eslint.config.mjs')).href);
const { ESLINT_VERSION, GLOBALS_VERSION, scriptConfig } = configMod;

/* ── Outer run: fetch the pinned ESLint with npx and run this file again inside it ── */
if (!flag('inner')) {
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  /* On Windows npx.cmd needs a shell, and a shell splits an argument at its spaces: the path of this file in a
     folder named "guitar-class website" arrived as two words and node could not find the module (2026-11-16).
     So there every argument with a space or a quote in it is wrapped in double quotes. */
  const win = process.platform === 'win32';
  const q = a => win && /[\s"]/.test(a) ? '"' + a.replace(/"/g, '\\"') + '"' : a;
  const r = spawnSync(npx, ['--yes', '-p', `eslint@${ESLINT_VERSION}`, '-p', `globals@${GLOBALS_VERSION}`,
    'node', fileURLToPath(import.meta.url), '--inner', ...argv].map(q),
    { stdio: 'inherit', shell: win });
  if (r.error) cannotRun('could not start npx: ' + r.error.message);
  /* The inner run exits 0, or 3 for "--strict and findings are left". Any other code means npx or the inner run
     broke (an npm outage exits 1). */
  if (r.status !== 0 && r.status !== 3) cannotRun(`npx exited ${r.status ?? 'on signal ' + r.signal}`);
  process.exit(r.status === 3 ? 1 : 0);
}

/* ── Inner run: ESLint and globals are on PATH (npx put their .bin there) ── */
function npxModules() {
  for (const d of (process.env.PATH || '').split(delimiter)) {
    if (existsSync(join(d, 'eslint')) || existsSync(join(d, 'eslint.cmd'))) {
      const nm = dirname(d);
      if (existsSync(join(nm, 'eslint', 'package.json')) && existsSync(join(nm, 'globals', 'package.json'))) return nm;
    }
  }
  cannotRun('--inner found no eslint + globals install on PATH (run it without --inner)');
}
const req = createRequire(join(npxModules(), 'noop.js'));
const { Linter } = req('eslint');
const GLOBALS = req('globals');
const realVersion = req('eslint/package.json').version;
if (realVersion !== ESLINT_VERSION) cannotRun(`npx gave ESLint ${realVersion}, pinned ${ESLINT_VERSION}`);

const read = rel => readFileSync(join(ROOT, rel), 'utf8');
const lineOf = (text, idx) => { let n = 1; for (let i = 0; i < idx; i++) if (text.charCodeAt(i) === 10) n++; return n; };

/* ── Units: a script file, an inline <script> block, or the handlers pulled out of one file ── */
const units = new Map();   // key → { key, file, code, lineMap?, kind }
function scriptUnit(rel) {
  if (!units.has(rel)) units.set(rel, { key: rel, file: rel, code: read(rel), kind: 'script' });
  return rel;
}

/* <script> tags of an HTML page, in run order: classic non-deferred in document order, then deferred. */
function htmlScripts(htmlRel) {
  const html = read(htmlRel), dir = posix.dirname(htmlRel);
  const now = [], later = [];
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = m[1], src = /\ssrc="([^"]+)"/.exec(attrs);
    if (/type="(?!text\/javascript)/i.test(attrs)) continue;
    const deferred = /\s(defer|async)\b/i.test(attrs);
    if (src) {
      if (/^(https?:)?\/\//.test(src[1])) continue;
      const rel = posix.normalize(posix.join(dir, src[1].replace(/[?#].*$/, '')));
      if (!existsSync(join(ROOT, rel))) { console.error(`lint: ${htmlRel} loads ${rel}, which does not exist`); continue; }
      (deferred ? later : now).push(scriptUnit(rel));
    } else if (m[2].trim()) {
      const start = m.index + m[0].indexOf('>') + 1;
      const line = lineOf(html, start);
      const key = `${htmlRel}#script@${line}`;
      units.set(key, { key, file: htmlRel, code: '\n'.repeat(line - 1) + m[2], kind: 'inline' });
      now.push(key);
    }
  }
  return [...now, ...later];
}

/* Inline handler values: on<event>="…" or on<event>='…' (optionally \"-escaped inside a JS string). */
const HANDLER_STATS = { found: 0, skipped: [], dynamic: new Set() };
const linter = new Linter({ cwd: ROOT });
const parses = code => !linter.verify(code, [{ languageOptions: { ecmaVersion: 'latest', sourceType: 'script' } }], { filename: join(ROOT, 'x.js') }).some(m => m.fatal);
/* The [start, end) ranges of the comments in a script, from the parser (a `//` inside a string, like a URL, is
   not a comment). A script that does not parse gives none, so nothing in it is skipped. */
function jsCommentRanges(code, offset = 0) {
  const ranges = [];
  const plugin = { rules: { comments: { create(context) { return { Program() {
    for (const c of context.sourceCode.getAllComments()) ranges.push([c.range[0] + offset, c.range[1] + offset]);
  } }; } } } };
  linter.verify(code, [{ plugins: { lintread: plugin }, rules: { 'lintread/comments': 'error' }, languageOptions: { ecmaVersion: 'latest', sourceType: 'script' } }], { filename: join(ROOT, 'x.js') });
  return ranges;
}
/* An HTML page: its <!-- --> comments outside <script>, and the JS comments of its inline <script> blocks. */
function htmlCommentRanges(html) {
  const ranges = [], blocks = [];
  for (const m of html.matchAll(/(<script\b[^>]*>)([\s\S]*?)<\/script>/gi)) {
    const start = m.index + m[1].length;
    blocks.push([m.index, m.index + m[0].length]);
    if (!/\ssrc=/i.test(m[1]) && m[2].trim()) ranges.push(...jsCommentRanges(m[2], start));
  }
  for (const m of html.matchAll(/<!--[\s\S]*?-->/g)) {
    if (!blocks.some(([a, b]) => m.index >= a && m.index < b)) ranges.push([m.index, m.index + m[0].length]);
  }
  return ranges;
}
/* A ${…} placeholder straight after a string literal's closing quote ('${id}'${extraArg}) can only be a piece of
   code (`,5`, a further argument), never a value: a value there would not parse at run time either. Such a
   placeholder is dropped. Used only on a handler that did not parse as read, so a handler that parses is linted
   exactly as before. */
function dropFragmentsAfterStrings(body) {
  let out = '', q = null;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    out += c;
    if (q) {
      if (c === '\\' && i + 1 < body.length) { out += body[++i]; continue; }
      if (c === q) { q = null; while (body.startsWith('$TPL$', i + 1)) i += 5; }
    } else if (c === '"' || c === "'") q = c;
  }
  return out;
}
function handlerUnit(fileRel, text) {
  const out = [], lineMap = [0];
  const re = /(?<=[\s"'`])on[a-z]{3,}=(\\?)(["'])/g;
  /* A handler written inside a comment (a note about the old onclick="…('uid')" strings) is not one. */
  const comments = fileRel.endsWith('.html') ? htmlCommentRanges(text) : jsCommentRanges(text);
  const inComment = at => comments.some(([a, b]) => at >= a && at < b);
  let m;
  while ((m = re.exec(text))) {
    if (inComment(m.index)) continue;
    const esc = m[1], q = m[2];
    let i = re.lastIndex, val = '', ok = false;
    while (i < text.length) {
      const c = text[i];
      if (c === '\n') break;
      if (c === '$' && text[i + 1] === '{') {
        let depth = 0, j = i + 1;
        for (; j < text.length; j++) { if (text[j] === '{') depth++; else if (text[j] === '}' && --depth === 0) break; }
        val += '$TPL$'; i = j + 1; continue;
      }
      if (esc ? (c === '\\' && text[i + 1] === q) : c === q) { ok = true; break; }
      if (c === '\\' && i + 1 < text.length) { val += c + text[i + 1]; i += 2; continue; }
      val += c; i++;
    }
    if (!ok) continue;
    re.lastIndex = i + 1;
    /* A handler built by string concatenation across the JS string's own quotes ('…onclick="go(\'' + id + '\')"…'):
       an unescaped quote, `+ … +`, the same quote again is a value pasted in, like a ${…}. Then undo JS escapes. */
    val = val.replace(/(?<!\\)(['"`])\s*\+[^\n]*?\+\s*(?<!\\)\1/g, '$TPL$').replace(/\\(.)/g, '$1');
    const body = val.replace(/&quot;/g, '"').replace(/&#0*39;|&#x0*27;|&apos;/gi, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    if (!/[A-Za-z_$]/.test(body)) continue;
    HANDLER_STATS.found++;
    let fn = `;(function (event) { ${body}\n});`;
    const line = lineOf(text, m.index);
    if (!parses(fn)) fn = `;(function (event) { ${dropFragmentsAfterStrings(body)}\n});`;
    if (!parses(fn)) { HANDLER_STATS.skipped.push(`${fileRel}:${line} ${body}`); continue; }
    out.push(fn);
    lineMap.push(line, line);
  }
  if (!out.length) return null;
  const key = fileRel + '#handlers';
  units.set(key, { key, file: fileRel, code: out.join('\n'), lineMap, kind: 'handlers' });
  return key;
}

/* ── The pages ── */
const pages = [];   // { name, keys: [unit keys in run order], lazyFrom: index where on-demand scripts start, env }
function htmlFiles() {
  const list = [];
  for (const d of ['', 'tabs']) {
    let names = [];
    try { names = readdirSync(join(ROOT, d)); } catch { continue; }
    for (const f of names.sort()) if (f.endsWith('.html')) list.push(d ? d + '/' + f : f);
  }
  return list;
}
for (const html of htmlFiles()) {
  const keys = htmlScripts(html);
  const lazyFrom = keys.length;
  if (html === 'index.html') {
    const adapter = existsSync(join(ROOT, 'trainer-site-adapter.js')) ? read('trainer-site-adapter.js') : '';
    const need = /var need = \[([^\]]*)\]/.exec(adapter);
    const trainer = need ? [...need[1].matchAll(/'([^']+)'/g)].map(x => x[1]) : [];
    if (adapter && !need) console.error('lint: trainer-site-adapter.js has no `var need = [...]` line: the Hear It First files are not linted');
    /* Finger View (2026-12-12): the files fingerview-site-adapter.js loads, and the ones those load, by their literal
       loadScriptOnce('…') names (no `need` list there). */
    const fvFiles = [];
    for (let grew = true, from = ['fingerview-site-adapter.js']; grew;) {
      grew = false;
      for (const f of from) {
        const src = existsSync(join(ROOT, f)) ? read(f) : '';
        for (const m of src.matchAll(/loadScriptOnce\('(fingerview[\w-]*\.js)'\)/g)) if (!fvFiles.includes(m[1])) { fvFiles.push(m[1]); grew = true; }
      }
      from = fvFiles.slice();
    }
    if (existsSync(join(ROOT, 'fingerview-site-adapter.js')) && !fvFiles.length) console.error("lint: fingerview-site-adapter.js loads no loadScriptOnce('fingerview…') file: the Finger View files are not linted");
    const modules = readdirSync(ROOT).filter(f => /^module-\d+\.js$/.test(f)).sort((a, b) => parseInt(a.slice(7)) - parseInt(b.slice(7)));
    for (const rel of [...siteParts('coach.js', ROOT), ...siteParts('teacher.js', ROOT), ...trainer, ...fvFiles, ...modules]) {
      if (existsSync(join(ROOT, rel)) && !keys.includes(rel)) keys.push(scriptUnit(rel));
    }
  }
  const h = handlerUnit(html, read(html));
  for (const k of [...keys]) { const u = units.get(k); if (u.kind === 'script') { const hk = handlerUnit(k, u.code); if (hk) keys.push(hk); } }
  if (h) keys.push(h);
  pages.push({ name: html, keys, lazyFrom, env: 'browser' });
}
if (existsSync(join(ROOT, 'sw.js'))) pages.push({ name: 'sw.js', keys: [scriptUnit('sw.js')], lazyFrom: 1, env: 'serviceworker' });
/* lyrics.html's Worker (2026-12-10, quick songs stage 4): lyrics/page.js starts it from a blob that sets self.LY_BASE and
   loads lyrics/worker.js, whose first line loads lyrics/shape.js and lyrics/engine.js with importScripts. The library
   engine.js imports at run time (vendor/transformers-*) is not linted, like vendor/pdfjs. */
const LY_WORKER = ['lyrics/shape.js', 'lyrics/engine.js', 'lyrics/worker.js'].filter(f => existsSync(join(ROOT, f)));
if (LY_WORKER.length) pages.push({ name: 'lyrics.html (its Worker)', keys: LY_WORKER.map(scriptUnit), lazyFrom: LY_WORKER.length, env: 'worker' });

/* ── Pass 1: each unit's own top-level names ──
   declared: its top-level declarations (var / let / const / function / class): two scripts on one page declaring
             the same name is what no-redeclare reports.
   exported: names it puts on the global object without declaring them: `window.X = …` (also self. / globalThis.)
             and the UMD shape `(function (root, factory) { … root.X = api; })(typeof self !== 'undefined' ? self :
             this, …)` the trainer files use. Other scripts may use them; no-redeclare does not look at them.
   A bare write to a name nobody declares (`foo = 1`) is NOT taken as a declaration: every use of it is reported,
   tagged [write]. */
const declared = new Map();   // key → Set of declared names
const exported = new Map();   // key → Set of names put on the global object
const parseErrors = [];
const implicitWrites = new Set();   // names some script assigns while no script on its page declares them
function collectPlugin(decl, exp) {
  return { rules: { collect: { create(context) {
    const sc = context.sourceCode;
    const GLOBAL_OBJ = /\b(self|window|globalThis|this)\b/;
    const declaredHere = (name, node) => { for (let s = sc.getScope(node); s; s = s.upper) if (s.set.has(name)) return true; return false; };
    function globalObject(id, node) {
      if (['window', 'self', 'globalThis'].includes(id.name)) return true;
      for (let s = sc.getScope(node); s; s = s.upper) {
        const v = s.set.get(id.name);
        if (!v) continue;
        const d = v.defs[0];
        if (!d || d.type !== 'Parameter') return false;
        const fn = d.node, call = fn.parent, at = fn.params.indexOf(d.name);
        return !!(call && call.type === 'CallExpression' && call.callee === fn && at >= 0 && call.arguments[at] && GLOBAL_OBJ.test(sc.getText(call.arguments[at])));
      }
      return false;
    }
    return {
      AssignmentExpression(node) {
        const l = node.left;
        if (l.type !== 'MemberExpression' || l.object.type !== 'Identifier' || !globalObject(l.object, node)) return;
        /* `window.X = Y` with Y a name this script never declares exports nothing: that is the line left behind
           when the function was deleted, and it must not hide every use of X elsewhere. */
        if (node.right.type === 'Identifier' && !declaredHere(node.right.name, node)) return;
        if (!l.computed && l.property.type === 'Identifier') exp.add(l.property.name);
        else if (l.computed && l.property.type === 'Literal' && typeof l.property.value === 'string') exp.add(l.property.value);
      },
      'Program:exit'(node) {
        const g = sc.getScope(node);
        for (const v of g.variables) if (v.defs.length) decl.add(v.name);
        for (const r of g.through) if (r.isWrite()) implicitWrites.add(r.identifier.name);
      },
    };
  } } } };
}
const COLLECT_ONLY = Object.fromEntries(Object.keys(scriptConfig({})[0].rules).map(r => [r, 'off']).concat([['site/collect', 'error']]));
for (const u of units.values()) {
  const decl = new Set(), exp = new Set();
  if (u.kind !== 'handlers') {
    const msgs = linter.verify(u.code, scriptConfig({}, collectPlugin(decl, exp), COLLECT_ONLY), { filename: join(ROOT, 'x.js') });
    for (const msg of msgs) if (msg.fatal) parseErrors.push({ file: u.file, line: msg.line, text: msg.message });
  }
  declared.set(u.key, decl);
  exported.set(u.key, exp);
}

/* ── Pass 2: lint each unit on each page ── */
function loadOrderPlugin() {
  return { rules: { 'load-order': { meta: { schema: false }, create(context) {
    const later = context.options[0] || {};
    return { 'Program:exit'(node) {
      const g = context.sourceCode.getScope(node);
      for (const v of g.variables) {
        if (!later[v.name] || v.defs.length) continue;
        for (const ref of v.references) {
          const p = ref.identifier.parent;
          if (p && p.type === 'UnaryExpression' && p.operator === 'typeof') continue;
          let s = ref.from, inFn = false;
          for (; s; s = s.upper) {
            if (s.type.startsWith('class-')) { inFn = true; break; }
            if (s.type !== 'function') continue;
            /* An IIFE runs at load: (function(){…})(), (() => {…})(), (function(){…}).call(this), !function(){…}(). */
            const fnNode = s.block, call = fnNode.parent;
            const invoked = call && call.type === 'CallExpression' && (call.callee === fnNode
              || (call.callee.type === 'MemberExpression' && call.callee.object === fnNode && ['call', 'apply'].includes(call.callee.property.name)));
            if (!invoked) { inFn = true; break; }
          }
          if (!inFn) context.report({ node: ref.identifier, message: `${v.name} is used while this script loads, but only ${later[v.name]} declares it, and that loads later` });
        }
      }
    } };
  } } } };
}
/* site/guarded: marks each use of an undefined name that a `typeof name` test protects, so [guarded] is per use:
   inside the branch of an if / ?: whose test has `typeof name`, on the right of an && / || whose left has it, or
   after an earlier `if (…typeof name…) return / throw / continue / break;` in the same block. */
function guardPlugin() {
  const hasTypeof = (node, name) => {
    if (!node || typeof node.type !== 'string') return false;
    if (node.type === 'UnaryExpression' && node.operator === 'typeof' && node.argument.type === 'Identifier' && node.argument.name === name) return true;
    for (const k of Object.keys(node)) {
      if (k === 'parent') continue;
      const v = node[k];
      if (Array.isArray(v)) { if (v.some(x => hasTypeof(x, name))) return true; }
      else if (v && typeof v.type === 'string' && hasTypeof(v, name)) return true;
    }
    return false;
  };
  const exits = n => !!n && (['ReturnStatement', 'ThrowStatement', 'ContinueStatement', 'BreakStatement'].includes(n.type)
    || (n.type === 'BlockStatement' && n.body.length > 0 && exits(n.body[n.body.length - 1])));
  const inside = (outer, inner) => outer && outer.range[0] <= inner.range[0] && inner.range[1] <= outer.range[1];
  function guarded(id) {
    const name = id.name;
    for (let child = id, n = id.parent; n; child = n, n = n.parent) {
      if ((n.type === 'IfStatement' || n.type === 'ConditionalExpression') && child !== n.test && hasTypeof(n.test, name)) return true;
      if (n.type === 'LogicalExpression' && child === n.right && hasTypeof(n.left, name)) return true;
      if ((n.type === 'BlockStatement' || n.type === 'Program' || n.type === 'SwitchCase') && Array.isArray(n.body || n.consequent)) {
        const list = n.body || n.consequent;
        for (const st of list) {
          if (inside(st, id)) break;
          if (st.type === 'IfStatement' && exits(st.consequent) && hasTypeof(st.test, name)) return true;
        }
      }
    }
    return false;
  }
  return { rules: { guarded: { create(context) {
    return { 'Program:exit'(node) {
      for (const ref of context.sourceCode.getScope(node).through) if (guarded(ref.identifier)) context.report({ node: ref.identifier, message: 'guarded:' + ref.identifier.name });
    } };
  } } } };
}
const base = env => Object.fromEntries(Object.keys(env === 'serviceworker' ? GLOBALS.serviceworker : env === 'worker' ? GLOBALS.worker : GLOBALS.browser).map(k => [k, 'readonly']));
const findings = new Map();   // dedupe key → finding
let lintRuns = 0;
const memo = new Map();
for (const page of pages) {
  const declaredAt = new Map();   // name → indexes (in run order) of the units on this page that declare it
  page.keys.forEach((k, i) => { for (const n of declared.get(k)) { if (!declaredAt.has(n)) declaredAt.set(n, []); declaredAt.get(n).push(i); } });
  page.keys.forEach((k, i) => {
    const u = units.get(k), own = declared.get(k);
    const globals = base(page.env);
    const later = {};   // name → the file that first declares it, when that runs after this unit (load-order)
    for (const [n, at] of declaredAt) {
      const others = at.filter(j => j !== i);
      if (!others.length) continue;
      globals[n] = 'writable';   // declared by another script on the page; when this one declares it too, no-redeclare says so
      if (u.kind !== 'handlers' && !own.has(n) && others[0] > i) later[n] = units.get(page.keys[others[0]]).file;
    }
    for (const o of page.keys) for (const n of exported.get(o)) if (!(n in globals) && !own.has(n)) globals[n] = 'writable';
    if (u.kind === 'handlers') globals.$TPL$ = 'readonly';
    const extra = u.kind === 'handlers'
      ? { 'no-unused-vars': 'off', 'no-redeclare': 'off' }
      : { 'site/load-order': ['error', later] };
    /* The six Song Journey pages give a shared script the same names: lint it once per distinct name set. */
    const memoKey = k + '\n' + Object.keys(globals).sort().join(',') + '\n' + JSON.stringify(later);
    let msgs = memo.get(memoKey);
    if (!msgs) {
      lintRuns++;
      const plugin = { rules: { ...loadOrderPlugin().rules, ...guardPlugin().rules } };
      msgs = linter.verify(u.code, scriptConfig(globals, plugin, { ...extra, 'site/guarded': 'warn' }), { filename: join(ROOT, 'x.js') });
      memo.set(memoKey, msgs);
    }
    const guardedAt = new Set(msgs.filter(m => m.ruleId === 'site/guarded').map(m => `${m.line}:${m.column}`));
    for (const msg of msgs) {
      if (msg.fatal || msg.ruleId === 'site/guarded') continue;   // a script that does not parse is reported once, from pass 1
      const rule = msg.ruleId === 'site/load-order' ? 'load-order' : msg.ruleId;
      const line = u.lineMap ? u.lineMap[msg.line] : msg.line;
      let name = '';
      if (rule === 'no-undef') name = (/^'([^']+)'/.exec(msg.message) || [])[1] || msg.message;
      if (rule === 'no-undef' && name.includes('$TPL$')) { HANDLER_STATS.dynamic.add([u.file, line, name].join('|')); continue; }
      let text = msg.message;
      if (rule === 'no-redeclare' && /built-in global/.test(text)) {
        const n = (/^'([^']+)'/.exec(text) || [])[1];
        const other = page.keys.find(o => o !== k && declared.get(o).has(n));
        text = `'${n}' is also declared at the top of ${other ? units.get(other).file : 'another script'}`;
        if (!other) continue;   // a browser global (name, status, …): a top-level `var name` here is the site's own choice
      }
      const dk = [u.file, line, msg.column, rule, text, u.kind === 'handlers'].join('|');
      const f = findings.get(dk) || { file: u.file, line, rule, name, text, severity: msg.severity, kind: u.kind, pages: new Set(), guarded: guardedAt.has(`${msg.line}:${msg.column}`) };
      f.pages.add(page.name);
      findings.set(dk, f);
    }
  });
}
/* The pages each unit is on, to say "only on these" for a finding that does not show on all of them. */
const unitPages = new Map();
for (const p of pages) for (const k of p.keys) { const f = units.get(k).file; if (!unitPages.has(f)) unitPages.set(f, new Set()); unitPages.get(f).add(p.name); }
const writes = implicitWrites;

/* ── Report ── */
const all = [...findings.values()].sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
const tags = f => {
  const t = [];
  if (f.rule === 'no-undef') {
    if (f.guarded) t.push('guarded');
    if (writes.has(f.name)) t.push('write');
  }
  if (f.kind === 'handlers') t.push('handler');
  const on = unitPages.get(f.file);
  if (on && f.pages.size < on.size) {
    const ps = [...f.pages];
    t.push('pages: ' + (ps.length > 2 && ps.every(p => p.startsWith('tabs/')) ? `tabs/*.html (${ps.length})` : ps.join(', ')));
  }
  return t;
};
const count = {};
for (const f of all) count[f.rule] = (count[f.rule] || 0) + 1;
const RULE_ORDER = ['load-order', 'no-undef', 'no-redeclare', 'no-dupe-keys', 'no-unreachable', 'no-unused-vars'];
const scripts = [...units.values()].filter(u => u.kind === 'script').length;
const inline = [...units.values()].filter(u => u.kind === 'inline').length;
console.log(`lint: ESLint ${ESLINT_VERSION} over ${scripts} scripts + ${inline} inline <script> blocks + ${HANDLER_STATS.found} inline handlers (${HANDLER_STATS.dynamic.size} dynamic names not checkable, ${HANDLER_STATS.skipped.length} handlers did not parse), on ${pages.length} pages (${lintRuns} lint runs)`);
const countLine = RULE_ORDER.map(r => `${r} ${count[r] || 0}`).join(' · ') + (parseErrors.length ? ` · PARSE ERRORS ${parseErrors.length}` : '');
console.log('  ' + countLine + '   (no-unused-vars is a warning; the rest are errors)');
for (const p of parseErrors) console.log(`  PARSE ERROR ${p.file}:${p.line} ${p.text}`);
let strictBad = parseErrors.length;
const ghEsc = x => String(x).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A').replace(/::/g, ': :');
const annotate = (file, line, title, text) => { if (flag('github')) console.log(`::warning file=${ghEsc(file)},line=${line},title=${ghEsc(title)}::${ghEsc(text)}`); };
if (flag('verbose')) for (const h of HANDLER_STATS.skipped) console.log(`  handler not parsed: ${h}`);
for (const rule of RULE_ORDER) {
  const list = all.filter(f => f.rule === rule);
  if (!list.length) continue;
  if (rule === 'no-unused-vars' && !flag('verbose')) { console.log(`no-unused-vars: ${list.length} (list them with --verbose)`); continue; }
  if (rule === 'no-undef') {
    /* One line per file + name + tags, so 50 uses of one helper on the Journey pages read as one line. The
       untagged ones (undefined on every page the script is on, no typeof guard) come first: those are the
       likely ReferenceErrors. */
    const groups = new Map();
    for (const f of list) {
      const t = tags(f), gk = [f.file, f.name, t.join('|')].join('#');
      if (!groups.has(gk)) groups.set(gk, { file: f.file, name: f.name, t, lines: [] });
      const g = groups.get(gk);
      if (!g.lines.includes(f.line)) g.lines.push(f.line);
      if (!t.includes('guarded')) strictBad++;
    }
    const gl = [...groups.values()];
    const plain = g => !g.t.some(x => x === 'guarded' || x.startsWith('pages:'));
    gl.sort((x, y) => (plain(y) - plain(x)) || x.file.localeCompare(y.file) || x.lines[0] - y.lines[0]);
    console.log(`no-undef (${list.length} uses in ${gl.length} groups; untagged first: undefined on every page its script is on, no typeof guard):`);
    for (const g of gl) {
      const where = `${g.file}:${g.lines.join(',')}`;
      console.log(`  ${where} ${g.name}${g.lines.length > 1 ? ' ×' + g.lines.length : ''}${g.t.length ? '  [' + g.t.join('] [') + ']' : ''}`);
      annotate(g.file, g.lines[0], 'no-undef', `${g.name} is not defined${g.lines.length > 1 ? ` (${g.lines.length} lines: ${g.lines.join(', ')})` : ''}${g.t.length ? ' [' + g.t.join('] [') + ']' : ''}`);
    }
    continue;
  }
  console.log(`${rule}:`);
  for (const f of list) {
    const t = tags(f);
    if (f.severity === 2) { strictBad++; annotate(f.file, f.line, rule, f.text + (t.length ? ' [' + t.join('] [') + ']' : '')); }
    console.log(`  ${f.file}:${f.line} ${f.text}${t.length ? '  [' + t.join('] [') + ']' : ''}`);
  }
}
if (flag('github')) console.log(`::notice title=lint (report-only)::${countLine}`);
/* exitCode, not process.exit(): see the same line in tools/tone-test.mjs (an exit during a background GC can hang Node 24). */
if (flag('strict') && strictBad) { console.log(`lint: --strict: ${strictBad} error-level finding(s) left (no-undef [guarded] lines aside)`); process.exitCode = 3; }   // the outer run turns 3 into exit 1
