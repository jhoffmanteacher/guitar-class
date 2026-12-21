#!/usr/bin/env node
/* Song files — the loader in app/songfiles.js, RUN in Node against a fake Firestore, a fake IndexedDB shared by
   "tabs", and a shared Web Locks stand-in (2026-11-14). checks.mjs 1dx runs it and pins the case count.

   What it proves (each case prints ✓/✗):
     public      a public path ('audio/…mp3') goes through songFileSrc / songFileNeedsLoad unchanged
     maths       the month id (UTC, at the edges of a month and a year); the cost (bytes × 4/3, rounded up)
     download    a 3-piece file whose pieces arrive OUT OF ORDER is put back together byte for byte; the month's
                 count rises by the cost, once; the device keeps a copy; a second ask in the page reads nothing
     device      a new page (same IndexedDB) plays from the copy with 0 reads and no count; offline too; a copy
                 whose SHA-256 is not the list's (re-exported) is downloaded again and replaced
     refusals    signed out (signin, nothing read); not on the list; not uploaded; still 'uploading'; the stored
                 file's SHA-256 or size not the list's (missing, nothing counted); a missing piece (missing); a
                 piece of the wrong length (bad); one wrong byte (bad); the rules refuse (denied); offline with no
                 copy (offline, nothing read) — and in every one, no copy kept and no address given
     full        a full device (QuotaExceededError): the song still plays this time, nothing kept, and the next
                 page downloads it again; the page remembers it (sfQuotaHit, for the song help pop-up)
     clear       songFilesClearDevice (the song help pop-up's button, 2026-11-25): the saved copies are gone and the
                 next page downloads again; with no IndexedDB it answers false and does not throw
     late        (2026-11-25, review R1-6) an IndexedDB open answering after the wait is closed; a missing piece stops
                 the other readers
     tabs        two tabs ask for the same song at once: one download, one count, both get it; two asks in one
                 page share one download and both see progress
     limit       the month's count plus the cost exactly at the limit: allowed; one byte over: limit, nothing
                 read, nothing counted
     wait        songFileWaitThen: the loading line rises to the % and clears, restart() runs once; a stop
                 (songFileCancelWait) during the load: no restart, line cleared; a second card's wait cancels
                 the first's; a failure shows its line (EN and ES keys exist for every code) and hands its code
                 to songLoadFailed (the song help pop-up, app/songhelp.js); each of Firestore's 16 error codes is
                 mapped (12 to 'server': the sf.server line, "press play again later"; permission-denied and
                 unauthenticated 'denied'; unavailable 'offline'; cancelled its own), never 'failed' (which opens the
                 pop-up; reviews R1-3, R2-5); a device-side failure with no Firestore code (a TypeError, an IndexedDB
                 DOMException, a QuotaExceededError) stays 'failed' (review R2-2)
   --breaks  runs the cases against broken copies of app/songfiles.js; each must turn at least one case red.

   Made-up bytes only; nothing leaves the process. */
import { readFileSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = readFileSync(join(ROOT, 'app/songfiles.js'), 'utf8');
const I18N = readFileSync(join(ROOT, 'i18n.js'), 'utf8');
const sha = b => createHash('sha256').update(b).digest('hex');
const PIECE = 900000;
const tick = () => new Promise(r => setTimeout(r, 0));
/* Wait while cond() holds, at most ms (a load that was cancelled never lands). */
const until = async (cond, ms = 1500) => { const t0 = Date.now(); while (cond() && Date.now() - t0 < ms) await new Promise(r => setTimeout(r, 2)); };

/* ── fakes ── */
class FakeBytes { constructor(u8){ this.u8 = u8; } toUint8Array(){ return new Uint8Array(this.u8); } }
function makeFirestore(){
  const docs = new Map();                     // path -> data
  const st = { reads: 0, pieceReads: 0, writes: 0, deny: false, offline: false, order: [], dropAtPiece: -1, denyCount: false };
  const err = code => { const e = new Error(code); e.code = code; return e; };
  /* Pieces answer out of order, the same way every run: piece k waits [6, 1, 3][k % 3] ms, so 0, 1, 2 arrive 1, 2, 0. */
  const later = async path => { const m = /\/pieces\/(\d+)$/.exec(path); await new Promise(r => setTimeout(r, m ? [6, 1, 3][+m[1] % 3] : 0)); };
  const docRef = path => ({
    path,
    collection: name => collRef(path + '/' + name),
    async get(){
      st.reads++; if (/\/pieces\//.test(path)) { st.pieceReads++; }
      await later(path);
      if (st.offline) throw err('unavailable');
      if (st.deny || (st.denyCountRead && path.startsWith('songFilesUsage/'))) throw err('permission-denied');
      // Only the month's count read fails, with this Firestore code (a guest's dropped connection at that read).
      if (st.countReadErr && path.startsWith('songFilesUsage/')) throw err(st.countReadErr);
      // Firestore's own failure (a quota, a timeout, an internal error) on a piece read, every time.
      if (st.serverErr && /\/pieces\//.test(path)) throw err(st.serverErr);
      // A failure on this side (no Firestore code: a TypeError, an IndexedDB DOMException whose code is a number).
      if (st.pieceThrow && /\/pieces\//.test(path)) throw st.pieceThrow();
      // The connection drops at one piece, once (navigator.onLine still says online).
      if (/\/pieces\//.test(path) && +path.split('/').pop() === st.dropAtPiece){ st.dropAtPiece = -1; throw err('unavailable'); }
      if (/\/pieces\//.test(path)) st.order.push(+path.split('/').pop());
      const d = docs.get(path);
      if (!d && st.onMiss && /\/pieces\//.test(path)) st.onMiss();
      return { exists: !!d, id: path.split('/').pop(), data: () => d ? Object.assign({}, d) : undefined };
    },
    async set(data, opt){
      st.writes++;
      await later(path);
      if (st.offline) throw err('unavailable');
      if (st.deny || (st.denyCount && path.startsWith('songFilesUsage/'))) throw err('permission-denied');
      if (st.denyCountOnce && path.startsWith('songFilesUsage/')) { st.denyCountOnce = false; throw err('permission-denied'); }
      const old = (opt && opt.merge && docs.get(path)) || {};
      const out = Object.assign({}, opt && opt.merge ? old : {});
      for (const [k, v] of Object.entries(data)) out[k] = (v && v.__inc != null) ? (Number(old[k]) || 0) + v.__inc : v;
      docs.set(path, out);
    },
  });
  const collRef = path => ({ doc: id => docRef(path + '/' + id) });
  const db = { collection: name => collRef(name) };
  return { db, docs, st };
}
function putFile(fs, id, bytes, over){
  const n = Math.ceil(bytes.length / PIECE);
  fs.docs.set('songFiles/' + id, Object.assign({ file: id + '.mp3', bytes: bytes.length, sha256: sha(bytes), pieces: n, pieceBytes: PIECE, durationSec: 100, state: 'ready' }, over || {}));
  for (let k = 0; k < n; k++) fs.docs.set(`songFiles/${id}/pieces/${k}`, { i: k, data: new FakeBytes(bytes.subarray(k * PIECE, (k + 1) * PIECE)) });
}
/* A tiny IndexedDB: open / onupgradeneeded / transaction / objectStore get & put, async like the real one. */
function makeIdb(opts){
  const stores = new Map();                   // one 'files' store
  const st = { full: false, puts: 0 };
  const req = () => ({ onsuccess: null, onerror: null, onupgradeneeded: null, onblocked: null, result: undefined, error: null });
  const db = {
    objectStoreNames: { contains: () => true },
    createObjectStore(){ return {}; },
    close(){ st.closed = (st.closed || 0) + 1; },
    transaction(name, mode){
      const tx = { oncomplete: null, onerror: null, onabort: null, error: null };
      let fail = null;
      const store = {
        get(key){ const r = req(); setTimeout(() => { r.result = stores.get(key); }, 0); return r; },
        clear(){ const r = req(); st.clears = (st.clears || 0) + 1; setTimeout(() => stores.clear(), 0); return r; },
        put(rec){
          const r = req();
          st.puts++;
          if (st.full){ fail = Object.assign(new Error('QuotaExceededError'), { name: 'QuotaExceededError' }); }
          else setTimeout(() => stores.set(rec.id, rec), 0);
          return r;
        },
      };
      setTimeout(() => setTimeout(() => { if (fail){ tx.error = fail; tx.onabort && tx.onabort(); } else tx.oncomplete && tx.oncomplete(); }, 1), 0);
      tx.objectStore = () => store;
      return tx;
    },
  };
  const indexedDB = { open(){ const r = req();
    if (opts && opts.openHang) return r;                                  // never answers
    if (opts && opts.openError) { setTimeout(() => { r.error = new Error('blocked'); r.onerror && r.onerror(); }, 0); return r; }
    /* Another tab holds the database open at an older version: the open fires 'blocked' and nothing else until that
       tab lets go (here: never). */
    if (opts && opts.openBlocked) { setTimeout(() => { r.onblocked && r.onblocked(); }, 0); return r; }
    /* Answers after the page's wait has run out (review R1-6). */
    if (opts && opts.openLate) { setTimeout(() => { r.result = db; r.onupgradeneeded && r.onupgradeneeded(); r.onsuccess && r.onsuccess(); }, opts.openLate); return r; }
    setTimeout(() => { r.result = db; if (!opts || !opts.noUpgrade) r.onupgradeneeded && r.onupgradeneeded(); r.onsuccess && r.onsuccess(); }, 0); return r; } };
  return { indexedDB, stores, st };
}
function makeLocks(){
  const q = new Map();
  const L = { hung: false, request(name, a, b){
    const fn = typeof a === 'function' ? a : b, opt = typeof a === 'function' ? {} : (a || {});
    if (L.hung) return new Promise((res, rej) => { const sg = opt.signal; if (!sg) return; const go = () => rej(Object.assign(new Error('lock wait timed out'), { name: 'TimeoutError' })); if (sg.aborted) go(); else sg.addEventListener('abort', go); });
    const prev = q.get(name) || Promise.resolve(); const run = prev.then(() => fn()); q.set(name, run.catch(() => {})); return run; } };
  return L;
}
/* An element just big enough for songFileShow: querySelector, appendChild, attributes, textContent. */
const LINE_LOG = [];                          // every text a line was given, in order
function makeEl(cls){
  let txt = '';
  const el = { className: cls || '', children: [], attrs: {}, get textContent(){ return txt; }, set textContent(v){ txt = v; if (v) LINE_LOG.push(v); }, isConnected: true, parentNode: null,
    setAttribute(k, v){ this.attrs[k] = String(v); }, getAttribute(k){ return this.attrs[k]; },
    appendChild(c){ c.parentNode = this; this.children.push(c); return c; },
    insertBefore(c){ return this.appendChild(c); },
    querySelector(sel){ const want = sel.replace(/^\./, ''); const walk = n => { for (const c of n.children){ if ((' ' + c.className + ' ').includes(' ' + want + ' ')) return c; const f = walk(c); if (f) return f; } return null; }; return walk(this); },
    set innerHTML(v){ this.children = []; txt = ''; }, get innerHTML(){ return ''; },
    get text(){ return this.children.map(c => c.textContent).join('') || this.textContent; } };
  return el;
}

/* One "tab": a fresh context running app/songfiles.js with the shared fakes. */
function makeTab(src, shared, opts){
  const o = opts || {};
  // The waits are seconds long on the site; the sim shortens them in its own copy of the text.
  src = src.replace('const SONG_FILES_IDB_WAIT_MS = 5000;', `const SONG_FILES_IDB_WAIT_MS = ${o.idbWaitMs || 40};`).replace('const SONG_FILES_LOCK_WAIT_MS = 60000;', 'const SONG_FILES_LOCK_WAIT_MS = 40;');
  const urls = [];
  const ctx = {
    console, Promise, Map, Set, Uint8Array, Date, Math, Number, String, Error, JSON, Object, Array, setTimeout, clearTimeout,
    Blob, crypto: globalThis.crypto,
    URL: { createObjectURL: b => { const u = 'blob:sim/' + urls.length; urls.push(b); return u; } },
    indexedDB: shared.idb.indexedDB,
    navigator: { locks: o.noLocks ? undefined : shared.locks, onLine: !o.offline, storage: { persist: async () => true } },
    AbortSignal,
    firebase: { firestore: { FieldValue: { increment: n => ({ __inc: n }) } } },
    currentUser: o.signedOut ? null : { uid: 'uidSim' },
    ensureDb: o.noEnsureDb ? (async () => { throw new Error('ensureDb called: the page\'s own host was not used'); }) : (async () => shared.fs.db),
    document: { createElement: () => makeEl() },
    t: (k, p) => k + (p ? JSON.stringify(p) : ''),
    songLoadFailed: o.helpLog ? (c => { o.helpLog.push(c); }) : undefined,
  };
  /* A Song Journey page (tabs/journey.js) hands its own sign-in and database as window.SONG_FILE_HOST. */
  if (o.win) ctx.window = o.win;
  vm.createContext(ctx);
  /* The sim's own list: whatever the site ships on SONG_FILES is cleared, so a real entry never changes a case (review B3). */
  vm.runInContext(src + `\n;for (const k of Object.keys(SONG_FILES)) delete SONG_FILES[k];\nglobalThis.__api = { SONG_FILES, songFileLoad, songFileSrc, songFileNeedsLoad, songFileWaitThen, songFileCancelWait, songFileCancelWaitIn, songFileWaitingFor, songFileStopWaitKeepLoading, songFileCost, songFileMonth, SONG_FILES_MONTH_LIMIT, SONG_FILE_LINE_KEYS, songFilesSetBuilt, songFileEntry, sfUrls, songFileLoadBytes, sfBlobs, songFilesClearDevice, quotaHit: () => sfQuotaHit };`, ctx, { filename: 'app/songfiles.js' });
  return { api: ctx.__api, ctx, urls };
}
const newShared = o => ({ fs: makeFirestore(), idb: makeIdb(o), locks: makeLocks() });
const bytesOf = n => new Uint8Array(randomBytes(n));
const register = (tab, id, b, over) => { tab.api.SONG_FILES[id] = Object.assign({ file: id + '.mp3', bytes: b.length, sha256: sha(b), durationSec: 100 }, over || {}); };
const blobBytes = async b => new Uint8Array(await b.arrayBuffer());
const usage = shared => { for (const [k, v] of shared.fs.docs) if (k.startsWith('songFilesUsage/')) return v.bytes; return 0; };

async function suite(src, quiet){
  let pass = 0, fail = 0; const red = [];
  const ok = (name, cond, why) => { if (cond) pass++; else { fail++; red.push(name); } if (!quiet) console.log((cond ? '  ✓ ' : '  ✗ ') + name + (cond || !why ? '' : '  — ' + why)); };
  const code = async p => { try { await p; return 'resolved'; } catch (e) { return e.code || 'no-code'; } };
  const say = s => { if (!quiet) console.log(s); };
  const BIG = bytesOf(2 * PIECE + 12345), cost = Math.ceil(BIG.length * 4 / 3);

  say('== public paths');
  { const tab = makeTab(src, newShared());
    ok('songFileSrc leaves a public path alone', tab.api.songFileSrc('audio/x-backing-full.mp3') === 'audio/x-backing-full.mp3');
    ok('songFileNeedsLoad is false for a public path', tab.api.songFileNeedsLoad('audio/x-backing-full.mp3') === false);
    ok('…and for undefined (a track with no slow tier)', tab.api.songFileNeedsLoad(undefined) === false && tab.api.songFileSrc(undefined) === undefined);
    ok('songFileNeedsLoad is true for a private path not loaded', tab.api.songFileNeedsLoad('private:made-up') === true);
  }
  say('== maths');
  { const tab = makeTab(src, newShared());
    ok('month: 2026-11-30 23:59 UTC is 2026-11', tab.api.songFileMonth(Date.UTC(2026, 10, 30, 23, 59)) === '2026-11');
    ok('month: 2026-12-01 00:00 UTC is 2026-12', tab.api.songFileMonth(Date.UTC(2026, 11, 1, 0, 0)) === '2026-12');
    ok('month: 2027-01-01 00:00 UTC is 2027-01', tab.api.songFileMonth(Date.UTC(2027, 0, 1)) === '2027-01');
    ok('cost: 3 bytes count 4', tab.api.songFileCost(3) === 4);
    ok('cost: 4 bytes count 6 (rounded up)', tab.api.songFileCost(4) === 6);
    ok('the limit is 6 GiB', tab.api.SONG_FILES_MONTH_LIMIT === 6 * 2 ** 30);
  }

  say('== download, pieces out of order');
  const sh = newShared();
  putFile(sh.fs, 'made-up', BIG);
  { const tab = makeTab(src, sh); register(tab, 'made-up', BIG);
    const seen = [];
    const url = await tab.api.songFileLoad('made-up', f => seen.push(f));
    ok('it resolves to a blob: address', /^blob:/.test(url), url);
    ok('the pieces arrived out of order (the sim\'s jitter)', JSON.stringify(sh.fs.st.order) === '[1,2,0]', JSON.stringify(sh.fs.st.order));
    const got = await blobBytes(tab.urls[0]);
    ok('the bytes are the file, byte for byte', got.length === BIG.length && sha(got) === sha(BIG));
    ok('3 pieces read', sh.fs.st.pieceReads === 3, String(sh.fs.st.pieceReads));
    ok('progress rose to 1', seen.length === 3 && seen[2] === 1 && seen[0] < seen[1], JSON.stringify(seen));
    ok('the month\'s count rose by the cost, once', usage(sh) === cost, usage(sh) + ' vs ' + cost);
    await tick(); await tick();
    ok('the device keeps a copy', !!sh.idb.stores.get('made-up') && sh.idb.stores.get('made-up').sha256 === sha(BIG));
    ok('songFileSrc now gives the blob: address', tab.api.songFileSrc('private:made-up') === url && !tab.api.songFileNeedsLoad('private:made-up'));
    const r0 = sh.fs.st.reads;
    const url2 = await tab.api.songFileLoad('made-up');
    ok('a second ask in the page reads nothing and gives the same address', url2 === url && sh.fs.st.reads === r0);
    tab.ctx.currentUser = null;
    ok('signed out in the same tab: the loaded copy is not handed out (needs a load again, the address is the path)', tab.api.songFileNeedsLoad('private:made-up') && tab.api.songFileSrc('private:made-up') === 'private:made-up');
    ok('…and asking again says sign in', await code(tab.api.songFileLoad('made-up')) === 'signin');
    tab.ctx.currentUser = { uid: 'uidOther' };
    ok('another student signs in on that tab: the copy plays again with no read', !tab.api.songFileNeedsLoad('private:made-up') && sh.fs.st.reads === r0);
  }
  say('== the device copy');
  { const r0 = sh.fs.st.reads, u0 = usage(sh);
    const tab = makeTab(src, sh); register(tab, 'made-up', BIG);
    const url = await tab.api.songFileLoad('made-up');
    ok('a new page plays from the copy: 0 reads', /^blob:/.test(url) && sh.fs.st.reads === r0, String(sh.fs.st.reads - r0));
    ok('…and nothing counted', usage(sh) === u0);
    const off = makeTab(src, sh, { offline: true }); register(off, 'made-up', BIG);
    ok('offline, with the copy: it plays', /^blob:/.test(await off.api.songFileLoad('made-up')));
    const signedOut = makeTab(src, sh, { signedOut: true }); register(signedOut, 'made-up', BIG);
    ok('signed out, even with the copy: signin', await code(signedOut.api.songFileLoad('made-up')) === 'signin');
    const B2 = bytesOf(BIG.length);    // same size, other bytes: only the SHA-256 tells them apart
    putFile(sh.fs, 'made-up', B2);
    const re = makeTab(src, sh); register(re, 'made-up', B2);
    await re.api.songFileLoad('made-up'); await tick(); await tick();
    ok('a re-exported song (new SHA-256 on the list) is downloaded again and replaces the copy', sh.idb.stores.get('made-up').sha256 === sha(B2) && sha(await blobBytes(re.urls[0])) === sha(B2));
  }

  say('== a page\'s own host (window.SONG_FILE_HOST: the Song Journey pages, tabs/journey.js)');
  { const sh2 = newShared(); putFile(sh2.fs, 'jp', BIG);
    let who = null;
    const host = { user: () => who, db: () => Promise.resolve(sh2.fs.db) };
    /* currentUser says someone is signed in, the page's host says nobody: the host wins. */
    const tab = makeTab(src, sh2, { win: { SONG_FILE_HOST: host }, noEnsureDb: true }); register(tab, 'jp', BIG);
    ok('host: its user() null wins over currentUser: signin, nothing read', await code(tab.api.songFileLoad('jp')) === 'signin' && sh2.fs.st.reads === 0 && tab.api.songFileNeedsLoad('private:jp'));
    who = { uid: 'uidJourney' };
    const url = await tab.api.songFileLoad('jp');
    ok('host: signed in there, the song loads through its db() (a promise), never ensureDb()', /^blob:/.test(url) && sh2.fs.st.pieceReads === 3 && usage(sh2) === cost, `${url} ${sh2.fs.st.pieceReads} ${usage(sh2)}`);
    ok('host: songFileSrc gives the copy while its user() is there', tab.api.songFileSrc('private:jp') === url && !tab.api.songFileNeedsLoad('private:jp'));
    who = null;
    ok('host: its user() gone (a sign-out on the page): the copy is not handed out, the press says sign in', tab.api.songFileSrc('private:jp') === 'private:jp' && tab.api.songFileNeedsLoad('private:jp') && await code(tab.api.songFileLoad('jp')) === 'signin');
    who = { uid: 'uidOther' };
    const r0 = sh2.fs.st.reads;
    ok('host: another student signed in there: the copy plays with no read', !tab.api.songFileNeedsLoad('private:jp') && sh2.fs.st.reads === r0);
    const sh3 = newShared(); putFile(sh3.fs, 'jp', BIG);
    const sync = makeTab(src, sh3, { win: { SONG_FILE_HOST: { user: () => ({ uid: 'u' }), db: () => sh3.fs.db } }, noEnsureDb: true }); register(sync, 'jp', BIG);
    ok('host: a db() that hands the handle itself (not a promise) works too', /^blob:/.test(await sync.api.songFileLoad('jp')) && sh3.fs.st.pieceReads === 3);
    const sh4 = newShared(); putFile(sh4.fs, 'jp', BIG);
    const plain = makeTab(src, sh4, { win: {} }); register(plain, 'jp', BIG);
    ok('host: a page with a window but no SONG_FILE_HOST (index.html) still uses currentUser and ensureDb()', /^blob:/.test(await plain.api.songFileLoad('jp')) && sh4.fs.st.pieceReads === 3);
    const sh5 = newShared(); putFile(sh5.fs, 'jp', BIG);
    const out = makeTab(src, sh5, { win: { SONG_FILE_HOST: { user: () => null, db: () => sh5.fs.db } } }); register(out, 'jp', BIG);
    const h5 = makeEl('playalong-frame'); h5.appendChild(makeEl('sf-line')); let r5 = 0;
    out.api.songFileWaitThen(h5, 'private:jp', () => r5++);
    for (let i = 0; i < 20; i++) await tick();
    ok('host: a press with nobody signed in on the page shows the Journey sign-in line ("on the class site": the page has no sign-in button) in the box\'s own .sf-line, and never plays', h5.querySelector('sf-line').text === 'journey.sfSignIn' && r5 === 0 && sh5.fs.st.reads === 0, h5.querySelector('sf-line').text);
  }

  say('== a guest (the preview link, app/guest.js): downloads, reads the month\'s count and honours the limit, never raises it');
  { /* On a Song Journey page (the host's user is anonymous) and on the class site (boot.js isGuestUser()). */
    const shG = newShared(); putFile(shG.fs, 'jp', BIG);
    const tabG = makeTab(src, shG, { win: { SONG_FILE_HOST: { user: () => ({ uid: 'g', isAnonymous: true }), db: () => shG.fs.db } }, noEnsureDb: true }); register(tabG, 'jp', BIG);
    const urlG = await tabG.api.songFileLoad('jp');
    ok('guest (Journey page, anonymous host user): the song loads, the month\'s count is read (5 reads: head, count, 3 pieces) and never raised (0 writes)', /^blob:/.test(urlG) && shG.fs.st.writes === 0 && usage(shG) === 0 && shG.fs.st.reads === 5, `${shG.fs.st.writes} writes, ${shG.fs.st.reads} reads`);
    const shC = newShared(); putFile(shC.fs, 'jp', BIG);
    const tabC = makeTab(src, shC); register(tabC, 'jp', BIG);
    tabC.ctx.isGuestUser = () => true;
    shC.fs.st.denyCount = true;
    ok('guest (class site, isGuestUser()): the song loads even where a count WRITE would be refused, no write', /^blob:/.test(await tabC.api.songFileLoad('jp')) && shC.fs.st.writes === 0 && shC.fs.st.reads === 5, `${shC.fs.st.writes} writes, ${shC.fs.st.reads} reads`);
    const shD = newShared(); putFile(shD.fs, 'jp', BIG);
    const tabD = makeTab(src, shD); register(tabD, 'jp', BIG);
    tabD.ctx.isGuestUser = () => false;
    await tabD.api.songFileLoad('jp');
    ok('not a guest (a student, or the dev bypass): the count is read and raised as before', shD.fs.st.writes === 1 && usage(shD) === cost && shD.fs.st.reads === 5, `${shD.fs.st.writes} writes, ${shD.fs.st.reads} reads`);
    /* The month's limit: a guest stops exactly where a student does (R2-1). */
    const L = 6 * 2 ** 30;
    const guestAt = async start => {
      const s = newShared(); putFile(s.fs, 'jp', BIG);
      const tab = makeTab(src, s); register(tab, 'jp', BIG);
      tab.ctx.isGuestUser = () => true;
      s.fs.docs.set('songFilesUsage/' + tab.api.songFileMonth(), { bytes: start });
      return { c: await code(tab.api.songFileLoad('jp')), s };
    };
    const gUnder = await guestAt(L - cost);
    ok('guest exactly at the limit: allowed, and the count is NOT raised', gUnder.c === 'resolved' && usage(gUnder.s) === L - cost && gUnder.s.fs.st.writes === 0, gUnder.c + ' ' + usage(gUnder.s));
    const gOver = await guestAt(L - cost + 1);
    ok('guest one byte over the limit: limit, no piece read, nothing written', gOver.c === 'limit' && gOver.s.fs.st.pieceReads === 0 && gOver.s.fs.st.writes === 0 && usage(gOver.s) === L - cost + 1, gOver.c);
    /* The rules let a guest read only the server's month (R3-1): a device date in another month has the count READ refused. */
    const shH = newShared(); putFile(shH.fs, 'jp', BIG); shH.fs.st.denyCountRead = true;
    const tabH = makeTab(src, shH); register(tabH, 'jp', BIG);
    tabH.ctx.isGuestUser = () => true;
    const cH = await code(tabH.api.songFileLoad('jp'));
    ok('guest whose count read is refused (a device date in another month): the date line (clock), no piece read, nothing written', cH === 'clock' && shH.fs.st.pieceReads === 0 && shH.fs.st.writes === 0, `${cH} pieces ${shH.fs.st.pieceReads}`);
    const shI = newShared(); putFile(shI.fs, 'jp', BIG); shI.fs.st.denyCountRead = true;
    const tabI = makeTab(src, shI); register(tabI, 'jp', BIG);
    tabI.ctx.isGuestUser = () => false;
    const cI = await code(tabI.api.songFileLoad('jp'));
    ok('control: a student whose count read is refused is not told "clock" (the date line is for a refused count write): denied', cI === 'denied' && shI.fs.st.pieceReads === 0, cI);
    /* Only a REFUSED count read is a date line: a guest whose connection drops at that read is offline, not "clock". */
    const shJ = newShared(); putFile(shJ.fs, 'jp', BIG); shJ.fs.st.countReadErr = 'unavailable';
    const tabJ = makeTab(src, shJ); register(tabJ, 'jp', BIG);
    tabJ.ctx.isGuestUser = () => true;
    const cJ = await code(tabJ.api.songFileLoad('jp'));
    ok('guest whose count read fails offline (unavailable): the offline line, not clock; no piece read, nothing written', cJ === 'offline' && shJ.fs.st.pieceReads === 0 && shJ.fs.st.writes === 0, `${cJ} pieces ${shJ.fs.st.pieceReads}`);
    /* A guest's skipped count is not remembered as a count (R2-2): a student who signs in on the same page is counted. */
    const shE = newShared(); putFile(shE.fs, 'jp', BIG);
    const tabE = makeTab(src, shE); register(tabE, 'jp', BIG);
    let guestNow = true; tabE.ctx.isGuestUser = () => guestNow;
    shE.fs.st.dropAtPiece = 1;
    const cE1 = await code(tabE.api.songFileLoad('jp'));
    guestNow = false;
    const cE2 = await code(tabE.api.songFileLoad('jp'));
    ok('a guest\'s load that failed, then a student on the same page loads the song: the student IS counted', cE1 === 'offline' && cE2 === 'resolved' && usage(shE) === cost && shE.fs.st.writes === 1, `${cE1} ${cE2} usage ${usage(shE)}`);
    const shF = newShared(); putFile(shF.fs, 'jp', BIG);
    const tabF = makeTab(src, shF); register(tabF, 'jp', BIG);
    let guestF = false; tabF.ctx.isGuestUser = () => guestF;
    shF.fs.st.dropAtPiece = 1;
    const cF1 = await code(tabF.api.songFileLoad('jp'));
    guestF = true;
    const cF2 = await code(tabF.api.songFileLoad('jp'));
    ok('control: a student\'s failed load stays counted (the count only runs high); a guest\'s retry on the page adds nothing', cF1 === 'offline' && cF2 === 'resolved' && usage(shF) === cost && shF.fs.st.writes === 1, `${cF1} ${cF2} usage ${usage(shF)}`);
  }

  say('== a built song\'s audio (app/builtsongs.js hands its entries to songFilesSetBuilt)');
  { const shB = newShared();
    const AB = bytesOf(PIECE + 777), entry = { file: 'sb-made-up-a.mp3', bytes: AB.length, sha256: sha(AB), durationSec: 60 };
    putFile(shB.fs, 'sb-made-up-a', AB);
    const tab = makeTab(src, shB);
    ok('built: not loadable before the merge hands it over (not on the list)', await code(tab.api.songFileLoad('sb-made-up-a')) === 'notready');
    tab.api.songFilesSetBuilt({ 'sb-made-up-a': entry });
    const url = await tab.api.songFileLoad('sb-made-up-a'); await tick(); await tick();
    ok('built: a built song\'s file downloads, byte for byte, through the same checks', /^blob:/.test(url) && sha(await blobBytes(tab.urls[0])) === sha(AB));
    ok('built: …it counts against the month, once', usage(shB) === Math.ceil(AB.length * 4 / 3), String(usage(shB)));
    ok('built: …and the device keeps a copy', !!shB.idb.stores.get('sb-made-up-a') && shB.idb.stores.get('sb-made-up-a').sha256 === sha(AB));
    const r0 = shB.fs.st.reads;
    const next = makeTab(src, shB); next.api.songFilesSetBuilt({ 'sb-made-up-a': entry });
    ok('built: a new page plays it from the device copy with 0 reads', /^blob:/.test(await next.api.songFileLoad('sb-made-up-a')) && shB.fs.st.reads === r0);
    const shW = newShared(); putFile(shW.fs, 'sb-made-up-b', AB);
    const w = makeTab(src, shW); w.api.songFilesSetBuilt({ 'sb-made-up-b': Object.assign({}, entry, { file: 'sb-made-up-b.mp3', sha256: sha(bytesOf(10)) }) });
    ok('built: a wrong SHA-256 in the built doc is refused (missing), nothing kept, no address', await code(w.api.songFileLoad('sb-made-up-b')) === 'notready' && !shW.idb.stores.get('sb-made-up-b') && w.api.songFileNeedsLoad('private:sb-made-up-b'));
    const shL = newShared(); const LB = bytesOf(5000); putFile(shL.fs, 'both-lists', LB);
    const l = makeTab(src, shL); register(l, 'both-lists', LB);
    l.api.songFilesSetBuilt({ 'both-lists': { file: 'other.mp3', bytes: 9, sha256: sha(bytesOf(9)), durationSec: 1 } });
    ok('built: an id on both lists is the tracked list\'s (the built entry is dropped)', l.api.songFileEntry('both-lists').bytes === LB.length && /^blob:/.test(await l.api.songFileLoad('both-lists')));
    const t2 = makeTab(src, shB); t2.api.songFilesSetBuilt({ 'sb-made-up-a': entry }); await t2.api.songFileLoad('sb-made-up-a');
    t2.api.songFilesSetBuilt({});
    ok('built: a song taken off the list loses its entry and the page\'s loaded copy', t2.api.songFileEntry('sb-made-up-a') === null && !t2.api.sfUrls.has('sb-made-up-a') && await code(t2.api.songFileLoad('sb-made-up-a')) === 'notready');
  }

  say('== a chord sheet (a .pdf in the store, read as bytes: app/cards-sheet.js, 2026-11-18)');
  { const shS = newShared();
    const PDF = bytesOf(PIECE + 4321);
    PDF.set([0x25, 0x50, 0x44, 0x46], 0);                    // %PDF, as a real sheet starts
    putFile(shS.fs, 'sheet-made-up', PDF);
    const tab = makeTab(src, shS); register(tab, 'sheet-made-up', PDF, { file: 'sheet-made-up.pdf', durationSec: 1 });
    const ps = [tab.api.songFileLoadBytes('sheet-made-up'), tab.api.songFileLoadBytes('sheet-made-up'), tab.api.songFileLoad('sheet-made-up')];
    const [b1, b2] = await Promise.all(ps);
    ok('sheet: the bytes are the pdf, byte for byte', b1 instanceof Uint8Array && sha(b1) === sha(PDF));
    ok('sheet: three asks at once (two for bytes, one for the address) share one download, counted once', shS.fs.st.pieceReads === 2 && usage(shS) === Math.ceil(PDF.length * 4 / 3), `${shS.fs.st.pieceReads} ${usage(shS)}`);
    ok('sheet: the Blob is typed application/pdf (from the listed name)', tab.urls[0] && tab.urls[0].type === 'application/pdf', tab.urls[0] && tab.urls[0].type);
    const c1 = await tab.api.songFileLoadBytes('sheet-made-up'); c1[0] = 0;
    ok('sheet: each call gets its own copy (pdf.js takes over the buffer it is handed)', b2[0] === 0x25 && (await tab.api.songFileLoadBytes('sheet-made-up'))[0] === 0x25);
    await tick(); await tick();
    ok('sheet: the device keeps a copy, typed application/pdf', !!shS.idb.stores.get('sheet-made-up') && shS.idb.stores.get('sheet-made-up').blob.type === 'application/pdf');
    const r0 = shS.fs.st.reads;
    const next = makeTab(src, shS); register(next, 'sheet-made-up', PDF, { file: 'sheet-made-up.pdf', durationSec: 1 });
    const b3 = await next.api.songFileLoadBytes('sheet-made-up');
    ok('sheet: a new page reads it from the device copy: 0 reads, the same bytes', shS.fs.st.reads === r0 && sha(b3) === sha(PDF), String(shS.fs.st.reads - r0));
    tab.ctx.currentUser = null;
    ok('sheet: signed out in the same tab, the bytes are refused (signin), nothing read', await code(tab.api.songFileLoadBytes('sheet-made-up')) === 'signin' && shS.fs.st.reads === r0);
    const M = bytesOf(3000);
    const shM = newShared(); putFile(shM.fs, 'song-m', M);
    const tm = makeTab(src, shM); register(tm, 'song-m', M);
    await tm.api.songFileLoad('song-m');
    ok('a song (.mp3) is still typed audio/mpeg', tm.urls[0] && tm.urls[0].type === 'audio/mpeg', tm.urls[0] && tm.urls[0].type);
    const shB = newShared(); putFile(shB.fs, 'sheet-sb-a', PDF);
    const tb = makeTab(src, shB);
    const bEntry = { file: 'sheet-sb-a.pdf', bytes: PDF.length, sha256: sha(PDF), durationSec: 1 };
    tb.api.songFilesSetBuilt({ 'sheet-sb-a': bEntry });
    const bb = await tb.api.songFileLoadBytes('sheet-sb-a');
    ok('sheet: a built song\'s sheet entry (songFilesSetBuilt) loads as bytes, typed application/pdf', sha(bb) === sha(PDF) && tb.urls[0].type === 'application/pdf');
    tb.api.songFilesSetBuilt({});
    ok('sheet: a built sheet taken off the list lets its loaded copy go (address and bytes): notready', !tb.api.sfBlobs.has('sheet-sb-a') && await code(tb.api.songFileLoadBytes('sheet-sb-a')) === 'notready');
    const shD = newShared(); putFile(shD.fs, 'sheet-x', PDF); shD.fs.st.deny = true;
    const td = makeTab(src, shD); register(td, 'sheet-x', PDF, { file: 'sheet-x.pdf', durationSec: 1 });
    ok('sheet: the rules refuse: denied (the card shows ca.sheetNotAllowed)', await code(td.api.songFileLoadBytes('sheet-x')) === 'denied');
    /* The sheet card's lines (app/cards-sheet.js PC_SHEET_FILE_LINES): one for every line the loader can end on (not
       loading; failed and server are the card's own ca.sheetFailed), each in English and Spanish. */
    const CS = readFileSync(join(ROOT, 'app/cards-sheet.js'), 'utf8');
    const m = /const PC_SHEET_FILE_LINES = (\{[^}]*\});/.exec(CS);
    const lines = m ? Function('return ' + m[1])() : {};
    const want = Object.keys(tab.api.SONG_FILE_LINE_KEYS).filter(k => k !== 'loading' && k !== 'failed' && k !== 'server');
    const gap = want.filter(k => !lines[k]);
    const noText = [...Object.values(lines), 'ca.sheetFailed'].filter(k => !new RegExp(`'${k.replace('.', '\\.')}':\\s*\\{ en: '[^']+',\\s*(\\n\\s*)?es: '[^']+'`).test(I18N));
    ok(`sheet: the card has a line for each of the loader's ${want.length} refusals, each in English and Spanish (${Object.keys(lines).length} lines + ca.sheetFailed)`, m && !gap.length && !noText.length, `missing ${gap.join(', ')} | no EN+ES ${noText.join(', ')}`);
  }

  say('== refusals: nothing kept, no address');
  const refuse = async (label, setup, want, extra) => {
    const s = newShared(); const B = bytesOf(2 * PIECE + 99);
    putFile(s.fs, 'x', B);
    const tab = makeTab(src, s, extra && extra.tab); register(tab, 'x', B);
    if (setup) setup(s, tab, B);
    const c = await code(tab.api.songFileLoad('x'));
    await tick(); await tick();
    ok(`${label}: ${want}`, c === want, c);
    ok(`${label}: no copy kept, no address`, !s.idb.stores.get('x') && tab.api.songFileNeedsLoad('private:x'));
    if (extra && extra.noRead) ok(`${label}: nothing read`, s.fs.st.reads === 0, String(s.fs.st.reads));
    if (extra && extra.noCount) ok(`${label}: nothing counted`, usage(s) === 0, String(usage(s)));
    return s;
  };
  await refuse('signed out', null, 'signin', { tab: { signedOut: true }, noRead: true });
  await refuse('not on the list', (s, tab) => { delete tab.api.SONG_FILES.x; }, 'notready', { noRead: true });
  await refuse('not uploaded', s => { s.fs.docs.delete('songFiles/x'); }, 'notready', { noCount: true });
  await refuse('still uploading', s => { s.fs.docs.get('songFiles/x').state = 'uploading'; }, 'notready', { noCount: true });
  await refuse('the stored SHA-256 is not the list\'s', s => { s.fs.docs.get('songFiles/x').sha256 = 'b'.repeat(64); }, 'notready', { noCount: true });
  await refuse('the stored size is not the list\'s', s => { s.fs.docs.get('songFiles/x').bytes += 1; }, 'notready', { noCount: true });
  await refuse('a missing piece', s => { s.fs.docs.delete('songFiles/x/pieces/1'); }, 'notready');
  await refuse('a piece of the wrong length', s => { const p = s.fs.docs.get('songFiles/x/pieces/2'); p.data = new FakeBytes(p.data.u8.subarray(1)); }, 'notready');
  await refuse('a piece under the wrong index', s => { s.fs.docs.get('songFiles/x/pieces/1').i = 0; }, 'notready');
  await refuse('one wrong byte (the SHA-256 check)', s => { const p = s.fs.docs.get('songFiles/x/pieces/1'); const c = new Uint8Array(p.data.u8); c[500] ^= 1; p.data = new FakeBytes(c); }, 'notready');
  await refuse('the rules refuse', s => { s.fs.st.deny = true; }, 'denied', { noCount: true });
  await refuse('offline with no copy', null, 'offline', { tab: { offline: true }, noRead: true, noCount: true });

  say('== review round 1 (A2, m4-m7, B1, B4)');
  { // A2: a broken stored file is refused at once on the next press: no read, no count
    const s = newShared(); putFile(s.fs, 'x', BIG);
    const tab = makeTab(src, s); register(tab, 'x', BIG);
    const p = s.fs.docs.get('songFiles/x/pieces/1'); const c = new Uint8Array(p.data.u8); c[9] ^= 1; p.data = new FakeBytes(c);
    await code(tab.api.songFileLoad('x'));
    const r0 = s.fs.st.reads, u0 = usage(s);
    const again = await code(tab.api.songFileLoad('x'));
    ok('a broken file: the second press says not ready with no read and no count', again === 'notready' && s.fs.st.reads === r0 && usage(s) === u0 && u0 === cost, `${again} ${s.fs.st.reads - r0} ${usage(s)}`);
  }
  { // L5 + L2 + A2: the connection drops mid-download: offline, no copy kept; the retry downloads and is NOT counted again
    const s = newShared(); putFile(s.fs, 'x', BIG); s.fs.st.dropAtPiece = 2;
    const tab = makeTab(src, s); register(tab, 'x', BIG);
    const c1 = await code(tab.api.songFileLoad('x'));
    await tick(); await tick();
    ok('a connection dropped mid-download (navigator still online) reads as offline', c1 === 'offline', c1);
    ok('…keeps no copy', !s.idb.stores.get('x'));
    const c2 = await code(tab.api.songFileLoad('x'));
    await tick(); await tick();
    ok('…the next press downloads it', c2 === 'resolved' && sha(await blobBytes(tab.urls[0])) === sha(BIG), c2);
    ok('…counted once for the two presses', usage(s) === cost, String(usage(s)));
    const pr = s.fs.st.pieceReads, fresh = makeTab(src, s); register(fresh, 'x', BIG);
    ok('…and kept: a new page plays the copy with no read', await code(fresh.api.songFileLoad('x')) === 'resolved' && s.fs.st.pieceReads === pr);
  }
  { // L1 + m4: a device copy with the right label but the wrong size, or the right size but other bytes, is not used
    for (const [label, blob] of [['the wrong size', new Blob([new Uint8Array(BIG.length - 1)])], ['the right size, other bytes', new Blob([new Uint8Array(BIG.length)])]]) {
      const s = newShared(); putFile(s.fs, 'x', BIG);
      s.idb.stores.set('x', { id: 'x', sha256: sha(BIG), bytes: BIG.length, blob, savedAt: 1 });
      const tab = makeTab(src, s); register(tab, 'x', BIG);
      await tab.api.songFileLoad('x'); await tick(); await tick();
      ok(`a device copy labelled right but ${label}: downloaded again and replaced`, s.fs.st.pieceReads === 3 && sha(await blobBytes(tab.urls[0])) === sha(BIG) && s.idb.stores.get('x').blob.size === BIG.length && sha(await blobBytes(s.idb.stores.get('x').blob)) === sha(BIG));
    }
  }
  { // L3: 'unavailable' on the first read with navigator online
    const s = newShared(); putFile(s.fs, 'x', BIG); s.fs.st.offline = true;
    const tab = makeTab(src, s); register(tab, 'x', BIG);
    ok('the database unreachable while the browser says online: offline', await code(tab.api.songFileLoad('x')) === 'offline');
  }
  { // L4 + m5: IndexedDB that errors, or never answers: the song still plays (no copy)
    for (const [label, o] of [['errors', { openError: true }], ['never answers', { openHang: true }]]) {
      const s = newShared(o); putFile(s.fs, 'x', BIG);
      const tab = makeTab(src, s); register(tab, 'x', BIG);
      const c = await Promise.race([code(tab.api.songFileLoad('x')), new Promise(r => setTimeout(() => r('hung'), 3000))]);
      ok(`IndexedDB that ${label}: the song still plays this time`, c === 'resolved', c);
    }
  }
  { // APP-CORE-5 (review R1-6, 2026-11-25): an open answering after the wait is closed (an open one blocks the next upgrade)
    const s = newShared({ openLate: 120 }); putFile(s.fs, 'x', BIG);
    const tab = makeTab(src, s); register(tab, 'x', BIG);
    const c = await code(tab.api.songFileLoad('x'));
    await new Promise(r => setTimeout(r, 200));
    ok('an IndexedDB open that answers after the wait: the song plays, and that late connection is closed', c === 'resolved' && s.idb.st.closed === 1, `${c}, closed ${s.idb.st.closed || 0}`);
  }
  { // APP-CORE-5: a missing piece: the other readers stop at their next piece instead of reading the rest
    const s = newShared(); const B = bytesOf(8 * PIECE); putFile(s.fs, 'x', B); s.fs.docs.delete('songFiles/x/pieces/1');
    const tab = makeTab(src, s); register(tab, 'x', B);
    /* Progress reported after the missing piece came back: a piece already on its way when another reader gave up must
       not move the loading line (review R2-3; piece 1 answers first, so pieces 0, 2 and 3 are all on their way then). */
    let late = null;
    s.fs.st.onMiss = () => { if (late === null) late = 0; };
    const c = await code(tab.api.songFileLoad('x', () => { if (late !== null) late++; }));
    await new Promise(r => setTimeout(r, 100));
    ok('a missing piece in an 8-piece file: not ready, and the other readers stop (fewer than 8 pieces read)', c === 'notready' && s.fs.st.pieceReads < 8, `${c}, ${s.fs.st.pieceReads} of 8 read`);
    ok('…and no progress is reported after the missing piece (the pieces on their way are dropped)', late === 0, `${late} progress call(s) after it`);
  }
  { // m5: another tab hung holding the lock: this one goes on without it
    const s = newShared(); putFile(s.fs, 'x', BIG); s.locks.hung = true;
    const tab = makeTab(src, s); register(tab, 'x', BIG);
    const c = await Promise.race([code(tab.api.songFileLoad('x')), new Promise(r => setTimeout(() => r('hung'), 3000))]);
    ok('a lock held by a hung tab: the song still loads', c === 'resolved', c);
  }
  { // m6: the counter write refused while the read passed: this Chromebook's date
    const s = newShared(); putFile(s.fs, 'x', BIG); s.fs.st.denyCount = true;
    const tab = makeTab(src, s); register(tab, 'x', BIG);
    const c = await code(tab.api.songFileLoad('x'));
    ok('the month\'s count refused (another month on this Chromebook\'s clock): the date line, nothing read', c === 'clock' && s.fs.st.pieceReads === 0, c);
  }
  { // B1: the card leaves, is hidden, or its fold closes during the load: no restart
    for (const [label, edit] of [['removed from the page', h => { h.isConnected = false; }], ['inside a closed fold', h => { h.closest = sel => /details:not\(\[open\]\)/.test(sel) ? {} : null; }], ['not laid out', h => { h.getClientRects = () => []; }]]) {
      const s = newShared(); putFile(s.fs, 'x', BIG);
      const tab = makeTab(src, s); register(tab, 'x', BIG);
      const h = makeEl('snip'); h.closest = () => null; h.getClientRects = () => [1]; let runs = 0;
      tab.api.songFileWaitThen(h, 'private:x', () => runs++);
      edit(h);
      await until(() => tab.api.songFileNeedsLoad('private:x'));
      await tick(); await tick();
      ok(`the card ${label} while it loads: the song does not start`, runs === 0);
    }
    const s = newShared(); putFile(s.fs, 'x', BIG);
    const tab = makeTab(src, s); register(tab, 'x', BIG);
    const h = makeEl('snip'), fold = { contains: el => el === h }, other = { contains: () => false };
    let runs = 0, ui = '';
    tab.api.songFileWaitThen(h, 'private:x', () => runs++, { wait: () => { ui += 'w'; }, done: () => { ui += 'd'; } });
    tab.api.songFileCancelWaitIn(other);
    const still = tab.api.songFileWaitingFor(h);
    tab.api.songFileCancelWaitIn(fold);
    await until(() => tab.api.songFileNeedsLoad('private:x'));
    await tick(); await tick();
    ok('closing another fold leaves the wait; closing the card\'s own fold cancels it: no start', still && !tab.api.songFileWaitingFor(h) && runs === 0);
    ok('the player\'s button: Stop while it waits, Play again when the wait is cancelled', ui === 'wd', ui);
  }

  say('== review round 2 (m1, m2, m6)');
  { // m6: a tempo / Guitar change during a load waits for the file asked for now: one download, one count
    const s = newShared(); const A = bytesOf(2 * PIECE + 5), Bb = bytesOf(2 * PIECE + 7);
    putFile(s.fs, 'a', A); putFile(s.fs, 'b', Bb);
    const tab = makeTab(src, s); register(tab, 'a', A); register(tab, 'b', Bb);
    const h = makeEl('pc'); h.closest = () => null; h.getClientRects = () => [1];
    let want = 'private:a', played = [];
    const press = () => { if (tab.api.songFileNeedsLoad(want)) tab.api.songFileWaitThen(h, want, press); else played.push(want); };
    press();
    want = 'private:b';                       // the student flips Guitar before the count is written
    const redone = tab.ctx.songFileRedoWait(h);
    await until(() => !played.length);
    await tick(); await tick();
    const readsA = [...s.fs.st.order.keys()].length;
    ok('a change during the load: the card waits for the new file and plays it', redone && played.join() === 'private:b', played.join());
    ok('…the first file is not counted: one count for the two presses', usage(s) === Math.ceil(Bb.length * 4 / 3), `${usage(s)}`);
    ok('…and only the second file\'s pieces are read', s.fs.st.pieceReads === 3, String(s.fs.st.pieceReads));
    void readsA;
  }
  { // PL1: a refused count is counted on the next try (never marked counted before it is written)
    const s = newShared(); putFile(s.fs, 'x', BIG); s.fs.st.denyCountOnce = true;
    const tab = makeTab(src, s); register(tab, 'x', BIG);
    const c1 = await code(tab.api.songFileLoad('x'));
    const c2 = await code(tab.api.songFileLoad('x'));
    ok('a count refused once: the next press counts it (not marked counted before the write)', c1 === 'clock' && c2 === 'resolved' && usage(s) === cost, `${c1} ${c2} ${usage(s)}`);
  }
  { // an unfinished upload is not remembered as broken: once it is ready, the same page loads it
    const s = newShared(); putFile(s.fs, 'x', BIG); s.fs.docs.get('songFiles/x').state = 'uploading';
    const tab = makeTab(src, s); register(tab, 'x', BIG);
    const c1 = await code(tab.api.songFileLoad('x'));
    s.fs.docs.get('songFiles/x').state = 'ready';
    const c2 = await code(tab.api.songFileLoad('x'));
    ok('an unfinished upload says not ready; once it is ready the same page loads it', c1 === 'notready' && c2 === 'resolved', `${c1} ${c2}`);
  }
  { // m1: a page that found the stored file broken still plays a good device copy
    const s = newShared(); putFile(s.fs, 'x', BIG);
    const p = s.fs.docs.get('songFiles/x/pieces/1'); const good = p.data; const c = new Uint8Array(p.data.u8); c[3] ^= 1; p.data = new FakeBytes(c);
    const tab = makeTab(src, s); register(tab, 'x', BIG);
    const c1 = await code(tab.api.songFileLoad('x'));
    s.idb.stores.set('x', { id: 'x', sha256: sha(BIG), bytes: BIG.length, blob: new Blob([BIG]), savedAt: 2 });   // another tab stored a good copy
    p.data = good;
    const r0 = s.fs.st.reads;
    const c2 = await code(tab.api.songFileLoad('x'));
    ok('broken in this page, then a good copy on the device: it plays the copy with no read', c1 === 'notready' && c2 === 'resolved' && s.fs.st.reads === r0, `${c1} ${c2} ${s.fs.st.reads - r0}`);
  }
  { // two cards, one song: the second card's wait takes over; the load goes on for it, and only it starts
    const s = newShared(); putFile(s.fs, 'x', BIG);
    const tab = makeTab(src, s); register(tab, 'x', BIG);
    const hA = makeEl('snip'), hB = makeEl('snip'); let rA = 0, rB = 0;
    tab.api.songFileWaitThen(hA, 'private:x', () => rA++);
    tab.api.songFileWaitThen(hB, 'private:x', () => rB++);
    await until(() => tab.api.songFileNeedsLoad('private:x'));
    await tick(); await tick();
    ok('two cards, one song: the load goes on for the second card, and only the second card starts', rA === 0 && rB === 1 && usage(s) === cost, `${rA} ${rB} ${usage(s)}`);
  }
  { // PC2: a failed wait puts the button back to Play
    const s = newShared(); putFile(s.fs, 'x', BIG); s.fs.st.deny = true;
    const tab = makeTab(src, s); register(tab, 'x', BIG);
    const h = makeEl('snip'); let ui = '';
    tab.api.songFileWaitThen(h, 'private:x', () => {}, { wait: () => { ui += 'w'; }, done: () => { ui += 'd'; } });
    await until(() => tab.api.songFileWaitingFor(h));
    ok('a failed wait puts the button back (Stop, then Play)', ui === 'wd', ui);
  }

  say('== another tab holds the device store open (IndexedDB "blocked")');
  /* plant-a-fault 33147bfb56 (2026-11-14): with no answer to 'blocked' the page sat on "Loading the song… 0%" until
     the time limit (5 s on the site; 1.5 s here, so the case cannot pass by waiting it out). */
  { const s = newShared({ openBlocked: true }); putFile(s.fs, 'x', BIG);
    const tab = makeTab(src, s, { idbWaitMs: 1500 }); register(tab, 'x', BIG);
    const t0 = Date.now();
    const url = await tab.api.songFileLoad('x');
    const ms = Date.now() - t0;
    ok('a blocked device store: the song still plays, from Firestore', /^blob:/.test(url) && sha(await blobBytes(tab.urls[0])) === sha(BIG));
    ok('…at once, not after the time limit', ms < 750, ms + ' ms');
  }

  say('== a full device');
  { const s = newShared(); s.idb.st.full = true; putFile(s.fs, 'x', BIG);
    const tab = makeTab(src, s); register(tab, 'x', BIG);
    const url = await tab.api.songFileLoad('x');
    ok('a full device still plays the song this time', /^blob:/.test(url) && sha(await blobBytes(tab.urls[0])) === sha(BIG));
    await tick(); await tick();
    ok('…keeps nothing', !s.idb.stores.get('x') && s.idb.st.puts === 1, String(s.idb.st.puts));
    const r0 = s.fs.st.pieceReads;
    const next = makeTab(src, s); register(next, 'x', BIG);
    await next.api.songFileLoad('x');
    ok('…and the next page downloads it again', s.fs.st.pieceReads === r0 + 3);
    ok('…and the page remembers the device is full (sfQuotaHit)', tab.api.quotaHit() === true);
  }
  { const s = newShared(); putFile(s.fs, 'x', BIG);
    const tab = makeTab(src, s); register(tab, 'x', BIG);
    await tab.api.songFileLoad('x');
    ok('a device with room: sfQuotaHit stays false', tab.api.quotaHit() === false);
  }

  say('== clear the saved songs (the song help pop-up, app/songhelp.js)');
  { const s = newShared(); putFile(s.fs, 'x', BIG);
    const tab = makeTab(src, s); register(tab, 'x', BIG);
    await tab.api.songFileLoad('x');
    await tick(); await tick();
    ok('a song is kept on the device first', !!s.idb.stores.get('x'));
    const cleared = await tab.api.songFilesClearDevice();
    await tick(); await tick();
    ok('songFilesClearDevice answers true and empties the store', cleared === true && s.idb.stores.size === 0 && s.idb.st.clears === 1, `${cleared} ${s.idb.stores.size}`);
    const r0 = s.fs.st.pieceReads;
    const next = makeTab(src, s); register(next, 'x', BIG);
    await next.api.songFileLoad('x');
    ok('…and the next page downloads the song again', s.fs.st.pieceReads === r0 + 3, String(s.fs.st.pieceReads - r0));
    const s2 = newShared({ openError: true });
    const t2 = makeTab(src, s2);
    let r = 'threw';
    try { r = await Promise.race([t2.api.songFilesClearDevice(), new Promise(res => setTimeout(() => res('hung'), 400))]); } catch (e) {}
    ok('with no IndexedDB it answers false and does not throw', r === false, String(r));
  }

  say('== two tabs, one song');
  { const s = newShared(); putFile(s.fs, 'x', BIG);
    const a = makeTab(src, s), b = makeTab(src, s); register(a, 'x', BIG); register(b, 'x', BIG);
    const [ua, ub] = await Promise.all([a.api.songFileLoad('x'), b.api.songFileLoad('x')]);
    ok('both tabs get the song', /^blob:/.test(ua) && /^blob:/.test(ub));
    ok('one download (3 piece reads)', s.fs.st.pieceReads === 3, String(s.fs.st.pieceReads));
    ok('one count', usage(s) === cost, String(usage(s)));
    const s2 = newShared(); putFile(s2.fs, 'x', BIG);
    const c = makeTab(src, s2); register(c, 'x', BIG);
    const p1 = [], p2 = [];
    const [u1, u2] = await Promise.all([c.api.songFileLoad('x', f => p1.push(f)), c.api.songFileLoad('x', f => p2.push(f))]);
    ok('two asks in one page share one download', u1 === u2 && s2.fs.st.pieceReads === 3 && usage(s2) === cost);
    ok('…and both see the progress', p1.length === 3 && p2.length === 3);
  }

  say('== the monthly limit');
  { const at = async (start, want) => {
      const s = newShared(); putFile(s.fs, 'x', BIG);
      const tab = makeTab(src, s); register(tab, 'x', BIG);
      s.fs.docs.set('songFilesUsage/' + tab.api.songFileMonth(), { bytes: start });
      const c = await code(tab.api.songFileLoad('x'));
      return { c, s, start };
    };
    const L = 6 * 2 ** 30;
    const okRun = await at(L - cost, 'resolved');
    ok('exactly at the limit: allowed', okRun.c === 'resolved', okRun.c);
    ok('…and counted up to the limit', usage(okRun.s) === L);
    const over = await at(L - cost + 1, 'limit');
    ok('one byte over: limit', over.c === 'limit', over.c);
    ok('…nothing read', over.s.fs.st.pieceReads === 0);
    ok('…nothing counted', usage(over.s) === L - cost + 1);
    const s = newShared(); putFile(s.fs, 'x', BIG);
    const tab = makeTab(src, s); register(tab, 'x', BIG);
    s.fs.docs.set('songFilesUsage/' + tab.api.songFileMonth(Date.now() - 40 * 86400000), { bytes: L });
    ok('last month\'s full count does not block this month', await code(tab.api.songFileLoad('x')) === 'resolved');
  }

  say('== the card waiting for its song');
  { const s = newShared(); putFile(s.fs, 'x', BIG);
    const tab = makeTab(src, s); register(tab, 'x', BIG);
    const host = makeEl('snip'); host.appendChild(makeEl('snip-controls'));
    let runs = 0;
    LINE_LOG.length = 0;
    tab.api.songFileWaitThen(host, 'private:x', () => runs++);
    while (tab.api.songFileNeedsLoad('private:x') && runs === 0) await tick();
    await tick(); await tick();
    const texts = LINE_LOG.slice();
    ok('the line starts at "sf.loading" 0%', texts[0] === 'sf.loading{"pct":0}', texts[0]);
    ok('…and a screen reader announces it (role="status")', host.querySelector('.sf-line').getAttribute('role') === 'status', String(host.querySelector('.sf-line').getAttribute('role')));
    ok('…and rises with the pieces', texts.some(x => { const m = /"pct":(\d+)/.exec(x); return m && +m[1] > 0 && +m[1] < 99; }), JSON.stringify(texts));
    ok('restart runs once when the song is here', runs === 1, String(runs));
    ok('the line is cleared', host.querySelector('.sf-line').text === '');

    /* The first Slower / Guitar of a private song mid-song (pcRetrack, app/cards.js, RUN): it starts again at the section
       PLAYING, not the one Play began on (site review 2026-12-21, CARDS-1), and at the looped one with Loop this part on. */
    { const CARDS = readFileSync(join(ROOT, 'app/cards.js'), 'utf8'), m = /\nfunction pcRetrack\(root\)\{[\s\S]*?\n\}\n/.exec(CARDS);
      const ask = st => { const root = { dataset: { slow: '1', guitar: '' } }, started = [];
        const c = vm.createContext({ pcState: Object.assign(st, { root }), songFileRedoWait: () => false, snippetSrc: () => 'private:slow', songFileNeedsLoad: () => true, pcStop: () => { c.pcState = null; },
          pcWaitUi: () => ({}), songFileWaitThen: (r, src2, fn) => fn(), pcStart: (r, si) => started.push(si), pcLoopNowSec: s0 => s0.now });
        if (m) vm.runInContext(m[0] + ';pcRetrack(pcState.root)', c);
        return started.join(); };
      ok('a speed change that has to load its file starts again at the section playing', ask({ L: {}, loopFrom: 0, loopSi: -1, now: 3 }) === '3', ask({ L: {}, loopFrom: 0, loopSi: -1, now: 3 }));
      ok('…and at the looped section with Loop this part on', ask({ L: {}, loopFrom: 0, loopSi: 2, now: 3 }) === '2'); }

    const s2 = newShared(); putFile(s2.fs, 'y', BIG);
    const tab2 = makeTab(src, s2); register(tab2, 'y', BIG);
    const h2 = makeEl('snip'); let r2 = 0;
    tab2.api.songFileWaitThen(h2, 'private:y', () => r2++);
    await tick();
    tab2.api.songFileCancelWait();
    ok('a stop clears the line at once', h2.querySelector('.sf-line').text === '');
    await until(() => tab2.api.songFileNeedsLoad('private:y'));
    ok('…and the load it was waiting for ends: nothing counted, not every piece read (review round 2, m6)', usage(s2) === 0 && s2.fs.st.pieceReads < 3, `${usage(s2)} ${s2.fs.st.pieceReads}`);
    await tick(); await tick();
    ok('…and the song does not start by itself when it arrives', r2 === 0);

    /* The console's projector tab hidden while a whole-song card's song loads (app/activities-list.js, review A2 R2-5):
       the wait ends like a stop, but its file goes on loading for the next press. */
    const s6 = newShared(); putFile(s6.fs, 'k', BIG);
    const tab6 = makeTab(src, s6); register(tab6, 'k', BIG);
    const h6 = makeEl('pc'); h6.appendChild(makeEl('pc-status')); let r6 = 0, done6 = 0;
    tab6.api.songFileWaitThen(h6, 'private:k', () => r6++, { done: () => done6++ });
    await tick();
    tab6.api.songFileStopWaitKeepLoading(h => h === h6);
    ok('kept loading (a hidden console tab): the wait ends at once, its line cleared and its button back, as on a stop', !tab6.api.songFileWaitingFor(h6) && h6.querySelector('.pc-status').text === '' && done6 === 1, `${tab6.api.songFileWaitingFor(h6)} "${h6.querySelector('.pc-status').text}" ${done6}`);
    await until(() => tab6.api.songFileNeedsLoad('private:k'));
    await tick(); await tick();
    ok('…but its file goes on loading (every piece read, counted once), and nothing starts by itself', !tab6.api.songFileNeedsLoad('private:k') && s6.fs.st.pieceReads === 3 && usage(s6) === cost && r6 === 0, `${s6.fs.st.pieceReads} ${usage(s6)} ${r6}`);
    const s7 = newShared(); putFile(s7.fs, 'k', BIG);
    const tab7 = makeTab(src, s7); register(tab7, 'k', BIG);
    const h7 = makeEl('snip'); let r7 = 0;
    tab7.api.songFileWaitThen(h7, 'private:k', () => r7++);
    tab7.api.songFileStopWaitKeepLoading(() => false);
    ok('…a wait keep() turns down is left as it was (the stop after it ends it and its load)', tab7.api.songFileWaitingFor(h7));
    tab7.api.songFileCancelWait();
    await until(() => tab7.api.songFileNeedsLoad('private:k'));
    await tick(); await tick();
    ok('…and that load then ends unread and uncounted, as before', usage(s7) === 0 && s7.fs.st.pieceReads < 3 && r7 === 0, `${usage(s7)} ${s7.fs.st.pieceReads} ${r7}`);

    const s3 = newShared(); putFile(s3.fs, 'z', BIG); putFile(s3.fs, 'w', BIG);
    const tab3 = makeTab(src, s3); register(tab3, 'z', BIG); register(tab3, 'w', BIG);
    const hA = makeEl('snip'), hB = makeEl('snip'); let rA = 0, rB = 0;
    tab3.api.songFileWaitThen(hA, 'private:z', () => rA++);
    tab3.api.songFileWaitThen(hB, 'private:w', () => rB++);
    await until(() => tab3.api.songFileNeedsLoad('private:w'));
    await tick(); await tick();
    ok('a second card\'s wait cancels the first\'s restart', rA === 0 && rB === 1, `${rA} ${rB}`);

    const s4 = newShared(); putFile(s4.fs, 'q', BIG);
    const tab4 = makeTab(src, s4); register(tab4, 'q', BIG);
    s4.fs.docs.set('songFilesUsage/' + tab4.api.songFileMonth(), { bytes: 6 * 2 ** 30 });
    const h4 = makeEl('pc'); const status = makeEl('pc-status'); h4.appendChild(status); let r4 = 0;
    tab4.api.songFileWaitThen(h4, 'private:q', () => r4++);
    for (let i = 0; i < 50; i++) await tick();
    ok('a practice card shows the limit line in its own status line', status.text === 'sf.limit' && r4 === 0, status.text);
    const helpLog = [];
    const tab5 = makeTab(src, s4, { helpLog }); register(tab5, 'q', BIG);
    const h5 = makeEl('pc'); h5.appendChild(makeEl('pc-status'));
    tab5.api.songFileWaitThen(h5, 'private:q', () => {});
    for (let i = 0; i < 50; i++) await tick();
    ok('a failed wait hands its code to songLoadFailed once (the song help pop-up decides)', helpLog.length === 1 && helpLog[0] === 'limit', JSON.stringify(helpLog));
    /* Every Firestore error code (FirestoreErrorCode, firebase 10.12.2: 16) is not this Chromebook's: a coded error never
       hands 'failed' to the song help (the one code that opens the pop-up, which sends a class to empty Downloads).
       The ones with no line of their own are 'server': "press play again later" (sf.server; reviews R1-3, R2-5). */
    const FS_CODES = { 'cancelled': ['cancelled', 'sf.failed'], 'unknown': ['server', 'sf.server'], 'invalid-argument': ['server', 'sf.server'],
      'deadline-exceeded': ['server', 'sf.server'], 'not-found': ['server', 'sf.server'], 'already-exists': ['server', 'sf.server'],
      'permission-denied': ['denied', 'sf.notAllowed'], 'resource-exhausted': ['server', 'sf.server'], 'failed-precondition': ['server', 'sf.server'],
      'aborted': ['server', 'sf.server'], 'out-of-range': ['server', 'sf.server'], 'unimplemented': ['server', 'sf.server'],
      'internal': ['server', 'sf.server'], 'unavailable': ['offline', 'sf.offline'], 'data-loss': ['server', 'sf.server'],
      'unauthenticated': ['denied', 'sf.notAllowed'] };
    const waitFail = async setup => {
      const s6 = newShared(); putFile(s6.fs, 'v', BIG); setup(s6.fs.st);
      const log6 = [];
      const tab6 = makeTab(src, s6, { helpLog: log6 }); register(tab6, 'v', BIG);
      const h6 = makeEl('pc'); const st6 = makeEl('pc-status'); h6.appendChild(st6);
      tab6.api.songFileWaitThen(h6, 'private:v', () => {});
      await until(() => !log6.length);
      return { line: st6.text, log: log6, quota: tab6.api.quotaHit() };
    };
    for (const [fc, [code, line]] of Object.entries(FS_CODES)) {
      const r = await waitFail(st => { st.serverErr = fc; });
      ok(`Firestore says ${fc}: the card's ${line} line, and '${code}' (never 'failed') to the song help`, r.line === line && JSON.stringify(r.log) === JSON.stringify([code]), `${r.line} ${JSON.stringify(r.log)}`);
    }
    /* A failure on this side, with no Firestore code, is still 'failed': the card's "in a minute" line, and the song
       help opens its pop-up (review R2-2: a 'failed' read as 'server' would never show the pop-up). */
    const DEVICE = [
      ['a TypeError (no code)', () => new TypeError('x is not a function'), false],
      ['an IndexedDB UnknownError (a DOMException, numeric code 0)', () => Object.assign(new Error('Internal error'), { name: 'UnknownError', code: 0 }), false],
      ['a QuotaExceededError (a DOMException, numeric code 22)', () => Object.assign(new Error('full'), { name: 'QuotaExceededError', code: 22 }), true],
    ];
    for (const [label, make, quota] of DEVICE) {
      const r = await waitFail(st => { st.pieceThrow = make; });
      ok(`a device-side failure, ${label}: the sf.failed line and 'failed' to the song help (the pop-up)${quota ? ', the full device remembered' : ''}`, r.line === 'sf.failed' && JSON.stringify(r.log) === '["failed"]' && r.quota === quota, `${r.line} ${JSON.stringify(r.log)} quota ${r.quota}`);
    }
    const keys = [...Object.values(tab4.api.SONG_FILE_LINE_KEYS), 'journey.sfSignIn', 'journey.sfReload'];   // the Journey pages' own lines (songFileShow)
    const missingKeys = [...new Set(keys)].filter(k => !new RegExp(`'${k.replace('.', '\\.')}':\\s*\\{ en: '[^']+',\\s*(\\n\\s*)?es: '[^']+'`).test(I18N));
    ok(`every line the loader can show has English and Spanish in i18n.js (${new Set(keys).size} keys)`, missingKeys.length === 0, missingKeys.join(', '));
  }
  return { pass, fail, red };
}

/* Each break: [name, old text, new text]. The old text must occur exactly once in app/songfiles.js. */
const BREAKS = [
  /* The chord sheets of private songs (2026-11-18): a .pdf in the store, read as bytes. */
  ['S1: every file is typed audio/mpeg', "{ type: songFileType(entry) }", "{ type: 'audio/mpeg' }"],
  ['S2: the bytes skip the sign-in rule (a loaded copy handed out after a sign-out)', "async function songFileLoadBytes(id){\n  await songFileLoad(id);", "async function songFileLoadBytes(id){\n  if(sfBlobs.has(id)) return new Uint8Array(await sfBlobs.get(id).arrayBuffer());\n  await songFileLoad(id);"],
  ['S3: a built sheet taken off the list keeps its bytes', "      sfBlobs.delete(id);\n", ''],
  ['S4: every call hands out the same buffer', "  return new Uint8Array(await b.arrayBuffer());", "  return b.__u8 || (b.__u8 = new Uint8Array(await b.arrayBuffer()));"],
  /* Song builder Part a2 (2026-11-14): the built songs' audio entries. */
  ['B1: the loader ignores built entries', "  const entry = songFileEntry(id);\n  if(!entry) return Promise.reject(", "  const entry = SONG_FILES[id];\n  if(!entry) return Promise.reject("],
  ['B2: a built entry wins over the list', "  if(Object.prototype.hasOwnProperty.call(SONG_FILES, id)) return SONG_FILES[id];\n  return Object.prototype", "  if(Object.prototype.hasOwnProperty.call(sfBuilt, id)) return sfBuilt[id];\n  return Object.prototype"],
  ['B3: a song taken off the list keeps its loaded copy', "    if(sfUrls.has(id) && (!now || now.sha256 !== was.sha256 || now.bytes !== was.bytes)){", "    if(sfUrls.has(id) && now && (now.sha256 !== was.sha256 || now.bytes !== was.bytes)){"],
  /* Review round 2 (2026-11-14): the reviewer's plants that the round-1 sim missed, and the round-2 fixes. */
  ['G1: a guest counts like a student', "  if(sfIsGuest(songFileHost().user)) return null;\n", ''],
  ['G5: a guest skips the read and the limit as well', "  const ref = db.collection('songFilesUsage').doc(songFileMonth());\n  let snap;", "  const ref = db.collection('songFilesUsage').doc(songFileMonth());\n  if(sfIsGuest(songFileHost().user)) return null;\n  let snap;"],
  ['G6: a guest\'s skipped count is remembered as counted', "      if((await songFileCount(db, songFileCost(entry.bytes))) !== null) sfCounted.add(key);", "      await songFileCount(db, songFileCost(entry.bytes)); sfCounted.add(key);"],
  ['G7: a guest\'s refused count read is let through as a free download', "  try { snap = await ref.get(); }\n  catch(e){ if(e && e.code === 'permission-denied' && sfIsGuest(songFileHost().user)) throw songFileErr('clock'); throw e; }", "  try { snap = await ref.get(); }\n  catch(e){ if(e && e.code === 'permission-denied' && sfIsGuest(songFileHost().user)) snap = { exists: false }; else throw e; }"],
  ['G8: a refused count read is a clock line for a student too', "e.code === 'permission-denied' && sfIsGuest(songFileHost().user)) throw songFileErr('clock')", "e.code === 'permission-denied') throw songFileErr('clock')"],
  ['G9: any failed count read of a guest is a clock line (offline too)', "e.code === 'permission-denied' && sfIsGuest(songFileHost().user)) throw songFileErr('clock')", "sfIsGuest(songFileHost().user)) throw songFileErr('clock')"],
  ['G2: a Journey page never asks its host user whether it is a guest', "  return !!(user && user.isAnonymous === true);", "  return false;"],
  ['G3: the class site never asks isGuestUser()', "  if(typeof isGuestUser === 'function') return isGuestUser();\n", ''],
  ['G4: every signed-in user is a guest', "  return !!(user && user.isAnonymous === true);", "  return !!user;"],
  ['PL1: marked counted before the count is written', "      if((await songFileCount(db, songFileCost(entry.bytes))) !== null) sfCounted.add(key);", "      sfCounted.add(key);\n      await songFileCount(db, songFileCost(entry.bytes));"],
  ['PC2: a failed wait leaves the button on Stop', "    if(!mine()) return;\n    end();\n    const code", "    if(!mine()) return;\n    sfWait = null;\n    const code"],
  ['PL4: an unfinished upload remembered as broken', "      throw songFileErr('missing', h ? 'the stored file is not the one on the list' : 'not uploaded');", "      { sfBroken.set(key, 'notready'); throw songFileErr('missing', h ? 'the stored file is not the one on the list' : 'not uploaded'); }"],
  ['m1: the broken-file memory checked before the device copy', "  let blob = await fromCopy();\n  if(blob) return blob;", "  if(sfBroken.has(key)) throw songFileErr('notready', 'x');\n  let blob = await fromCopy();\n  if(blob) return blob;"],
  ['m6: a load nobody waits for still counts (both checks before the count gone)', "    if(again) return again;\n    if(gone()) throw songFileErr('cancelled');", "    if(again) return again;", "    if(gone()) throw songFileErr('cancelled');\n    if(!sfCounted.has(key)){", "    if(!sfCounted.has(key)){"],
  ['m6: a cancelled wait does not let its load go', "  if(w.load && w.load.release) w.load.release();", ''],
  ['R2-5: a kept wait lets its load go (the hidden console tab cancels the download)', "  songFileLoad(w.id).catch(() => {});\n", ''],
  ['R2-5: a kept wait is not ended (the song starts by itself later)', "  if(!w || !keep(w.host)) return;\n  songFileLoad(w.id).catch(() => {});\n  songFileCancelWait();", "  if(!w || !keep(w.host)) return;\n  songFileLoad(w.id).catch(() => {});"],
  ['m6: a change during the load is not redone', "  const r = sfWait.restart;\n  songFileCancelWait();\n  r();\n  return true;", "  return false;"],
  /* Review round 1 (2026-11-14): the reviewer's five loader plants L1-L5, the restart plant C1, and the fixes. */
  ['L1: a device copy\'s size is not checked (and not re-hashed, which now covers it)', "rec.blob && rec.blob.size === entry.bytes", "rec.blob", "      if(sha !== entry.sha256) return null;\n", ''],
  ['L2: a failed load is never tried again', ".finally(() => { if(sfInflight.get(id) === j) sfInflight.delete(id); });", ".then(u => { sfInflight.delete(id); return u; });"],
  ['L3: unavailable is not read as offline', "if(c === 'unavailable') return 'offline';", ''],
  ['R1-3: Firestore\'s own failures read as failed (the pop-up sends a class to empty Downloads)', "  if(SF_SERVER_CODES.includes(c)) return 'server';\n", ''],
  ['R2-5: one of Firestore\'s other codes (aborted) read as failed', "'failed-precondition', 'aborted', ", "'failed-precondition', "],
  ['R2-2: a device-side failure read as server (the pop-up never opens)', "  return 'failed';\n}\n/* With one lock", "  return 'server';\n}\n/* With one lock"],
  ['R2-6b: a failure on Firestore\'s side says "in a minute" (sf.failed)', "failed: 'sf.failed', server: 'sf.server' };", "failed: 'sf.failed', server: 'sf.failed' };"],
  ['L4: an IndexedDB open error, with no time limit, hangs', "    setTimeout(() => end(null), SONG_FILES_IDB_WAIT_MS);\n", ''],
  ['L4b: the open error handler gone and no time limit', "    req.onerror = () => end(null);       // private window, blocked storage: no copy, the song still plays this time\n", "    req.onerror = null;\n", "    setTimeout(() => end(null), SONG_FILES_IDB_WAIT_MS);\n", ''],
  ['L5: a junk copy kept when the connection drops mid-download', "    try { bytes = await songFileReadPieces(db, id, entry, progress, gone); }", "    try { bytes = await songFileReadPieces(db, id, entry, progress, gone); }\n    catch(e){ if(e && e.code === 'unavailable') await sfCopyPut({ id, sha256: entry.sha256, bytes: entry.bytes, blob: new Blob([new Uint8Array(entry.bytes)]), savedAt: 0 }); throw e; }\n    try {}"],
  ['C1: the restart does not ask whether the card is still shown', "    if(songFileHostShown(host)) restart();", "    restart();"],
  ['B1: closing a fold does not cancel a wait inside it', "  if(sfWait && el && typeof el.contains === 'function' && el.contains(sfWait.host)) songFileCancelWait();", ''],
  ['B1: a closed fold counts as shown', "host.closest('details:not([open]), [hidden], [inert]')", "host.closest('[data-never]')"],
  ['A2: a broken file is read and counted again', "  if(sfBroken.has(key)) throw songFileErr('notready', 'broken earlier in this page');\n", ''],
  ['A2: a retry is counted again', "    if(!sfCounted.has(key)){", "    if(true){"],
  ['m4: a device copy is not re-hashed', "      if(sha !== entry.sha256) return null;\n", ''],
  ['m5: no time limit on a hung lock', "      const opts = (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) ? { signal: AbortSignal.timeout(SONG_FILES_LOCK_WAIT_MS) } : {};", "      const opts = {};"],
  ['m6: a refused count reads as not allowed', "catch(e){ if(e && e.code === 'permission-denied') throw songFileErr('clock'); throw e; }", "catch(e){ throw e; }"],
  ['B4: a cancelled wait leaves the button on Stop', "  songFileShow(w.host, '');\n  if(w.ui && w.ui.done) try { w.ui.done(); } catch(e) {}", "  songFileShow(w.host, '');"],
  ['APP-CORE-5: a late IndexedDB connection is left open', "else if(conn){ try { conn.close(); } catch(e) {} }", ''],
  ['APP-CORE-5: the other readers go on after a missing piece', "      while(next < n && !failed){", "      while(next < n){", "        if(failed) return;", "        if(false) return;"],
  ['R2-3: a piece on its way when another reader gave up still reports progress', "        if(failed) return;", ''],
  ['plant-a-fault 33147bfb56: a "blocked" open is not answered', "    req.onblocked = () => end(null);\n", ''],
  ['plant-a-fault 6eb5c43dc5: the loading line is not announced', "    el.setAttribute('role', 'status');\n", ''],
  ['the SHA-256 is not checked', "if(sha !== expect.sha256) throw songFileErr('bad', 'the SHA-256 is not the list\\'s');", ''],
  /* No break drops the piece-length check: a piece of the wrong length also changes the whole file's SHA-256, which
     the next check refuses ('one wrong byte' and 'a piece of the wrong length' above), so that mutant only names the
     fault later. */
  ['a piece\'s index is not checked', "if(d.i !== k || !bytes || bytes.length !== want)", "if(!bytes || bytes.length !== want)"],
  /* No break skips a missing piece: the hole then fails the SHA-256 check, and both end on the same "not ready" line. */
  ['pieces placed in arrival order, not by index', "out.set(bytes, k * SONG_FILE_PIECE);", "out.set(bytes, Math.min(got, expect.bytes - bytes.length));"],
  ['the limit is not checked', "if(used + cost > SONG_FILES_MONTH_LIMIT) throw songFileErr('limit');", ''],
  ['the limit lets one byte over', "if(used + cost > SONG_FILES_MONTH_LIMIT)", "if(used + cost > SONG_FILES_MONTH_LIMIT + 1)"],
  ['nothing is counted', "await ref.set({ bytes: firebase.firestore.FieldValue.increment(cost) }, { merge: true });", ''],
  ['counted at the raw size', "return Math.ceil(bytes * 4 / 3);", "return bytes;"],
  ['the device copy is not used', "    if(!sfCopyOk(rec, entry)) return null;", "    return null;"],
  ['a copy of another version is used (label not compared, not re-hashed)', "rec.sha256 === entry.sha256 && ", '', "      if(sha !== entry.sha256) return null;\n", ''],
  ['no lock between tabs', "return navigator.locks.request('gc-song-file:' + id, opts, fn)", "return Promise.resolve().then(fn)"],
  ['the copy is not looked at again under the lock', "const again = await fromCopy();", "const again = null;"],
  ['no sharing of one load in a page', "let job = sfInflight.get(id);", "let job = null;"],
  ['a file still uploading is read', "h.state !== 'ready' || ", ''],
  ['the stored SHA-256 is not compared with the list', "|| h.sha256 !== entry.sha256 ", ''],
  ['signed out is not refused', "if(!songFileHost().user) return Promise.reject(songFileErr('signin'));", ''],
  ['offline is not noticed before reading', "if(typeof navigator !== 'undefined' && navigator.onLine === false) throw songFileErr('offline');", ''],
  ['a full device fails the song', "    } catch(e) { if(e && e.name === 'QuotaExceededError') sfQuotaHit = true; }\n    return b;", "    } catch(e) { throw e; }\n    return b;"],
  /* The song help pop-up (2026-11-25). */
  ['H1: a full device is not remembered', "    } catch(e) { if(e && e.name === 'QuotaExceededError') sfQuotaHit = true; }\n    return b;", "    } catch(e) {}\n    return b;"],
  ['H2: the clear empties nothing', "db ? sfIdbDo('readwrite', s => s.clear()).then(() => true) : false", "db ? true : false"],
  ['H3: the clear claims success with no IndexedDB', "db ? sfIdbDo('readwrite', s => s.clear()).then(() => true) : false", "db ? sfIdbDo('readwrite', s => s.clear()).then(() => true) : true"],
  ['H4: a failed wait never asks for the song help', "    if(typeof songLoadFailed === 'function') songLoadFailed(code);\n", ''],
  ['the month is local time, not UTC', "return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0');", "return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 2).padStart(2, '0');"],
  ['a stop does not cancel the restart', "  const w = sfWait;\n  sfWait = null;", "  const w = sfWait;"],
  ['the restart runs for a card no longer waiting', "  w.load.then(() => {\n    if(!mine()) return;", "  w.load.then(() => {"],
  ['the loading line never shows the %', "{ pct: Math.max(0, Math.min(99, Math.floor((frac || 0) * 100))) }", "{ pct: 0 }"],
  ['denied reads as failed', "if(c === 'permission-denied' || c === 'unauthenticated') return 'denied';", ''],
  ['a sign-out still hands out the loaded copy', "return (id && sfUrls.has(id) && songFileHost().user) ? sfUrls.get(id) : src;", "return (id && sfUrls.has(id)) ? sfUrls.get(id) : src;"],
  ['the page\'s own host is ignored (a Journey page asks currentUser and ensureDb, which it has not)', "  if(h) return { user: h.user() || null, db: () => h.db() };\n", ''],
  ['the page\'s host user is read once and kept (a sign-out on the page still hands out the copy)', "  if(h) return { user: h.user() || null, db: () => h.db() };", "  if(h) return (songFileHost.k = songFileHost.k || { user: h.user() || null, db: () => h.db() });"],
  ['a public path is mapped', "return (id && sfUrls.has(id) && songFileHost().user) ? sfUrls.get(id) : src;", "return (id && sfUrls.has(id) && songFileHost().user) ? sfUrls.get(id) : String(src);"],
];

const real = await suite(SRC, false);
console.log(`\nsong-files-sim: ${real.pass + real.fail} cases, ${real.fail} failed`);
let missed = 0;
if (process.argv.includes('--breaks')) {
  console.log('\n== broken copies of app/songfiles.js (each must turn at least one case red)');
  for (const [name, ...pairs] of BREAKS) {
    let broken = SRC, bad = '';
    for (let i = 0; i < pairs.length; i += 2) {
      const n = broken.split(pairs[i]).length - 1;
      if (n !== 1) { bad = `the text to break is found ${n} times (must be 1): ${JSON.stringify(pairs[i].slice(0, 60))}`; break; }
      broken = broken.replace(pairs[i], () => pairs[i + 1]);
    }
    if (bad) { console.log(`  ✗ ${name}: ${bad}`); missed++; continue; }
    let r;
    try { r = await suite(broken, true); } catch (e) { r = { fail: 1, red: ['threw: ' + String(e.message || e).slice(0, 100)] }; }
    if (r.fail) console.log(`  ✓ caught: ${name} — ${r.red.slice(0, 2).join(' | ')}`);
    else { console.log(`  ✗ NOT caught: ${name}`); missed++; }
  }
  console.log(`\n${missed ? '✗' : '✓'} ${BREAKS.length - missed} of ${BREAKS.length} breaks caught`);
}
process.exit(real.fail || missed ? 1 : 0);
