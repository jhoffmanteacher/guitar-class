/* tools/checks/save.mjs — the save path: a failed load, a Journey ready save and a read-only preview cannot wipe or
   write saved work.
   Sections: 1bo, 1bw, 1bl.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged): tools/checks.mjs imports these and runs them in its main(), in its fixed order. Shared helpers and the
   run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync } from 'node:fs';
import { siteSource } from '../site-src.mjs';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT, ok, err, head, TALLY, stripJsComments, jsFunctionBody } from './lib.mjs';

/* 1bo. A FAILED PROGRESS LOAD CANNOT WIPE A MAP (2026-10-10). When
   loadProgress() fails, its catch leaves skills / responses / completed /
   classActivities / caSteps EMPTY, and the next save used to send them whole.
   Firestore's {merge:true} merges a map key by key — except an EMPTY map,
   whose bare field lands in the update mask and REPLACES the stored map with
   {}: every "I've got it", every rating, every answer, gone, from one save
   after a blocked load. flushSave() now drops an empty whole-map category
   from the payload while progressLoadFailed is set (LOAD_FAILED_EMPTY_MAPS in
   app.js). This pins it:
     - LOAD_FAILED_EMPTY_MAPS is exactly the five maps the catch empties;
     - every `payload.X =` in flushSave() is one of them, a scalar, or a
       category LOAD_DEPENDENT_SAVE_KEYS holds back whole — so a NEW map
       field cannot arrive without someone deciding which it is;
     - the payload literal carries only name/email;
     - the drop runs after the last FieldValue.delete() stamp (a map holding
       only sentinels must still go) and before the .set(payload). */
const LOAD_FAILED_MAPS_EXPECTED = ['skills', 'responses', 'completed', 'classActivities', 'caSteps'];
const PAYLOAD_SCALARS = ['lastModule', 'lastSet', 'period'];
/* Fields flushSave() sends as a constant map that is never empty: migrations = { swap45: true } (2026-11-26, sweep
   JOURNEY-3: a record a page re-creates after a Delete is born marked). It can replace nothing. */
const PAYLOAD_CONSTANT_MAPS = ['migrations'];
function checkLoadFailedMaps() {
  head('1bo. A failed progress load cannot wipe a saved map');
  let bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  let src;
  try { src = stripJsComments(siteSource('app.js', ROOT)); }
  catch { flag('app.js unreadable — 1bo cannot check this'); return; }
  const listOf = name => {
    const m = new RegExp(`const ${name}\\s*=\\s*(?:new Set\\()?\\[([^\\]]*)\\]`).exec(src);
    return m ? [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]) : null;
  };
  const maps = listOf('LOAD_FAILED_EMPTY_MAPS');
  const held = listOf('LOAD_DEPENDENT_SAVE_KEYS');
  if (!maps) { flag('app.js: no LOAD_FAILED_EMPTY_MAPS list — a save after a failed load can replace a whole map with {}'); return; }
  if (!held) { flag('app.js: no LOAD_DEPENDENT_SAVE_KEYS list — 1bo cannot classify the held-back categories'); return; }
  if (maps.length !== LOAD_FAILED_MAPS_EXPECTED.length || LOAD_FAILED_MAPS_EXPECTED.some(f => !maps.includes(f)))
    flag(`app.js: LOAD_FAILED_EMPTY_MAPS is [${maps.join(', ')}] — expected exactly [${LOAD_FAILED_MAPS_EXPECTED.join(', ')}], the maps loadProgress()'s catch empties`);
  const body = jsFunctionBody(src, 'flushSave');
  if (body === null) { flag('app.js: no flushSave() found — 1bo cannot see the payload'); return; }
  const lit = /const payload\s*=\s*\{([^}]*)\}/.exec(body);
  if (!lit) flag('app.js: flushSave() no longer builds `const payload = { … }` — 1bo cannot see it');
  else {
    const litKeys = [...lit[1].matchAll(/(\w+)\s*:/g)].map(m => m[1]);
    const extra = litKeys.filter(k => k !== 'name' && k !== 'email');
    if (extra.length) flag(`app.js: flushSave()'s payload literal carries ${extra.join(', ')} — only name/email belong there; assign a category below so 1bo can classify it`);
  }
  const fields = [...body.matchAll(/\bpayload\.(\w+)\s*=(?!=)/g)].map(m => m[1]);
  if (fields.length === 0) { flag('1bo found no `payload.X =` in flushSave() — it cannot see what it is supposed to guard'); return; }
  for (const f of new Set(fields)) {
    if (maps.includes(f) || PAYLOAD_SCALARS.includes(f) || PAYLOAD_CONSTANT_MAPS.includes(f) || held.includes(f)) continue;
    flag(`app.js: flushSave() sends payload.${f}, which is neither on LOAD_FAILED_EMPTY_MAPS, a held-back LOAD_DEPENDENT_SAVE_KEYS category, nor a known scalar — after a failed load an empty map there would replace the student's whole record`);
  }
  for (const f of maps) if (!fields.includes(f)) flag(`app.js: LOAD_FAILED_EMPTY_MAPS names ${f}, but flushSave() never sends payload.${f} — stale entry`);
  const drop = body.search(/if\s*\(\s*progressLoadFailed\s*\)\s*\{\s*LOAD_FAILED_EMPTY_MAPS\.forEach\([\s\S]*?Object\.keys\(\s*payload\[\s*(\w+)\s*\]\s*\)\.length\)\s*delete\s+payload\[\s*\1\s*\]/);
  const lastStamp = body.lastIndexOf('FieldValue.delete()');
  const set = body.search(/\.set\(\s*payload\b/);
  if (drop < 0) flag('app.js: flushSave() no longer drops an empty LOAD_FAILED_EMPTY_MAPS field when progressLoadFailed — one save after a failed load replaces the map with {}');
  else if (set < 0) flag('app.js: flushSave() has no .set(payload …) — 1bo cannot place the drop');
  else if (drop > set) flag('app.js: flushSave() drops the empty maps AFTER .set(payload) — too late, the empty map was already sent');
  else if (lastStamp > drop) flag('app.js: flushSave() drops the empty maps before the FieldValue.delete() sentinels are stamped — a map holding only deletes would be dropped, and an emptied delete set could slip an empty map through');
  if (bad === 0) ok(`${maps.length} whole maps dropped while empty after a failed load; ${new Set(fields).size} payload fields, every one classified`);
}

/* 1bw. A JOURNEY "I'M READY" SAVE CANNOT WIPE THE SAVED ✓s (2026-10-26).
   tabs/journey.js saves songReady.<song> as {layer: true/false} with
   {merge:true}, which overwrites every layer the save names. Until this date
   a save could go out before the read of the student's doc had painted the
   saved ✓s — the boot flush ran BEFORE the read, the 800 ms debounce beat a
   slow read, and after a failed read every click wrote — so one tick wrote
   `false` over every layer saved on another day. The page now holds saves
   until the read settles (readState), sends only the layers clicked this
   load after a failed read or from a closing tab, and every layer once the
   read is in (resumeSongPick() in app.js counts the keys as the layer
   total). Same class as 1bo, the main app's copy.
   This EXECUTES the real journey.js in a vm against a fake page (five layer
   rows), a fake clock and a fake Firestore that merges the way the real one
   does (an empty map replaces), and plays each scenario through to what
   ends up stored. The scenario count is pinned. */
const JOURNEY_SAVE_SCENARIOS = 22;
async function checkJourneyReadySave() {
  head('1bw. A Journey "I\'m ready" save cannot wipe the saved ✓s');
  let src;
  try { src = readFileSync(join(ROOT, 'tabs/journey.js'), 'utf8'); }
  catch { err('tabs/journey.js unreadable — 1bw cannot check this'); TALLY.problems++; return; }
  const SONG = 'the-cure';
  const drain = async () => { for (let i = 0; i < 30; i++) await new Promise(r => setImmediate(r)); };
  const parseSel = sel => /^(\w+)?((?:\.[\w-]+)*)(?::not\(\.([\w-]+)\))?(?:\[([\w-]+)(?:="([^"]*)")?\])?$/.exec(sel);
  const mergeInto = (target, data) => {
    for (const [k, v] of Object.entries(data)) {
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        if (!Object.keys(v).length) { target[k] = {}; continue; }   // Firestore: an empty map in a merge replaces
        if (!target[k] || typeof target[k] !== 'object') target[k] = {};
        mergeInto(target[k], v);
      } else target[k] = v;
    }
  };
  const copy = x => JSON.parse(JSON.stringify(x === undefined ? null : x));
  async function makePage(opts) {
    const all = [];
    class El {
      constructor(tag, cls = [], attrs = {}) {
        this.tagName = tag.toUpperCase(); this.children = []; this.parentNode = null;
        this._cls = new Set(cls); this.dataset = {}; this.attrs = {}; this.style = {};
        this.checked = false; this.hidden = false; this.textContent = ''; this._html = '';
        for (const [k, v] of Object.entries(attrs)) this.setAttribute(k, v);
        const cl = this._cls;
        this.classList = { add: c => cl.add(c), remove: c => cl.delete(c), contains: c => cl.has(c),
          toggle: (c, on) => { const v = on === undefined ? !cl.has(c) : !!on; if (v) cl.add(c); else cl.delete(c); return v; } };
        all.push(this);
      }
      get id() { return this.attrs.id || ''; }
      setAttribute(k, v) { this.attrs[k] = String(v); if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = String(v); }
      getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
      removeAttribute(k) { delete this.attrs[k]; }
      appendChild(c) { c.parentNode = this; this.children.push(c); return c; }
      insertBefore(c, ref) { c.parentNode = this; const i = ref ? this.children.indexOf(ref) : -1; if (i < 0) this.children.push(c); else this.children.splice(i, 0, c); return c; }
      removeChild(c) { this.children = this.children.filter(x => x !== c); }
      get innerHTML() { return this._html; }
      set innerHTML(v) { this._html = v; }
      get firstChild() { return this.children[0] || null; }
      addEventListener() {}
      removeEventListener() {}
      scrollIntoView() {}
      getBoundingClientRect() { return { width: 0, left: 0 }; }
      matches(sel) {
        const m = parseSel(sel); if (!m) return false;
        const [, tag, clsPart, notCls, attr, val] = m;
        if (tag && this.tagName !== tag.toUpperCase()) return false;
        for (const c of (clsPart || '').split('.').filter(Boolean)) if (!this._cls.has(c)) return false;
        if (notCls && this._cls.has(notCls)) return false;
        if (attr) { const v = this.getAttribute(attr); if (v === null || (val !== undefined && v !== val)) return false; }
        return true;
      }
      closest(sel) { let e = this; while (e && e.matches) { if (e.matches(sel)) return e; e = e.parentNode; } return null; }
      querySelectorAll(sel) { const out = []; const walk = e => { for (const c of e.children) { if (c.matches(sel)) out.push(c); walk(c); } }; walk(this); return out; }
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    }
    const body = new El('body');
    body.appendChild(new El('span', ['prog-pill']));
    const boxes = {};
    for (let n = 1; n <= 5; n++) {
      const sec = body.appendChild(new El('section', n === 1 ? ['layer'] : ['layer', 'closed'], { id: 'layer-' + n }));
      sec.appendChild(new El('button', ['layer-head']));
      sec.appendChild(new El('span', ['layer-rate-chip']));
      const lb = sec.appendChild(new El('div', [], { id: 'layer-' + n + '-body' }));
      boxes[n] = lb.appendChild(new El('div', ['ready-row'], { 'data-layer': String(n) })).appendChild(new El('input', ['ready-box']));
    }
    const attached = e => { while (e) { if (e === body) return true; e = e.parentNode; } return false; };
    const document = { body, readyState: 'complete', documentElement: { clientWidth: 1366 }, head: new El('head'),
      createElement: t => new El(t), getElementById: id => all.find(e => e.id === id && attached(e)) || null,
      querySelectorAll: s => body.querySelectorAll(s), querySelector: s => body.querySelector(s), addEventListener() {} };
    let now = 0, nextId = 1; const timers = [], listeners = {}, writes = [];
    const setT = (fn, ms) => { const id = nextId++; timers.push({ id, at: now + (ms || 0), fn }); return id; };
    const clearT = id => { const i = timers.findIndex(t => t.id === id); if (i >= 0) timers.splice(i, 1); };
    const docs = { s1: copy(opts.stored), s2: copy(opts.stored2) };
    let authCb = null;
    const auth = { currentUser: null, onAuthStateChanged(cb) { authCb = cb; } };
    const snapOf = uid => ({ exists: !!docs[uid], data: () => copy(docs[uid]) });
    const doSet = (uid, data) => { writes.push({ uid, data: copy(data) }); if (!docs[uid]) docs[uid] = {}; mergeInto(docs[uid], data); };
    /* A write commits after opts.writeDelay ms, and only while its own
       student is still signed in (the security rules refuse it otherwise). */
    const commit = (uid, data) => new Promise((res, rej) => {
      const go = () => { if (!auth.currentUser || auth.currentUser.uid !== uid) return rej(new Error('permission-denied')); doSet(uid, data); res(); };
      if (opts.writeDelay) setT(go, opts.writeDelay); else go();
    });
    const refOf = uid => ({ uid,
      /* opts.readSeq: one delay per read, in order. opts.snapAtSend: the read
         returns the doc as it was when SENT (a real read can be stale). */
      get: () => new Promise((res, rej) => {
        const d = (opts.readSeq && opts.readSeq.length) ? opts.readSeq.shift() : (opts.readDelays && opts.readDelays[uid]) ?? opts.readDelay ?? 0;
        const early = opts.snapAtSend ? { exists: !!docs[uid], data: (k => () => copy(k))(copy(docs[uid])) } : null;
        setT(() => (opts.readFails || (opts.readFailsFor && opts.readFailsFor[uid])) ? rej(new Error('offline')) : res(early || snapOf(uid)), d); }),
      set: data => commit(uid, copy(data)) });
    const db = { collection: () => ({ doc: uid => refOf(uid) }),
      runTransaction: fn => Promise.resolve().then(() => { let w = null; return Promise.resolve(fn({ get: r => Promise.resolve(snapOf(r.uid)), set: (r, data) => { w = [r.uid, copy(data)]; } }))
        .then(v => w ? commit(w[0], w[1]).then(() => v) : v); }) };
    const win = { document, console, setTimeout: setT, clearTimeout: clearT, requestAnimationFrame: () => 0, cancelAnimationFrame() {},
      location: { hash: '' }, history: { scrollRestoration: 'auto', replaceState() {}, length: 1 },
      scrollTo() {}, matchMedia: () => ({ matches: false }), getComputedStyle: () => ({ paddingLeft: '0', paddingRight: '0' }),
      addEventListener: (ev, fn) => { (listeners[ev] = listeners[ev] || []).push(fn); },
      t: k => k, getLang: () => 'en', setLang() {}, applyI18n() {},
      firebase: { initializeApp() {}, auth: () => auth, firestore: () => db }, firebaseConfig: {}, TEACHER_EMAIL: 'teacher@example.com', SONG_ID: SONG };
    win.window = win;
    /* opts.sdkDelay: the Firestore SDK is a <script> that lands that many ms after it is asked for. */
    if (opts.sdkDelay) {
      const fs = win.firebase.firestore; delete win.firebase.firestore;
      document.head.appendChild = sc => { sc.remove = () => {}; setT(() => { win.firebase.firestore = fs; sc.onload(); }, opts.sdkDelay); return sc; };
    }
    vm.createContext(win);
    vm.runInContext(src, win, { filename: 'tabs/journey.js' });
    if (typeof win.readyChanged !== 'function') throw new Error('journey.js has no readyChanged() — 1bw cannot tick a layer');
    const fire = ev => (listeners[ev] || []).forEach(fn => fn({}));
    const advance = async ms => {
      const target = now + ms;
      for (;;) {
        await drain();
        timers.sort((a, b) => a.at - b.at || a.id - b.id);
        const t = timers[0];
        if (!t || t.at > target) break;
        timers.shift(); now = t.at; t.fn();
      }
      now = target; await drain();
    };
    return { writes, docs, advance,
      load: () => fire('load'), pagehide: () => fire('pagehide'),
      signIn: async uid => { auth.currentUser = { uid, email: uid + '@example.com' }; authCb(auth.currentUser); await drain(); },
      signOut: async () => { auth.currentUser = null; authCb(null); await drain(); },
      click: async (n, on = true) => { boxes[n].checked = on; win.readyChanged(boxes[n]); await drain(); },
      mutate: (uid, fn) => fn(docs[uid]),   // another tab's write, straight into the store
      saved: (uid = 's1') => (docs[uid] && docs[uid].songReady && docs[uid].songReady[SONG]) || {} };
  }
  const marked = layers => ({ migrations: { swap45: true }, songReady: { [SONG]: layers } });
  const fmt = m => JSON.stringify(Object.keys(m || {}).sort().reduce((o, k) => (o[k] = m[k], o), {}));
  const want = (p, w, uid) => [fmt(p.saved(uid)) === fmt(w), fmt(p.saved(uid))];
  const T123 = { 1: true, 2: true, 3: true, 4: false, 5: false };
  const scenarios = [
    ['boot race: a tick before sign-in, then a 3 s read', async () => {
      const p = await makePage({ stored: marked(T123), readDelay: 3000 });
      await p.click(4); p.load(); await p.signIn('s1'); await p.advance(6000);
      return want(p, { ...T123, 4: true }); }],
    ['slow read: a tick after sign-in, before the 3 s read lands', async () => {
      const p = await makePage({ stored: marked(T123), readDelay: 3000 });
      p.load(); await p.signIn('s1'); await p.advance(10); await p.click(4); await p.advance(6000);
      return want(p, { ...T123, 4: true }); }],
    ['failed read, marked doc: one tick', async () => {
      const p = await makePage({ stored: marked(T123), readFails: true });
      p.load(); await p.signIn('s1'); await p.advance(10); await p.click(4); await p.advance(3000);
      return want(p, { ...T123, 4: true }); }],
    ['failed read, unmarked (old-numbering) doc through the swap45 transaction: one tick', async () => {
      const p = await makePage({ stored: { songReady: { [SONG]: { 1: true, 2: true, 3: true, 4: false, 5: true } } }, readFails: true });
      p.load(); await p.signIn('s1'); await p.advance(10); await p.click(5); await p.advance(3000);
      return want(p, { 1: true, 2: true, 3: true, 4: true, 5: true }); }],
    ['tab closed while the read is out: the tick is kept, nothing erased', async () => {
      const p = await makePage({ stored: marked(T123), readDelay: 5000 });
      p.load(); await p.signIn('s1'); await p.advance(10); await p.click(4); p.pagehide(); await p.advance(100);
      return want(p, { ...T123, 4: true }); }],
    ['failed read: tick then untick writes only that layer', async () => {
      const p = await makePage({ stored: marked({ ...T123, 4: true }), readFails: true });
      p.load(); await p.signIn('s1'); await p.advance(10); await p.click(4, true); await p.click(4, false); await p.advance(3000);
      return want(p, T123); }],
    ['read landed: a tick writes all 5 layer keys (resumeSongPick counts them)', async () => {
      const p = await makePage({ stored: { migrations: { swap45: true } }, readDelay: 50 });
      p.load(); await p.signIn('s1'); await p.advance(200); await p.click(1); await p.advance(2000);
      return want(p, { 1: true, 2: false, 3: false, 4: false, 5: false }); }],
    ['boot tick on a new song: written once the read lands, all 5 keys', async () => {
      const p = await makePage({ stored: { migrations: { swap45: true } }, readDelay: 3000 });
      await p.click(2); p.load(); await p.signIn('s1'); await p.advance(6000);
      return want(p, { 1: false, 2: true, 3: false, 4: false, 5: false }); }],
    ['shared Chromebook: the next student\'s doc is untouched', async () => {
      const s2 = { 1: false, 2: true, 3: false, 4: false, 5: false };
      const p = await makePage({ stored: marked({ 1: true }), stored2: marked(s2), readDelay: 50, readDelays: { s2: 3000 } });
      p.load(); await p.signIn('s1'); await p.advance(200); await p.click(3); await p.advance(2000);
      await p.signOut(); await p.signIn('s2'); await p.advance(6000);
      const [ok2, got] = want(p, s2, 's2');
      return [ok2 && p.saved('s1')[3] === true, got]; }],
    ['ticks made signed out never reach the next sign-in', async () => {
      const s2 = { 1: true, 2: true, 3: false, 4: false, 5: false };
      const p = await makePage({ stored2: marked(s2), readDelay: 1000 });
      p.load(); await p.signOut(); await p.click(4); await p.signIn('s2'); await p.advance(4000);
      const [ok2, got] = want(p, s2, 's2');
      return [ok2 && p.writes.length === 0, `${got}, ${p.writes.length} write(s)`]; }],
    ['shared Chromebook: the next student ticks before their read lands', async () => {
      const s2 = { 1: true, 2: true, 3: true, 4: false, 5: false };
      const p = await makePage({ stored: marked({ 1: true }), stored2: marked(s2), readDelay: 50, readDelays: { s2: 3000 } });
      p.load(); await p.signIn('s1'); await p.advance(200); await p.signOut(); await p.signIn('s2'); await p.click(4); await p.advance(6000);
      return want(p, { ...s2, 4: true }, 's2'); }],
    ['shared Chromebook: the last student\'s ticks are cleared at sign-out', async () => {
      const p = await makePage({ stored: marked(T123), stored2: marked({ 1: true }), readDelay: 50 });
      p.load(); await p.signIn('s1'); await p.advance(200); await p.click(4); await p.advance(2000);
      await p.signOut(); await p.signIn('s2'); await p.advance(200); await p.click(2); await p.advance(2000);
      return want(p, { 1: true, 2: true, 3: false, 4: false, 5: false }, 's2'); }],
    ['slow read that then fails: a tick made while it was out is still written', async () => {
      const p = await makePage({ stored: marked(T123), readDelay: 3000, readFails: true });
      p.load(); await p.signIn('s1'); await p.advance(10); await p.click(4); await p.advance(6000);
      return want(p, { ...T123, 4: true }); }],
    ['new song, slow read: the tick waits for the read, then all 5 keys', async () => {
      const p = await makePage({ stored: { migrations: { swap45: true } }, readDelay: 3000 });
      p.load(); await p.signIn('s1'); await p.advance(10); await p.click(4); await p.advance(6000);
      return want(p, { 1: false, 2: false, 3: false, 4: true, 5: false }); }],
    ['a save refused after the student left is not retried into the next student\'s doc', async () => {
      const p = await makePage({ stored: { songReady: { [SONG]: { 1: true } } }, stored2: marked({}), readDelay: 50, readDelays: { s2: 3000 }, writeDelay: 2000 });
      p.load(); await p.signIn('s1'); await p.advance(200); await p.click(2); await p.advance(900);
      await p.signOut(); await p.signIn('s2'); await p.advance(8000);
      const got = fmt(p.saved('s2'));
      return [got === '{}', got]; }],
    ['the SDK landing after a sign-out does not bring the student back', async () => {
      const p = await makePage({ stored: marked(T123), readDelay: 50, sdkDelay: 2000 });
      p.load(); await p.signIn('s1'); await p.advance(100); await p.signOut(); await p.advance(2000);
      await p.click(4); await p.click(5); await p.advance(1000); await p.signIn('s1'); await p.advance(3000);
      return want(p, T123); }],
    ['the last student\'s read failing late does not change how the next one saves', async () => {
      const p = await makePage({ stored: marked(T123), stored2: { migrations: { swap45: true } }, readDelays: { s1: 2000, s2: 4000 }, readFailsFor: { s1: true } });
      p.load(); await p.signIn('s1'); await p.advance(100); await p.signOut(); await p.signIn('s2'); await p.advance(50); await p.click(4); await p.advance(8000);
      return want(p, { 1: false, 2: false, 3: false, 4: true, 5: false }, 's2'); }],
    ['a stale read from before a sign-out/in does not overwrite another tab\'s save', async () => {
      const p = await makePage({ stored: marked({ 1: true, 2: false, 3: false, 4: false, 5: false }), snapAtSend: true, readSeq: [5000, 6000] });
      p.load(); await p.signIn('s1'); await p.advance(100);
      p.mutate('s1', d => { d.songReady[SONG][3] = true; });
      await p.signOut(); await p.signIn('s1'); await p.advance(100); await p.click(5); await p.advance(9000);
      return want(p, { 1: true, 2: false, 3: true, 4: false, 5: true }); }],
    ['direct switch to the next student (no sign-out): the last student\'s tick stays out', async () => {
      const p = await makePage({ stored: marked(T123), stored2: marked({ 1: false, 2: false, 3: false, 4: false, 5: false }), readDelay: 50 });
      p.load(); await p.signIn('s1'); await p.advance(200); await p.click(4); await p.advance(2000);
      await p.signIn('s2'); await p.advance(1000); await p.click(5); await p.advance(2000);
      return want(p, { 1: false, 2: false, 3: false, 4: false, 5: true }, 's2'); }],
    ['a tick made signed out stays out when the next student signs in and ticks', async () => {
      const p = await makePage({ stored2: marked({ 1: false, 2: false, 3: false, 4: false, 5: false }), readDelay: 50 });
      p.load(); await p.signOut(); await p.click(4); await p.signIn('s2'); await p.advance(1000); await p.click(1); await p.advance(2000);
      return want(p, { 1: true, 2: false, 3: false, 4: false, 5: false }, 's2'); }],
    ['direct switch from a marked doc to an unmarked one whose read fails: saved in its old numbering', async () => {
      const p = await makePage({ stored: marked({ 1: true }), stored2: { songReady: { [SONG]: { 1: true } } }, readDelay: 50, readFailsFor: { s2: true } });
      p.load(); await p.signIn('s1'); await p.advance(200); await p.signIn('s2'); await p.advance(1000); await p.click(5); await p.advance(2000);
      return want(p, { 1: true, 4: true }, 's2'); }],
    ['an unmarked doc\'s Layer 4/5 ticks are shown and saved in the right numbering', async () => {
      const p = await makePage({ stored: { songReady: { [SONG]: { 1: true, 2: false, 3: false, 4: true, 5: false } } }, readDelay: 50 });
      p.load(); await p.signIn('s1'); await p.advance(200); await p.click(2); await p.advance(2000);
      return want(p, { 1: true, 2: true, 3: false, 4: true, 5: false }); }]
  ];
  let bad = 0;
  if (scenarios.length !== JOURNEY_SAVE_SCENARIOS) { err(`1bw: ${scenarios.length} scenarios, pinned at ${JOURNEY_SAVE_SCENARIOS} — bump the pin on purpose`); TALLY.problems++; bad++; }
  for (const [name, run] of scenarios) {
    let res;
    try { res = await run(); } catch (e) { res = [false, `threw: ${e && e.message}`]; }
    if (!res[0]) { err(`tabs/journey.js — ${name}: stored ${res[1]}`); TALLY.problems++; bad++; }
  }
  if (bad === 0) ok(`${scenarios.length} save scenarios run against tabs/journey.js — no saved ✓ erased, every layer key written once the read is in`);
}

/* ── 1bj. Recorded guitar notes ────────────────────────────────────────
   app.js plays every pluck from GUITAR_NOTE_FILES (2026-10-01) and falls
   back to the Karplus-Strong synth for any note whose file doesn't load.
   That fallback is the point — a student offline before the first download
   still hears something — but it also means a missing or misnamed file
   fails SILENTLY: that one note just sounds synthetic, on every device,
   and nobody files a bug about a note sounding slightly worse. So: every
   semitone from GUITAR_NOTE_LOW to GUITAR_NOTE_HIGH has an entry, every
   entry's file exists, its name carries its own midi number and note
   name (so a file can't be wired to the wrong key), and the count is
   pinned. 1x covers the other direction (a guitar-note file on disk that
   nothing references). */
/* ════════════════════════════════════════════════════════════════════
   1bl. A PEEKED SET SAVES NOTHING — a locked set can be opened read-only
   (the "set-peek" preview). toggleSkill, the step Done button and the
   drill check-offs always refused to write from inside one; the three
   functions that save an ANSWER did not, until 2026-10-01: a student
   locked out of Module 3 could tap a keyed quiz choice in the preview
   and it was stored under a Module 3 key. The module regimes
   (rule-zero-proof.mjs) and the keyed-MC freeze (1ap) both rest on
   "nobody has written anything in the module above the class", so this
   pins the guard: every function that assigns into `responses[...]`
   must call isPeekedResponseKey() first, and the count of such
   functions is pinned so a new writer cannot arrive unguarded.
   ════════════════════════════════════════════════════════════════════ */
const RESPONSE_WRITERS = ['onResponseChange', 'onStepMcSelect', 'onPracticeMcSelect'];
function checkPeekSavesNothing() {
  head('1bl. A read-only set preview saves no answers');
  let bad = 0;
  const flag = m => { err(m); TALLY.problems++; bad++; };
  let src;
  try { src = stripJsComments(siteSource('app.js', ROOT)); }
  catch { flag('app.js unreadable — 1bl cannot check this'); return; }
  if (!/function isPeekedResponseKey\s*\(/.test(src)) flag('app.js: isPeekedResponseKey() is gone — the read-only preview of a locked set can save answers again');
  for (const fn of RESPONSE_WRITERS) {
    const body = jsFunctionBody(src, fn);
    if (body === null) { flag(`app.js: no ${fn}() found — 1bl cannot tell whether it is guarded; update RESPONSE_WRITERS if it was renamed`); continue; }
    const guard = body.search(/isPeekedResponseKey\s*\(/), write = body.search(/\bresponses\s*\[[^\]]*\]\s*=[^=]/);
    if (write < 0) flag(`app.js: ${fn}() no longer writes responses[...] — drop it from RESPONSE_WRITERS`);
    else if (guard < 0 || guard > write) flag(`app.js: ${fn}() writes responses[...] without checking isPeekedResponseKey() first — a locked-out student could save an answer from the read-only preview`);
  }
  const writes = [...src.matchAll(/\bresponses\s*\[[^\]]*\]\s*=[^=]/g)].length;
  const inWriters = RESPONSE_WRITERS.reduce((n, fn) => n + [...(jsFunctionBody(src, fn) || '').matchAll(/\bresponses\s*\[[^\]]*\]\s*=[^=]/g)].length, 0);
  if (writes !== inWriters)
    flag(`app.js: ${writes} assignment(s) into responses[...] but only ${inWriters} inside the guarded writers (${RESPONSE_WRITERS.join(', ')}) — a new writer needs the isPeekedResponseKey() guard and a place on RESPONSE_WRITERS`);
  if (bad === 0) ok(`${RESPONSE_WRITERS.length} response writers, ${writes} writes — every one checks isPeekedResponseKey() first`);
}

export { checkLoadFailedMaps, checkJourneyReadySave, checkPeekSavesNothing };
