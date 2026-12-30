/* tools/checks/songs.mjs — songs and Journey pages: power-chord pop-ups, file switch, date added, the library,
   retired Journey pages, caption words, rep counts, slow labels.
   Sections: 1by, 1bz, 1fa, 1bq, 1bn, 1bm, 1bg, 1bh.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged): tools/checks.mjs imports these and runs them in its main(), in its fixed order. Shared helpers and the
   run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync } from 'node:fs';
import { siteSource, siteText } from '../site-src.mjs';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT, ok, err, head, TALLY, TAB_PAGES, cssRuleMap, htmlTagAttrs } from './lib.mjs';

/* 1by. POWER-CHORD NAMES OPEN NO POP-UP WHERE THE TWO-FINGER SHAPE IS TAUGHT
   (Jonathan, 2026-10-26). The chord library draws power chords with three
   fingers, but Module 3 Set 1 (m3w1) and Module 9's power-chord re-test
   (skill m9w0-s4: its steps and its checklist row) teach the two-finger shape,
   so there a power-chord name is plain text (POWER_CHORD_NO_POPUP and
   powerChordLinksOff() in app.js). Checked by RENDERING both sets with the real
   buildSet(), in English and Spanish, and running the real wrapChordLinksIn()
   over every step text, hint and checklist label in a small fake DOM built from
   that HTML (the real walker, skip classes and all):
   - in scope: 0 power-chord links;
   - the same elements under a set outside the scope (the control; a
     checklist row there gets that set's own skill id) link every power-chord
     name, and that total is pinned (POWER_CHORD_SCOPE_LINKS) so the
     check cannot go blind or lose its scope silently;
   - m9w0's other text keeps its chord links (the scope is one skill, not the set). */
const STRUM_PATTERN_DS = 150;   // the D's in strum patterns written in letters, both languages
const POWER_CHORD_SCOPE_LINKS = 99;   // 107 until 2026-11-25: Module 9 Set 1's first pass of the re-tests was hidden ("one pass")
function checkPowerChordPopups(sets, ctx) {
  head('1by. Power-chord names open no pop-up where the two-finger shape is taught; a strum pattern\'s D is not the D chord');
  let bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  if (!ctx || !sets) { flag('1by cannot run — the 0b render context is unavailable'); return; }
  const buildSet = vm.runInContext('typeof buildSet === "function" ? buildSet : null', ctx);
  const wrap = vm.runInContext('typeof wrapChordLinksIn === "function" ? wrapChordLinksIn : null', ctx);
  if (!wrap) { flag('app.js: wrapChordLinksIn() is gone'); return; }
  const decode = s => s.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&rarr;/g, '→').replace(/&middot;/g, '·').replace(/&mdash;/g, '—').replace(/&ndash;/g, '–').replace(/&amp;/g, '&');
  const VOID = new Set(['br', 'img', 'input', 'hr', 'wbr', 'source', 'col', 'area', 'meta', 'link']);
  // A fake element: just what wrapChordLinksIn and its walker read.
  const mkEl = (tag, attrs, parent) => {
    const A = htmlTagAttrs(attrs), cls = A.class || '';
    const dataset = {};
    for (const [k, v] of Object.entries(A)) if (/^data-[a-z-]+$/.test(k)) dataset[k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = decode(v);
    const el = { tagName: tag.toUpperCase(), parentNode: parent, childNodes: [], dataset, _cls: cls.split(/\s+/).filter(Boolean),
      classList: { contains: c => el._cls.includes(c) },
      closest(sel) {
        const m = /^\.([\w-]+)(?:\[([\w-]+)(?:="([^"]*)")?\])?$/.exec(sel);
        if (!m) throw new Error(`1by fake DOM: unsupported selector ${sel}`);
        for (let p = el; p; p = p.parentNode) {
          if (!p.classList || !p.classList.contains(m[1])) continue;
          if (!m[2]) return p;
          const v = p.dataset[m[2].replace(/^data-/, '').replace(/-([a-z])/g, (_, c) => c.toUpperCase())];
          if (v !== undefined && (m[3] === undefined || v === m[3])) return p;
        }
        return null;
      } };
    return el;
  };
  const parseInto = (root, html) => {
    let cur = root;
    for (const m of html.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^>]*)>|([^<]+)/g)) {
      if (m[4] !== undefined) { cur.childNodes.push({ nodeType: 3, nodeValue: decode(m[4]), parentNode: cur }); continue; }
      const tag = m[2].toLowerCase();
      if (m[1]) { if (cur !== root && cur.tagName === tag.toUpperCase()) cur = cur.parentNode; continue; }
      const el = mkEl(tag, m[3], cur);
      cur.childNodes.push(el);
      if (!VOID.has(tag) && !/\/\s*$/.test(m[3])) cur = el;
    }
  };
  // The inner HTML of the element that opens at `at` (balanced on its own tag name).
  const innerAt = (html, at, tag) => {
    const open = html.indexOf('>', at) + 1;
    const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g');
    re.lastIndex = open;
    let depth = 1, m;
    while ((m = re.exec(html))) { depth += m[1] ? -1 : 1; if (!depth) return html.slice(open, m.index); }
    return html.slice(open);
  };
  // Every text-bearing element wrapAllChordLinks feeds the linker, with its context.
  const elementsOf = (html) => {
    const out = [];
    const ctxTags = [...html.matchAll(/<li class="step[^"]*"([^>]*)>|<div class="skill-row"([^>]*)>/g)].map(m => ({ at: m.index, kind: m[1] !== undefined ? 'step' : 'skill', attrs: m[1] !== undefined ? m[1] : m[2] }));
    for (const m of html.matchAll(/<(span) class="st-text">|<(div) class="sh">|<(div) class="sk-label">|<ul class="sh-list">/g)) {
      const owner = [...ctxTags].reverse().find(c => c.at < m.index);
      if (m[0].startsWith('<ul')) {
        const list = innerAt(html, m.index, 'ul');
        for (const li of list.matchAll(/<li>/g)) out.push({ owner, inner: innerAt(list, li.index, 'li') });
      } else out.push({ owner, inner: innerAt(html, m.index, m[1] || m[2] || m[3]) });
    }
    return out;
  };
  // Run the real linker on one element placed under `setId`'s panel; returns the chord names it linked.
  const NodeFilter = { SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2, FILTER_SKIP: 3 };
  const doc = vm.runInContext('document', ctx);
  const saved = { createTreeWalker: doc.createTreeWalker, createDocumentFragment: doc.createDocumentFragment, createElement: doc.createElement, createTextNode: doc.createTextNode, NodeFilter: ctx.NodeFilter };
  let linked = [];
  try {
    ctx.NodeFilter = NodeFilter;
    doc.createTreeWalker = (root, _show, filter) => {
      const all = [];
      const walk = n => { for (const c of n.childNodes || []) { if (c.nodeType === 3) all.push(c); else walk(c); } };
      walk(root);
      const pass = all.filter(n => filter.acceptNode(n) === NodeFilter.FILTER_ACCEPT);
      let i = 0;
      return { nextNode: () => pass[i++] || null };
    };
    doc.createDocumentFragment = () => ({ kids: [], appendChild(c) { this.kids.push(c); } });
    doc.createElement = () => ({ className: '', dataset: {}, textContent: '', addEventListener() {} });
    doc.createTextNode = t => ({ nodeValue: t });
    const replaceChild = frag => { for (const k of frag.kids) if (k.className === 'chord-link') linked.push(k.dataset.chord); };
    const isPower = c => /^[A-G][#b]?5$/.test(c);
    let inScopeEls = 0, controlLinks = 0, otherLinks = 0, langs = 0;
    const getLang = vm.runInContext('typeof getLang === "function" ? getLang : null', ctx);
    const setLang = vm.runInContext('typeof setLang === "function" ? setLang : null', ctx);
    const was = getLang ? getLang() : 'en';
    for (const lang of ['en', 'es']) {
      if (setLang) setLang(lang); else if (lang === 'es') continue;
      langs++;
      for (const setId of ['m3w1', 'm9w0']) {
        const w = sets.find(x => x.id === setId);
        if (!w) { flag(`1by: set ${setId} is gone`); continue; }
        const els = elementsOf(String(buildSet(w)));
        for (const e of els) {
          // Every element gets replaceChild, which reports the links made.
          const patch = n => { for (const c of n.childNodes || []) { if (c.nodeType !== 3) patch(c); } n.replaceChild = replaceChild; };
          const scoped = setId === 'm3w1' || (e.owner && (e.owner.kind === 'step'
            ? (/data-skills="([^"]*)"/.exec(e.owner.attrs) || [, ''])[1].split(',').includes('4')
            : /data-sid="m9w0-s4"/.test(e.owner.attrs)));
          // The real linker on this element under `sid`'s panel; returns what it linked.
          const realRun = sid => {
            const panel = mkEl('div', `class="week-panel" data-id="${sid}" data-module="${(/^m(\d+)/.exec(sid) || [])[1]}"`, null);
            // Outside the scope the checklist row is another set's too: a row
            // keeps data-sid="m9w0-s4" wherever it sits, and the scope reads it.
            const attrs = sid === setId ? e.owner && e.owner.attrs : e.owner && e.owner.attrs.replace(/data-sid="[^"]*"/, `data-sid="${sid}-s1"`);
            const owner = e.owner ? mkEl(e.owner.kind === 'step' ? 'li' : 'div', `class="${e.owner.kind === 'step' ? 'step' : 'skill-row'}"${attrs}`, panel) : panel;
            const root = mkEl('div', 'class="probe"', owner);
            parseInto(root, e.inner);
            patch(root);
            linked = [];
            wrap(root);
            return linked.slice();
          };
          const got = realRun(setId);
          if (scoped) {
            inScopeEls++;
            const p = got.filter(isPower);
            if (p.length) flag(`${setId} (${lang}): "${e.inner.replace(/<[^>]+>/g, '').slice(0, 60)}…" links ${p.join(', ')} to a pop-up — the two-finger lesson must show these as plain text (POWER_CHORD_NO_POPUP in app.js)`);
            // Control: the same element under a set outside the scope.
            controlLinks += realRun('m3w2').filter(isPower).length;
          } else otherLinks += got.length;
        }
      }
    }
    /* A D in a strum pattern written in letters ("D · D U · U D U", "D-DU-UDU") is a down-strum, not the D chord: every
       set's text through the same linker, no link inside a D / U run that holds a U (2026-12-30: Module 4 Set 2's folk
       strum linked each D). The runs are found here by splitting the text, not with the app's own pattern. The D's seen
       are pinned so the check cannot go blind, and D the chord must still link elsewhere. */
    let strumDs = 0, dChords = 0;
    const strumBad = [];
    for (const lang of ['en', 'es']) {
      if (setLang) setLang(lang); else if (lang === 'es') continue;
      for (const w of sets) {
        for (const e of elementsOf(String(buildSet(w)))) {
          const root = mkEl('div', 'class="probe"', mkEl('div', `class="week-panel" data-id="${w.id}" data-module="${(/^m(\d+)/.exec(w.id) || [])[1]}"`, null));
          parseInto(root, e.inner);
          const read = (text, links) => {
            let at = 0, run = [];
            const close = () => { if (run.some(x => x.word.includes('U'))) for (const x of run) for (let i = 0; i < x.word.length; i++) if (x.word[i] === 'D') { strumDs++; if (links.includes(x.at + i)) strumBad.push(`${w.id} (${lang}): "${text.slice(Math.max(0, run[0].at - 12), x.at + 24).trim()}"`); } run = []; };
            for (const word of text.split(/([\s·•–-]+)/)) {
              if (/^[DU]+$/.test(word)) run.push({ at, word }); else if (word && !/^[\s·•–-]+$/.test(word)) { const m = /^([DU]+)[^A-Za-z0-9#]/.exec(word); if (m) run.push({ at, word: m[1] }); close(); const z = /[^A-Za-z0-9#]([DU]+)$/.exec(word); if (z) run.push({ at: at + word.length - z[1].length, word: z[1] }); }
              at += word.length;
            }
            close();
          };
          const patch = n => { for (const c of n.childNodes || []) { if (c.nodeType !== 3) patch(c); }
            n.replaceChild = (frag, old) => { let at = 0; const links = [];
              for (const k of frag.kids) { if (k.className === 'chord-link' && k.dataset.chord === 'D') { links.push(at); dChords++; } at += String(k.nodeValue !== undefined ? k.nodeValue : k.textContent).length; }
              old._links = links; }; };
          patch(root);
          wrap(root);
          const texts = n => { for (const c of n.childNodes || []) { if (c.nodeType === 3) read(c.nodeValue, c._links || []); else texts(c); } };
          texts(root);
        }
      }
    }
    if (strumBad.length) flag(`${strumBad.length} strum-pattern D('s) link to the D chord — a down-strum is not a chord (findStrumLetterRuns, app/chordlinks.js): ${[...new Set(strumBad)].slice(0, 4).join(' · ')}`);
    if (strumDs !== STRUM_PATTERN_DS) flag(`1by: the sets' text holds ${strumDs} down-strum D's in written patterns, pinned at ${STRUM_PATTERN_DS} — a change to that text (update the pin with it), or a harness that stopped seeing them`);
    if (dChords < 50) flag(`1by: only ${dChords} D chord links in every set's text — the strum rule swallowed real chord names`);
    if (setLang) setLang(was);
    if (controlLinks !== POWER_CHORD_SCOPE_LINKS) flag(`1by: the in-scope text holds ${controlLinks} power-chord names that would link outside the scope, pinned at ${POWER_CHORD_SCOPE_LINKS} — a change to that text, or a linker that stopped seeing power chords (update the pin only for an intended text change)`);
    if (!otherLinks) flag('1by: m9w0 outside its power-chord re-test linked no chord at all — the scope swallowed the whole set, or the harness is blind');
    if (!bad) ok(`${inScopeEls} in-scope elements (m3w1 + the m9w0-s4 re-test, ${langs} languages) link 0 of ${controlLinks} power-chord names (pinned; the same text links all of them elsewhere); m9w0's other text keeps ${otherLinks} chord links; 0 of ${strumDs} down-strum D's in written strum patterns link to the D chord (${dChords} real D links stay)`);
  } catch (e) {
    flag(`1by: the fake-DOM run threw — ${e.message}`);
  } finally {
    Object.assign(doc, { createTreeWalker: saved.createTreeWalker, createDocumentFragment: saved.createDocumentFragment, createElement: saved.createElement, createTextNode: saved.createTextNode });
    ctx.NodeFilter = saved.NodeFilter;
  }
}

/* 1bz. A SECOND FILE SWITCH BEFORE THE FIRST HAS LOADED KEEPS THE PLACE
   (2026-10-26 review). Since only the teacher preloads the twin, a student's
   first Guitar press reloads the file, and src= puts the element's position
   back to 0 and pauses it until loadedmetadata. A second press (Guitar again,
   or a speed change) in that gap used to read that 0 and send the song to the
   start of the window. Checked by EXECUTING both engines (snipSetTier /
   pcRetrack via pcSetGuitar) in the 0b context with an <audio> stand-in that
   behaves like the load algorithm (src= resets position, readyState and
   paused; a seek before metadata is lost): Guitar+Guitar and Guitar+Slow, in
   each engine, must end on the same bar, still playing, a Stop in the gap
   must stay stopped, and a Slow press after the Guitar file loaded and played
   ~3 s on must land on the moved place. The case count is pinned. */
const PENDING_SWITCH_CASES = 8;
function checkPendingFileSwitch(ctx) {
  head('1bz. A second file switch before the first has loaded keeps the place');
  let bad = 0, cases = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  if (!ctx) { flag('1bz cannot run — the 0b render context is unavailable'); return; }
  const need = ['snipSetTier', 'snipToggle', 'snipStop', 'pcSetGuitar', 'pcRetrack', 'pcStop', 'pcWindow', 'snipBarsAt'];
  const missing = need.filter(n => !vm.runInContext(`typeof ${n} === "function"`, ctx));
  if (missing.length) { flag(`app.js: ${missing.join(', ')} gone — 1bz cannot drive the players`); return; }
  const savedAudio = ctx.Audio, savedRaf = ctx.requestAnimationFrame;
  class LoadAudio {
    constructor() { this.l = {}; this._src = ''; this._t = 0; this.paused = true; this.readyState = 0; this.playbackRate = 1; this.defaultPlaybackRate = 1; this.muted = false; this.seeking = false; this.ended = false; }
    get src() { return this._src; } set src(v) { this._src = v; this._t = 0; this.readyState = 0; this.paused = true; }
    get currentTime() { return this._t; } set currentTime(v) { if (this.readyState >= 1) this._t = v; }
    getAttribute(n) { return n === 'src' ? this._src : null; }
    addEventListener(t, f, o) { (this.l[t] ||= []).push({ f, once: !!(o && o.once) }); }
    removeEventListener() {}
    fire(t) { const ls = this.l[t] || []; this.l[t] = ls.filter(x => !x.once); ls.forEach(x => x.f({ type: t })); }
    play() { this.paused = false; return Promise.resolve(); } pause() { this.paused = true; } load() {}
  }
  const meta = a => { if (a.readyState === 0) { a.readyState = 1; a.fire('loadedmetadata'); } };
  const el = (dataset) => ({ dataset, isConnected: true, parentElement: null, querySelector() { return null; }, querySelectorAll() { return []; }, closest() { return null; } });
  const btn = (host, pressed) => ({ closest: () => host, _p: pressed, getAttribute() { return this._p ? 'true' : 'false'; }, setAttribute(k, v) { if (k === 'aria-pressed') this._p = v === 'true'; }, classList: { add() {}, remove() {}, toggle() {} }, querySelector() { return null; }, querySelectorAll() { return []; }, innerHTML: '' });
  try {
    ctx.Audio = LoadAudio; ctx.requestAnimationFrame = () => 0;
    const track = vm.runInContext(`Object.keys(SNIPPET_TRACKS).find(k => snippetHasFull(SNIPPET_TRACKS[k]) && SNIPPET_TRACKS[k].srcSlow)`, ctx);
    if (!track) { flag('1bz: no snippet track with a full mix and a slow tier to drive'); return; }
    /* 'meta' = the pending file finishes loading; 'move' = ~3 s of play after
       it. The last case switches AFTER a load has finished: the place must be
       the moved one, not the first switch's (a pending marker left set would
       send it back there). */
    for (const steps of [['guitar', 'guitar'], ['guitar', 'slow'], ['guitar', 'stop'], ['guitar', 'meta', 'move', 'slow']]) {
      // Snippet engine.
      const card = el({ snip: JSON.stringify({ track, fromBar: 1, bars: 8 }), guitar: '' });
      ctx.__bz = { play: btn(card), gtr: btn(card, false), slow: btn(card, false) };
      vm.runInContext('snipStop(); snipToggle(__bz.play)', ctx);
      const sa = vm.runInContext('snipState.audio', ctx); sa.readyState = 1; sa.fire('loadedmetadata'); sa._t = vm.runInContext('snipState.win.start', ctx) + 7; sa.paused = false;
      let sb0 = vm.runInContext('snipBarsAt(snipState.win, snipState.audio.currentTime)', ctx);
      vm.runInContext('__bz.st = snipState', ctx);
      for (const s of steps) {
        if (s === 'meta') { meta(vm.runInContext('__bz.st.audio', ctx)); continue; }
        if (s === 'move') { vm.runInContext('__bz.st.audio', ctx)._t += 3; sb0 = vm.runInContext('snipBarsAt(snipState.win, snipState.audio.currentTime)', ctx); continue; }
        vm.runInContext(s === 'stop' ? 'snipStop()' : `snipSetTier(__bz.${s === 'guitar' ? 'gtr' : 'slow'}, ${JSON.stringify(s)})`, ctx);
      }
      meta(vm.runInContext('__bz.st.audio', ctx));
      cases++;
      if (steps.includes('stop')) { if (vm.runInContext('snipState', ctx) || !vm.runInContext('__bz.st.audio.paused', ctx)) flag(`1bz snippet ${steps.join('+')}: playing again after a Stop in the gap`); }
      else {
        const b = vm.runInContext('snipBarsAt(snipState.win, snipState.audio.currentTime)', ctx), playing = !vm.runInContext('snipState.audio.paused', ctx);
        if (Math.abs(b - sb0) > 0.02 || !playing) flag(`1bz snippet ${steps.join('+')}: was ${sb0.toFixed(2)} bars in, now ${b.toFixed(2)} (${playing ? 'playing' : 'stopped'}) — a file switch lost the place`);
      }
      vm.runInContext('snipStop()', ctx);
      // Practice-card engine.
      const root = el({ guitar: '', rate: '1', slow: '' });
      ctx.__bz.root = root; ctx.__bz.g = { closest: () => root, setAttribute() {}, querySelectorAll() { return []; } };
      vm.runInContext(`pcState = { root: __bz.root, L: { tr: SNIPPET_TRACKS[${JSON.stringify(track)}], firstBar: 1, totalBars: 16, sections: [{ s: { label: 'x' }, fromBar: 1, bars: 16, reps: 1 }] }, audio: new Audio(), win: null, timers: [], wholeSong: true, counting: false, lastBeat: -1 };
        pcState.win = pcWindow(pcState.L, false); pcState.audio.src = snippetSrc(pcState.L.tr, false, false); pcState.audio.readyState = 4; pcState.audio.currentTime = pcState.win.start + 9; pcState.audio.paused = false; __bz.pst = pcState;`, ctx);
      let pb0 = vm.runInContext('snipBarsAt(pcState.win, pcState.audio.currentTime)', ctx);
      for (const s of steps) {
        if (s === 'meta') meta(vm.runInContext('__bz.pst.audio', ctx));
        else if (s === 'move') { vm.runInContext('__bz.pst.audio', ctx)._t += 3; pb0 = vm.runInContext('snipBarsAt(pcState.win, pcState.audio.currentTime)', ctx); }
        else if (s === 'guitar') vm.runInContext('pcSetGuitar(__bz.g)', ctx);
        else if (s === 'slow') { root.dataset.slow = '1'; vm.runInContext('pcRetrack(__bz.root)', ctx); }
        else vm.runInContext('pcStop()', ctx);
      }
      meta(vm.runInContext('__bz.pst.audio', ctx));
      cases++;
      if (steps.includes('stop')) { if (vm.runInContext('pcState', ctx) || !vm.runInContext('__bz.pst.audio.paused', ctx)) flag(`1bz card ${steps.join('+')}: playing again after a Stop in the gap`); }
      else {
        const b = vm.runInContext('snipBarsAt(pcState.win, pcState.audio.currentTime)', ctx), playing = !vm.runInContext('pcState.audio.paused', ctx);
        if (Math.abs(b - pb0) > 0.02 || !playing) flag(`1bz card ${steps.join('+')}: was ${pb0.toFixed(2)} bars in, now ${b.toFixed(2)} (${playing ? 'playing' : 'stopped'}) — a file switch lost the place`);
      }
      vm.runInContext('pcStop()', ctx);
    }
    if (cases !== PENDING_SWITCH_CASES) flag(`1bz ran ${cases} cases, pinned at ${PENDING_SWITCH_CASES}`);
    if (!bad) ok(`${cases} double switches across both players (snippet + practice card: Guitar twice, Guitar then Slow, Stop in the gap, Slow after the Guitar file loaded and played on) keep the bar and the play state`);
  } catch (e) {
    flag(`1bz: driving the players threw — ${e.message}`);
  } finally {
    ctx.Audio = savedAudio; ctx.requestAnimationFrame = savedRaf;
    try { vm.runInContext('snipStop(); pcStop(); delete globalThis.__bz', ctx); } catch {}
  }
}

/* 1fa. "DATE ADDED" HAS A DATE TO SORT BY (work order friday-findings
   2026-11-23, Part 3; Jonathan: "give the songs dates"). The Songs page's
   Date added button sorts newest first (app/explore.js songAddedOf): the
   Choice menu by each song entry's `added`, the More Play Along songs by
   each card's. Until this pin no song had one, so the button sorted exactly
   like Title. Fails the push when:
   - a coded song entry (Module 1's set `songs`, MODULE_SONGS; not the
     `request: true` row) has no `added`, or one that is not a real
     YYYY-MM-DD day between the repo's first commit (2026-05-13) and
     tomorrow;
   - two copies of one song (the same `name` in several modules) carry
     different dates (each copy has the day the song FIRST entered the data;
     the hub keeps the earliest either way);
   - a card with `library` (class-activities.js, LIBRARY: the only cards the
     Songs page can list) has no valid `added` (tools/new-playalong.mjs
     writes today's);
   - it finds no song entry or no library card at all (it would be blind).
   Built songs take their date from the database (app/builtsongs.js
   bsDayOf), not from here. */
function checkSongAdded(allSets, moduleSongsByModule) {
  head('1fa. Date added: every coded song and every Songs-page card has a real `added` day');
  let bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const okDay = d => {
    if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
    const t = Date.parse(d + 'T00:00:00Z');
    return !isNaN(t) && new Date(t).toISOString().slice(0, 10) === d && d >= '2026-05-13' && d <= tomorrow;
  };
  const entries = [];
  allSets.filter(s => s && Number(s.moduleNum) === 1 && Array.isArray(s.songs))
    .forEach(s => s.songs.forEach((sg, i) => entries.push({ sg, where: `module-1.js · set "${s.id}" songs[${i}]` })));
  for (const [m, list] of moduleSongsByModule) if (Array.isArray(list))
    list.forEach((sg, i) => entries.push({ sg, where: `module-${m}.js · MODULE_SONGS[${m}][${i}]` }));
  const byName = new Map();
  let n = 0;
  for (const { sg, where } of entries) {
    if (!sg || sg.request === true) continue;
    n++;
    const nm = String(sg.name);
    if (!okDay(sg.added)) { flag(`${where} "${nm}": \`added\` ${JSON.stringify(sg.added)} is not a real YYYY-MM-DD day from 2026-05-13 to tomorrow — give it the day the song first entered the module data (git log -S)`); continue; }
    if (!byName.has(nm)) byName.set(nm, new Map());
    byName.get(nm).set(sg.added, where);
  }
  for (const [nm, days] of byName) if (days.size > 1)
    flag(`"${nm}": its copies carry different \`added\` days (${[...days].map(([d, w]) => `${d} in ${w}`).join('; ')}) — every copy takes the day the song FIRST entered the data`);
  let activities = [];
  try {
    const sandbox = { console };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(readFileSync(join(ROOT, 'class-activities.js'), 'utf8'), sandbox, { filename: 'class-activities.js' });
    activities = sandbox.CLASS_ACTIVITIES || [];
  } catch { /* reported by 1d */ }
  let lib = 0;
  for (const a of activities) {
    if (!a || (a.library !== true && a.library !== false)) continue;
    lib++;
    if (!okDay(a.added)) flag(`class-activities.js ${a.id}: a card with \`library\` needs \`added\` (the day it reached the Songs page; library: false = the day the card was added), got ${JSON.stringify(a.added)}`);
  }
  if (!n) flag('1fa found no coded song entry — it is blind (the module loader changed?)');
  if (!lib) flag('1fa found no card with `library` in class-activities.js — it is blind');
  if (!bad) ok(`${n} song entries (${byName.size} songs) and ${lib} Songs-page card${lib === 1 ? '' : 's'}, each with a real \`added\` day; every song's copies agree`);
}

/* 1bq. THE SONG LIBRARY HOLDS NO CORE SONG (Jonathan, 2026-10-20: "make
   sure that the core songs are not included with the library songs because
   those have class activities"). A `library: true` card is on every
   student's Songs page and off the Class activities board (caIsLibraryCard
   in app.js). caIsLibraryCard already refuses a card tied to a Song Journey
   page, a whole-song card or a lyric sheet — so a Core card marked by
   mistake would silently drop out of the library instead of leaking into
   it. This check makes that mistake loud instead, and also catches the
   case the code cannot see: a Core song's card with no `journey` (a part
   card like ca-10 or ca-18) whose track or title names a Core song. It also
   requires `library` to be exactly true or false (false = a song the
   console can move, starting in Class activities; 2026-10-20) and never on
   an exit check, and proves the guard is wired: caIsSongCard must test
   `journey` and `wholeSong`, caIsLibraryCard must go through it, and
   caBoardOrder must filter on caIsLibraryCard with the console's moves. The
   Core rule covers `library: false` too: a moved Core card would leave its
   class activity. */
function checkSongLibrary() {
  head('1bq. The song library holds no Core song');
  let activities = [];
  try {
    const src = readFileSync(join(ROOT, 'class-activities.js'), 'utf8');
    const sandbox = { console };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(src, sandbox, { filename: 'class-activities.js' });
    activities = sandbox.CLASS_ACTIVITIES || [];
  } catch { return; /* reported by 1d */ }
  let bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  const appSrc = siteSource('app.js', ROOT);
  const block = /const SONG_JOURNEYS = \[([\s\S]*?)\n\];/.exec(appSrc);
  const core = block ? [...block[1].matchAll(/\bid:\s*'([^']+)'/g)].map(m => m[1]) : [];
  if (core.length !== 6) { flag(`1bq expects the six Core songs in SONG_JOURNEYS, found ${core.length}`); return; }
  // Core song names as titles spell them: "the-cure" -> "the cure".
  const coreWords = core.map(id => id.replace(/-/g, ' '));
  const fold = t => String(t || '').toLowerCase().replace(/[\u2018\u2019'".,!?]/g, '').replace(/\s+/g, ' ');
  const fn = /function caIsSongCard\(a\)\{([\s\S]*?)\n\}/.exec(appSrc);
  const lfn = /function caIsLibraryCard\(a, over\)\{([\s\S]*?)\n\}/.exec(appSrc);
  if (!fn || !lfn) flag('1bq: caIsSongCard() / caIsLibraryCard() is missing from app.js — the Core-song guard is gone');
  else if (!/a\.journey/.test(fn[1]) || !/wholeSong/.test(fn[1])) flag('1bq: caIsSongCard() no longer refuses journey / wholeSong cards');
  else if (!/if\(!caIsSongCard\(a\)\) return false;/.test(lfn[1])) flag('1bq: caIsLibraryCard() no longer goes through caIsSongCard() — a console move could put a Core song in the library');
  if (!/filter\(a => a && a\.id && !caIsLibraryCard\(a, o\.songLibrary\)\)/.test(appSrc)) flag('1bq: caBoardOrder no longer skips library cards — they would land back on the Class activities board');
  /* The one exception, Jonathan's call (2026-11-30: "put it in the songs part of the website so students can access
     it whenever"): ca-58, the Watchtower strum pattern, a strum drill on the Core song's track, not its play-along.
     Still refused if it gains a journey, wholeSong or a sheet (caIsSongCard would drop it silently). */
  /* And ca-62, the "Let It Be" play-along (Jonathan, 2026-12-02, decision card: "Songs page, like the others"). It has no
     journey, wholeSong or sheet, so the Journey page's song links are unchanged. */
  const CORE_LIBRARY_OK = ['ca-58', 'ca-62'];
  let lib = 0;
  for (const a of activities) {
    if (!a || a.library === undefined) continue;
    if (a.library !== true && a.library !== false) { flag(`${a.id}: \`library\` takes only true or false (got ${JSON.stringify(a.library)})`); continue; }
    if (a.kind === 'check') { flag(`${a.id}: an exit check can't be a library song`); continue; }
    lib++;
    const track = String(a.track || (a.card && a.card.track) || '');
    const why = [];
    if (a.journey !== undefined) why.push(`journey "${a.journey}"`);
    if (a.card && a.card.wholeSong) why.push('card.wholeSong');
    if (a.card && a.card.sheet) why.push('card.sheet');
    const okCore = CORE_LIBRARY_OK.includes(a.id);
    const t = core.find(id => track === id || track.startsWith(id + '-'));
    if (t && !okCore) why.push(`track "${track}"`);
    /* A title can name a Core song's words as the BAND: ca-90 is "Just Like Heaven" by The Cure, not Olivia Rodrigo's
       "the cure" (2026-12-12). Its track is checked above all the same. */
    const BAND_NOT_SONG = { 'ca-90': 'the cure' };
    const w = coreWords.find(cw => fold(a.title).includes(cw) && BAND_NOT_SONG[a.id] !== cw);
    if (w && !okCore) why.push(`title names "${w}"`);
    if (why.length) flag(`${a.id}: a Core song's card is marked \`library\` (${why.join(', ')}) — Core songs keep their class activities and stay out of the library`);
  }
  if (!bad) ok(`${lib} movable song${lib === 1 ? '' : 's'}, none of them a Core song but ${CORE_LIBRARY_OK.join(', ')} (Jonathan's exception); the board skips the ones on the Songs page`);
}

/* 1bn. PLAY-ALONG FIRST: WHOLE-SONG CARDS ARE FINDABLE AND NO PAGE IS BLOCKED
   (2026-10-06). A link to a song opens its whole-song practice card when
   students can open one for that layer, else the Song Journey page
   (openSongLink() in app.js, decided at the click). That only works if every
   whole-song card says which song and layer it is (`journey` + `journeyLayer`)
   and no two cards claim the same pair. A whole-song card never renders the
   Journey button (it IS the play-along), so it must not name the page. And
   the part-1 retire switch (a per-song list and a "moved" card) shipped and
   was reversed the same day — it must not come back. */
function checkJourneyRetired() {
  head('1bn. Play-along first: whole-song cards are findable and no page is blocked');
  let activities = [];
  try {
    const src = readFileSync(join(ROOT, 'class-activities.js'), 'utf8');
    const sandbox = { console };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(src, sandbox, { filename: 'class-activities.js' });
    activities = sandbox.CLASS_ACTIVITIES || [];
  } catch { return; /* reported by 1d */ }
  let bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  const rd = f => siteText(f, ROOT);
  const appSrc = rd('app.js');
  const block = /const SONG_JOURNEYS = \[([\s\S]*?)\n\];/.exec(appSrc);
  const ids = block ? [...block[1].matchAll(/\bid:\s*'([^']+)'/g)].map(m => m[1]) : [];
  if (!ids.length) { flag('1bn cannot read the SONG_JOURNEYS ids from app.js'); return; }
  /* A lyric-sheet card (card.sheet — ca-54; ca-38 until 2026-12-13) is another view of a whole song,
     not its layer's play-along: it has no journey, so no link can pick it
     over the real one and the Journey page draws no second tab for it. */
  activities.filter(a => a && a.view === 'card' && a.card && a.card.sheet).forEach(a => {
    if (a.journey !== undefined || a.journeyLayer !== undefined) flag(`${a.id}: a lyric-sheet card (card.sheet) has no journey / journeyLayer — it would compete with the song's play-along card`);
  });
  /* A teacher-only card (teacherOnly — ca-40, 2026-10-22) is played from the
     console and, once moved to Class activities, is an ordinary card; it is never its
     layer's play-along, so like a lyric sheet it names no journey / layer.
     And it must stay off the board: caBoardOrder has to skip it, or an
     unseeded board would read it as assigned. */
  const teacherOnly = activities.filter(a => a && a.teacherOnly !== undefined);
  teacherOnly.forEach(a => {
    if (a.teacherOnly !== true) flag(`${a.id}: \`teacherOnly\` takes only true (got ${JSON.stringify(a.teacherOnly)})`);
    if (a.journey !== undefined || a.journeyLayer !== undefined) flag(`${a.id}: a teacher-only card has no journey / journeyLayer — it would compete with the song's play-along card`);
    if (a.library !== undefined) flag(`${a.id}: a teacher-only card has no \`library\` field — the console's Move to Class activities button is its only switch`);
  });
  if (teacherOnly.length && !/\.filter\(a => !caIsTeacherSong\(a, o\.classSongs\)\)/.test(appSrc)) flag('1bn: caBoardOrder no longer skips teacher-only cards (caIsTeacherSong) — students could see one');
  const cards = activities.filter(a => a && a.view === 'card' && a.card && a.card.wholeSong === true && !a.card.sheet && a.teacherOnly !== true);
  if (cards.length === 0) { flag('1bn found no whole-song card — it cannot see what it is supposed to guard'); return; }
  const NAMES_PAGE = /song journey|recorrido de la canci[oó]n/i;
  const walk = (v, path, a) => {
    if (typeof v === 'string') { if (NAMES_PAGE.test(v)) flag(`${a.id} · ${path}: a whole-song card names the Song Journey page — its button never renders ("${v.slice(0, 70)}")`); return; }
    if (Array.isArray(v)) { v.forEach((x, i) => walk(x, `${path}[${i}]`, a)); return; }
    if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], path ? `${path}.${k}` : k, a);
  };
  const pairs = new Map();
  for (const a of cards) {
    if (!ids.includes(a.journey)) flag(`${a.id}: a whole-song card needs a \`journey\` that is a SONG_JOURNEYS id (got "${a.journey}")`);
    if (typeof a.journeyLayer !== 'number') flag(`${a.id}: a whole-song card needs a numeric \`journeyLayer\``);
    const key = `${a.journey}|${a.journeyLayer}`;
    if (pairs.has(key)) flag(`${pairs.get(key)} and ${a.id} are both the Layer ${a.journeyLayer} whole-song card for "${a.journey}" — a link to that layer cannot pick one`);
    else pairs.set(key, a.id);
    walk(a, '', a);
  }
  // The retire switch must not come back.
  const BANNED = ['JOURNEY_RETIRED', 'journeyRetired', 'journeyIsRetired', 'showJourneyRetired', 'journey-retired-wait', 'journey.retired'];
  for (const f of ['class-activities.js', 'app.js', 'teacher.js', 'tabs/journey.js', 'tabs/journey-theme.css', 'i18n.js']) {
    const src = rd(f);
    for (const w of BANNED) if (src.includes(w)) flag(`${f} mentions "${w}" — the per-song retire switch was reversed on 2026-10-06; do not bring it back`);
  }
  // Wiring, on comment-stripped function bodies.
  const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1');
  const body = name => {
    const m = new RegExp(`function ${name}\\(`).exec(appSrc);
    if (!m) return null;
    let i = appSrc.indexOf('{', m.index), depth = 0, j = i;
    for (; j < appSrc.length; j++) { if (appSrc[j] === '{') depth++; else if (appSrc[j] === '}' && --depth === 0) break; }
    return strip(appSrc.slice(i, j + 1));
  };
  const open = body('openSongLink'), card = body('journeyLinkCardHtml'), url = body('caJourneyUrl');
  if (open === null) flag('app.js has no function openSongLink(');
  if (card === null || !/openSongLink\(/.test(card)) flag('journeyLinkCardHtml() does not call openSongLink(');
  if (url === null || !/wholeSong/.test(url)) flag('caJourneyUrl() does not read wholeSong');
  if (bad === 0) ok(`${cards.length} whole-song cards — each names its song and layer, no two share a pair, none names the page; no retire switch; openSongLink wired`);
}

/* 1bm. A CARD SECTION'S CAPTION COUNTS WITH ITS BADGE'S WORD (2026-10-06).
   A section with a `repLabel` shows a badge ("Lap 1 of 3"); its caption must
   count in the same word — "3 laps" under a Lap badge, "2 times" under a Time
   badge — never one word in the caption and another in the badge. Found twice
   (4 sections 2026-10-05, 8 on 2026-10-06), so it is a detector now. The badge
   words are a whitelist: a new pair has to be added here on purpose. */
const REP_BADGE_WORDS = {
  'Lap|Vuelta':    { en: 'laps?|times?', es: 'vueltas?|vez|veces', allowEn: 'laps?',  allowEs: 'vueltas?' },
  'Time|Vez':      { en: 'laps?|times?', es: 'vueltas?|vez|veces', allowEn: 'times?', allowEs: 'vez|veces' },
  'Verse|Estrofa': { en: 'laps?|times?', es: 'vueltas?|vez|veces', allowEn: null,     allowEs: null }
};
function checkCardCaptionWords() {
  head('1bm. A card section\'s caption counts with its badge\'s word');
  let activities = [];
  try {
    const src = readFileSync(join(ROOT, 'class-activities.js'), 'utf8');
    const sandbox = { console };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(src, sandbox, { filename: 'class-activities.js' });
    activities = sandbox.CLASS_ACTIVITIES || [];
  } catch { return; /* reported by 1d */ }
  let bad = 0, checked = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  for (const a of activities) {
    if (!a || a.view !== 'card' || !a.card || !Array.isArray(a.card.sections)) continue;
    a.card.sections.forEach((sec, si) => {
      if (!sec || !sec.repLabel) return;
      checked++;
      const where = `${a.id} · card.sections[${si}]`;
      const rule = REP_BADGE_WORDS[`${sec.repLabel}|${sec.repLabel_es}`];
      if (!rule) { flag(`${where}: badge pair "${sec.repLabel}" / "${sec.repLabel_es}" is not in REP_BADGE_WORDS — add it to the table on purpose`); return; }
      const scan = (text, bannedRe, allowRe, lang) => {
        for (const m of String(text || '').matchAll(new RegExp(`\\b(${bannedRe})\\b`, 'gi'))) {
          if (allowRe && new RegExp(`^(${allowRe})$`, 'i').test(m[1])) continue;
          flag(`${where}: ${lang} caption says "${m[1]}" but the badge reads "${lang === 'English' ? sec.repLabel : sec.repLabel_es} 1 of ${sec.reps}" — one counting word per section ("${String(text).trim()}")`);
        }
      };
      scan(sec.caption, rule.en, rule.allowEn, 'English');
      scan(sec.caption_es, rule.es, rule.allowEs, 'Spanish');
    });
  }
  if (checked === 0) { err('1bm checked no card section with a repLabel — it cannot see what it is supposed to guard'); TALLY.problems++; return; }
  if (bad === 0) ok(`${checked} card sections with a repeat badge — every caption counts in its badge's word, both languages`);
}

/* 1bg. REP-COUNT DOTS, EN/ES PARITY (2026-09-28 sweep). repCountFromGotIt()
   in app.js turns a "You've got it when: N ... in a row" sentence into N tap
   dots — but its regex named the phrase, not the grammar, and Spanish
   "compases SEGUIDOS" (masculine plural, the noun this site actually counts)
   wasn't one of the forms it matched, only "seguidas"/"seguido". English got
   dots, Spanish silently got none, on 14+ cards across Modules 3–6, 8 and 12
   before this was caught. Reuses the REAL regex and function straight out of
   the render context (rcCtx) rather than a second copy here, so a future
   change to the wording it accepts can't drift the two apart again — only
   the "cut the sentence out of the field" step is duplicated, which is
   simple enough that a regex-literal apostrophe can't desync it the way
   topLevelFunctionDecls's own comment warns about elsewhere in this file. */
/* Pinned (2026-09-28 double-check): a "You've got it when:" label reworded
   in ONE language used to drop the field out of the check silently — and a
   one-sided label is itself the bug (dots in one language, none in the
   other), so it fails outright now rather than being skipped. Bump when a
   card genuinely adds or removes a got-it sentence in both languages. */
const REP_COUNT_FIELDS = 340;   // 2026-12-12: +1, Module 1's new tail step "Practice: the Tuning Simulator" (got it: you reach Level 2). 2026-11-10: every In-Class Activity step is one line with no got-it label (-81). 2026-11-04: ca-47 merged into ca-46 as its chunks path (-3 ca-47, -3 old ca-46, +7: full 2, chunks 3, shared 2). 2026-11-04: ca-47 step 1 loses its got-it and tip (-1). 2026-11-03: ca-47 strum pattern in chunks, four Practice steps (+4). 2026-11-03: ca-46 strum pattern, three Practice steps (+3). 2026-10-21: m3w2 three-note power chords, two appended steps (+2). 2026-10-16: Module 5 clean-up, the Lauren Bateman watch step gets a countable got-it (+1). 2026-10-16: ca-34's three power-chord step texts (text_power, +3). 2026-10-14: ca-34 rebuilt — D chord and whole-song steps (+1), then requinto intro and outro steps (+2). 2026-10-13: ca-34 Las Mañanitas, four Practice steps (+4). 2026-10-12: m6-m8 Smoke on the Water watch step + A-shape watch card get a countable got-it (+2). 2026-10-12: 17 Challenge cards in Modules 9-11 get a countable got-it (+17, see 1ar2). 2026-10-07: part cards lose their help ladders too (-8). 2026-10-07: whole-song cards lose their help ladders (-13). 2026-10-06: m12w3 melody-on-top gets a countable got-it (+1). 2026-10-05: ca-27 Luna (+1) and ca-28 Sweet Child (+2) whole songs; ca-29..ca-33 power-chord whole songs (+6). 2026-10-01: ca-13/ca-19/ca-20 as practice cards (-7), ca-25 Seven Nation Army whole song (+2), ca-21 Lines 2 and 4 restored (+2), ca-26 Watchtower whole song (+1)
/* One-line In-Class Activity steps (Jonathan, 2026-11-10: "students don't read
   them anyway"): no got-it label, so caStepHtml() passes wholeLine and the dots
   read the count from the whole line. Pinned like REP_COUNT_FIELDS: a step text
   added or removed (or gaining a label again) moves it. */
const REP_COUNT_LINES = 181;   // 2026-12-22: +3, ca-101 (Tuning, Part 2) one line a step, ca-92's quiz step has none. 2026-12-12: +4, ca-92 (Tuning Simulator), one line a step. 2026-12-12: +4, ca-91 (Open Chords — The Easy F), one line a step. 2026-12-07: +13, ca-85 to ca-87 (Finger Gyms 7 to 9), one line a step. 2026-12-03: +70, the Unit 4 (Open Chords) step ladders, one line a step: ca-63, ca-64, ca-66, ca-72 (+15), ca-65, ca-70, ca-71 (+12), ca-67, ca-68, ca-69 (+11), ca-73, ca-74, ca-75 (+12), ca-80..ca-84 (+20). 2026-11-17: -1, ca-53's A5 step removed. 2026-11-16: +3, ca-53's three steps (8, 8 and 4 times). 2026-11-14: +1, ca-52's one step (no count in its line: the check's two full rounds tick it, not tap dots)
// Tap-dot groups drawn by buildSet() over every module set, EN + ES (2026-11-10). Moves only with a module got-it sentence.
const MODULE_DOT_GROUPS = 152;
function checkRepCountParity(sets, ctx) {
  head('1bg. Rep-count dots agree between English and Spanish');
  if (!ctx) { err('1bg cannot run — render context unavailable'); TALLY.problems++; return; }
  const gotItRe = vm.runInContext('typeof GOT_IT_RE !== "undefined" ? GOT_IT_RE : null', ctx);
  const repCountFromGotIt = vm.runInContext('typeof repCountFromGotIt === "function" ? repCountFromGotIt : null', ctx);
  // A rename in app.js must fail here, not turn the check off (0b's rule).
  if (!gotItRe || !repCountFromGotIt) { err('1bg cannot run — GOT_IT_RE / repCountFromGotIt not found in app.js (renamed? update this check with it)'); TALLY.problems++; return; }
  const extractBody = html => {
    if (typeof html !== 'string') return null;
    const m = gotItRe.exec(html);
    if (!m) return null;
    const rest = html.slice(m.index + m[0].length);
    const tagAt = rest.search(/<(?:span|a|div|img)\b/i);
    let cut = tagAt >= 0 ? tagAt : rest.length;
    const sentence = /\.(?=\s|$)/.exec(rest.slice(0, cut));
    if (sentence) cut = sentence.index + 1;
    return rest.slice(0, cut);
  };
  let bad = 0, checked = 0;
  const flag = (where, enN, esN) => {
    err(`${where}: "You've got it when" gives ${enN} tap dot${enN === 1 ? '' : 's'} in English but ${esN} in Spanish — one language names a rep count the other doesn't`);
    TALLY.problems++; bad++;
  };
  const seen = new Set();
  const visit = (obj, where) => {
    if (!obj || typeof obj !== 'object' || seen.has(obj)) return;
    if (typeof obj === 'object') seen.add(obj);
    if (Array.isArray(obj)) { obj.forEach((v, i) => visit(v, `${where}[${i}]`)); return; }
    for (const k of Object.keys(obj)) {
      if (k.endsWith('_es')) continue;
      const v = obj[k];
      if (typeof v === 'string' && typeof obj[k + '_es'] === 'string') {
        const enBody = extractBody(v), esBody = extractBody(obj[k + '_es']);
        if (enBody !== null && esBody !== null) {
          checked++;
          const enN = repCountFromGotIt(enBody), esN = repCountFromGotIt(esBody);
          if (enN !== esN) flag(`${where}.${k}`, enN, esN);
        } else if (enBody !== null || esBody !== null) {
          err(`${where}.${k}: "You've got it when:" / "Lo tienes cuando:" appears in ${enBody !== null ? 'English' : 'Spanish'} only — the other language renders no got-it sentence and no dots`);
          TALLY.problems++; bad++;
        }
      } else if (v && typeof v === 'object') {
        visit(v, `${where}.${k}`);
      }
    }
  };
  for (const w of (sets || [])) visit(w, w.id);
  const activities = vm.runInContext('typeof CLASS_ACTIVITIES !== "undefined" ? CLASS_ACTIVITIES : []', ctx) || [];
  for (const a of activities) visit(a, a.id);
  /* The one-line activity steps (2026-11-10). A step text with no got-it label
     in either language makes its dots from the WHOLE line (caStepHtml passes
     wholeLine to wrapGotItWhen), so the whole English line and the whole
     Spanish line must name the same count. Then the opt-in itself, run for
     real: wrapGotItWhen reads a one-line count only when asked; caStepHtml
     asks (every step's rendered dots = its line's count, both languages); the
     module call (buildLesson) does not, or a module step with a stray "three
     times" outside its got-it sentence would grow dots. */
  let lines = 0;
  const wrap = vm.runInContext('typeof wrapGotItWhen === "function" ? wrapGotItWhen : null', ctx);
  const stepHtml = vm.runInContext('typeof caStepHtml === "function" ? caStepHtml : null', ctx);
  if (!wrap || !stepHtml) { err('1bg cannot run — wrapGotItWhen / caStepHtml not found in app.js (renamed? update this check with it)'); TALLY.problems++; return; }
  const dotsIn = h => (String(h).match(/class="rep-dot(?: on)?"/g) || []).length;
  for (const a of activities) {
    if (!a || a.kind === 'check') continue;
    (a.steps || []).forEach((st, si) => {
      for (const f of ['text', 'text_power']) {
        const en = st[f], es = st[f + '_es'];
        if (typeof en !== 'string' && typeof es !== 'string') continue;
        if (gotItRe.test(en || '') || gotItRe.test(es || '')) continue;   // the label rule above has it
        lines++;
        const enN = repCountFromGotIt(en || ''), esN = repCountFromGotIt(es || '');
        if (enN !== esN) {
          err(`${a.id}.steps[${si}].${f}: the one line gives ${enN} tap dot${enN === 1 ? '' : 's'} in English but ${esN} in Spanish — one language names a rep count the other doesn't`);
          TALLY.problems++; bad++;
        }
      }
    });
  }
  if (lines !== REP_COUNT_LINES) {
    err(`1bg: ${lines} one-line activity step texts checked, but REP_COUNT_LINES pins ${REP_COUNT_LINES} — a step text was added, removed or given a got-it label again; bump the pin on purpose`);
    TALLY.problems++; bad++;
  }
  const probe = 'Play the riff three times in a row.';
  const rep = { key: '1bg', closestSel: '.x', btnSel: '.y', id: '1bg' };
  const optIn = dotsIn(wrap(probe, { ...rep, wholeLine: true })), noOpt = dotsIn(wrap(probe, rep));
  if (optIn !== 3 || noOpt !== 0) { err(`1bg: wrapGotItWhen on a one-line "three times in a row" gives ${optIn} dots with wholeLine (want 3) and ${noOpt} without (want 0)`); TALLY.problems++; bad++; }
  let rendered = 0;
  const saveLang = vm.runInContext('getLang()', ctx);
  try {
    for (const lang of ['en', 'es']) {
      vm.runInContext(`setLang(${JSON.stringify(lang)})`, ctx);
      for (const a of activities) {
        if (!a || a.kind === 'check' || !(a.steps || []).length) continue;
        a.steps.forEach((st, si) => {
          const text = lang === 'es' && st.text_es ? st.text_es : st.text;
          if (typeof text !== 'string' || gotItRe.test(text)) return;
          const want = repCountFromGotIt(text);
          let got, h;
          try { h = String(stepHtml(a, st, si, true, false, { pos: si, total: a.steps.length })); got = dotsIn(h); }
          catch (e) { err(`1bg: caStepHtml threw on ${a.id} step ${si + 1} (${lang}): ${e.message}`); TALLY.problems++; bad++; return; }
          // Under a one-line step the dots start flush with it (.rep-dots-line), live or done.
          const groups = h.match(/<div class="rep-dots[^"]*"/g) || [];
          if (groups.some(g => !/rep-dots-line/.test(g))) { err(`1bg: ${a.id} step ${si + 1} (${lang}) draws its dots without .rep-dots-line`); TALLY.problems++; bad++; }
          rendered++;
          if (got !== want) { err(`1bg: ${a.id} step ${si + 1} (${lang}) renders ${got} tap dots, its one line names ${want} — caStepHtml must pass wholeLine to wrapGotItWhen`); TALLY.problems++; bad++; }
        });
      }
    }
  } finally { vm.runInContext(`setLang(${JSON.stringify(saveLang)})`, ctx); }
  const app = siteSource('app.js', ROOT), teacher = siteSource('teacher.js', ROOT);
  const css = cssRuleMap(readFileSync(join(ROOT, 'styles.css'), 'utf8'));
  const cssDecl = (sel, prop) => { const m = css.get(sel); return m && m.get('') ? m.get('').get(prop) : undefined; };
  if (cssDecl('.rep-dots.rep-dots-line', 'padding-left') !== '0' || cssDecl('.rep-dots-done.rep-dots-line', 'margin-left') !== '0') { err('1bg: styles.css lost .rep-dots.rep-dots-line { padding-left:0 } or .rep-dots-done.rep-dots-line { margin-left:0 } — one-line dots would sit off the line'); TALLY.problems++; bad++; }
  const lessonCall = /const text2 = wrapGotItWhen\(text, \{([\s\S]*?)\}\);/.exec(app);
  if (!lessonCall) { err('1bg: the module step call (const text2 = wrapGotItWhen(text, {…})) was not found in app.js — update this check with it'); TALLY.problems++; bad++; }
  else if (/wholeLine/.test(lessonCall[1])) { err('1bg: the module step call passes wholeLine — only In-Class Activity steps (caStepHtml) read a count from the whole text'); TALLY.problems++; bad++; }
  // Any value, any spelling of the key: caStepHtml is the one opt-in; the console preview (teacher.js) shows no dots.
  const optIns = (app.match(/\bwholeLine\s*:/g) || []).length, teacherOptIns = (teacher.match(/\bwholeLine\b/g) || []).length;
  if (optIns !== 1 || teacherOptIns) { err(`1bg: app.js sets wholeLine ${optIns} times (want exactly 1, caStepHtml) and teacher.js ${teacherOptIns} (want 0)`); TALLY.problems++; bad++; }
  /* Every module set, rendered by the real buildSet() in English and Spanish:
     the number of tap-dot groups is pinned, so a module step that starts
     reading a whole line (any route into wrapGotItWhen) shows up here. */
  const buildSet = vm.runInContext('typeof buildSet === "function" ? buildSet : null', ctx);
  let moduleDots = 0, setsRendered = 0;
  if (!buildSet) { err('1bg: buildSet() not found — cannot count the module dot groups'); TALLY.problems++; bad++; }
  else {
    try {
      for (const lang of ['en', 'es']) {
        vm.runInContext(`setLang(${JSON.stringify(lang)})`, ctx);
        for (const w of (sets || [])) {
          const h = String(buildSet(w));
          moduleDots += (h.match(/<div class="rep-dots[" ]/g) || []).length; setsRendered++;
          if (/rep-dots-line/.test(h)) { err(`1bg: ${w.id} (${lang}): a module step's dots carry .rep-dots-line — only one-line activity steps do`); TALLY.problems++; bad++; }
        }
      }
    } catch (e) { err('1bg: buildSet threw while counting module dot groups: ' + e.message); TALLY.problems++; bad++; }
    finally { vm.runInContext(`setLang(${JSON.stringify(saveLang)})`, ctx); }
    if (moduleDots !== MODULE_DOT_GROUPS) { err(`1bg: the ${setsRendered} module set renders (EN + ES) draw ${moduleDots} tap-dot groups, pinned ${MODULE_DOT_GROUPS} — a module step gained or lost dots (a whole-line count leaking into modules, or a got-it sentence changed); update the pin only on purpose`); TALLY.problems++; bad++; }
  }
  if (checked !== REP_COUNT_FIELDS) {
    err(`1bg: ${checked} got-it fields checked, but REP_COUNT_FIELDS pins ${REP_COUNT_FIELDS} — a got-it sentence was added, removed or reworded past GOT_IT_RE; bump the pin on purpose`);
    TALLY.problems++; bad++;
  }
  if (bad === 0) ok(`${checked} "You've got it when" field${checked === 1 ? '' : 's'} and ${lines} one-line activity step texts checked (both pinned) — English and Spanish always agree on the rep-count dots; ${rendered} activity steps rendered (EN + ES) draw the dots their line names; ${setsRendered} module set renders draw the pinned ${moduleDots} dot groups`);
}

/* 1bh. JOURNEY "SLOW (N BPM)" LABELS ↔ data-bpm-slow (2026-09-28 sweep). A
   Journey page's own #playalong-frame carries the ground truth for what its
   🐢 Slow button actually plays (data-bpm-slow); prose elsewhere on the same
   page names that same number by hand, and a track-tempo swap has twice now
   updated the frame and the page's own top note but missed a second mention
   lower down (Watchtower's Hendrix swap, "the cure"'s felt-beat click) —
   both shipped live with the wrong number until this sweep caught them. */
/* Pinned (2026-09-28 double-check): a frame that loses data-bpm-slow used
   to drop its whole page out of this check silently. Bump when a page
   gains or loses a Slow tier on purpose. */
const JOURNEY_SLOW_PAGES = 4;
function checkJourneySlowBpmLabels() {
  head('1bh. Journey "Slow (N BPM)" labels match data-bpm-slow');
  let bad = 0, pages = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  for (const f of TAB_PAGES) {
    if (!f.endsWith('.html')) continue;
    let src;
    try { src = readFileSync(join(ROOT, f), 'utf8'); } catch { continue; }
    const m = /data-bpm-slow="(\d+)"/.exec(src);
    if (!m) continue;
    const want = m[1];
    pages++;
    // Two spellings the pages use: "Slow (60 BPM)" in any case, with a
    // plain or non-breaking space, and "Press 🐢 Slow for 100 BPM" /
    // "Lento para 100 BPM" — the latter only with the button's own capital,
    // so "play it slow at 60 BPM" prose about practice speed isn't read as
    // the tier.
    const SP = '(?:\\s|&nbsp;)';
    const res = [
      new RegExp(`(?:Slow|Lento)${SP}*\\(${SP}*(\\d+)${SP}*BPM${SP}*\\)`, 'gi'),
      new RegExp(`(?:Slow|Lento)${SP}+(?:for|para|at|a)${SP}+(\\d+)${SP}*BPM`, 'g'),
    ];
    for (const re of res) {
      let mm;
      while ((mm = re.exec(src))) {
        if (mm[1] !== want) flag(`${f}: says "${mm[0]}" but this page's Slow tier is ${want} BPM per its own data-bpm-slow`);
      }
    }
  }
  if (pages !== JOURNEY_SLOW_PAGES) {
    err(`1bh: ${pages} Journey page${pages === 1 ? '' : 's'} carry data-bpm-slow, but JOURNEY_SLOW_PAGES pins ${JOURNEY_SLOW_PAGES} — a page gained or lost its Slow tier; bump the pin on purpose`);
    TALLY.problems++; bad++;
  }
  if (bad === 0) ok(`${pages} Journey page${pages === 1 ? '' : 's'} with a Slow tier (pinned) — every "Slow (N BPM)" mention matches data-bpm-slow`);
}

export { checkPowerChordPopups, checkPendingFileSwitch, checkSongAdded, checkSongLibrary, checkJourneyRetired,
  checkCardCaptionWords, checkRepCountParity, checkJourneySlowBpmLabels };
