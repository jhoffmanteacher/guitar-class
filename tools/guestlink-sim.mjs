#!/usr/bin/env node
/* Guest link box (teacher-guestlink.js), Node only, no browser: the real part is loaded into a vm against a fake
   Firestore (latency, transactions, the rules' shape for config/guest) and two consoles share one fake server.

     node tools/guestlink-sim.mjs [--file <path to a changed copy of teacher-guestlink.js>]

   Scenarios (each prints ok / FAIL):
   - two consoles: a STALE tab (read before the other console made a new code, or turned the link off) must not bring
     back the revoked code or reopen the link, whichever button it presses (a write reads the server fresh);
   - the Off line promises a kept end date only while it is still ahead;
   - a write that landed and whose read-back fails keeps its note and link; a read that began before a write and fails
     after it does not show an error either;
   - an ended link says plainly that a new end date or No end date opens it again;
   - a year past 9998 is refused with its own note (no write, no "check your connection"); the date box has a max;
   - a typed, unsaved day stays in the box across another click's write;
   - every write is exactly on, code (32 hex), until (Timestamp or null), changedAt (server time), no merge option;
   - the fake transaction versions the doc and runs again on a conflict (a write that loses a race re-reads and re-judges);
   - a read that is out BEFORE or DURING a write (served before the commit, answering after it) and a read whose
     failure meets the read-back's failure must not paint the old doc or an error over what the write left;
   - Copy reads the doc from the server first and copies the current link (or says the link is off);
   - the words: anyone who has the link can open it; an open page is shut out when it next loads. */
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
process.env.TZ = 'America/Los_Angeles';
const args = process.argv.slice(2);
const fileOpt = args.indexOf('--file') >= 0 ? args[args.indexOf('--file') + 1] : null;
const SRC = readFileSync(fileOpt || resolve(dirname(fileURLToPath(import.meta.url)), '..', 'teacher-guestlink.js'), 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MAX_MS = 253402300800000;

/* ver counts commits: a transaction that read an older ver than the server holds at commit time conflicts and runs again
   (as the web SDK does). readLag = how long an answer takes AFTER the server served it; commitLag = the commit's own delay;
   interfere = a function that runs once, just before a transaction's commit (another console writing in that window);
   failReads = how many plain (non-transaction) reads fail; retries counts the transaction re-runs. */
const makeServer = () => ({ doc: null, ver: 0, writes: [], denied: false, failSet: false, failReads: 0, readLag: 0, commitLag: 2, interfere: null, retries: 0 });
function makeConsole(server) {
  const block = { id: 't-guest-block', innerHTML: '', dataset: {}, addEventListener() {} };
  const dateBox = { value: '' };
  const Timestamp = { fromDate: d => { const ms = d.getTime(); if (!isFinite(ms) || ms >= MAX_MS) throw new RangeError('Timestamp seconds out of range'); return { __ts: ms, toMillis() { return this.__ts; } }; } };
  const apply = (d, o) => {
    const ok = Object.keys(d).sort().join(',') === 'changedAt,code,on,until' && typeof d.on === 'boolean' && /^[0-9a-f]{32}$/.test(d.code)
      && (d.until === null || (d.until && typeof d.until.toMillis === 'function')) && d.changedAt && d.changedAt.__server;
    if (!ok || o) { server.writes.push({ bad: true, d, o }); throw { code: 'permission-denied' }; }
    server.doc = { ...d, changedAt: { __ts: Date.now() } };
    server.ver++;
    server.writes.push({ on: d.on, code: d.code, until: d.until && d.until.toMillis() });
  };
  const ref = {
    /* A plain read is served at once (the doc as it is NOW) and answers readLag later, like a slow network. */
    get: async o => {
      await sleep(2);
      const tx = !!(o && o.tx), fail = !tx && server.failReads > 0;
      if (fail) server.failReads--;
      const d = server.doc && { ...server.doc }, ver = server.ver;
      if (!tx) await sleep(server.readLag);
      if (fail) throw { code: 'unavailable' };
      if (server.denied) throw { code: 'permission-denied' };
      return { exists: !!d, data: () => d && { ...d }, __ver: ver };
    },
  };
  const db = {
    runTransaction: async fn => {
      for (let attempt = 0; attempt < 5; attempt++) {
        let readVer = null, buf = null;
        await fn({ get: async r => { const snap = await r.get({ tx: true }); readVer = snap.__ver; return snap; }, set: (r, d, o) => { buf = { d, o }; } });
        await sleep(server.commitLag);
        if (server.interfere) { const f = server.interfere; server.interfere = null; f(); }
        if (server.ver !== readVer) { server.retries++; continue; }
        if (server.failSet) throw { code: 'unavailable' };
        if (buf) apply(buf.d, buf.o);
        return;
      }
      throw { code: 'aborted' };
    },
    collection: () => ({ doc: () => ref }),
  };
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const ctx = {
    console: { warn() {}, log() {} }, Date, Math, Uint8Array, Array, Object, String, RegExp, Promise, setTimeout, crypto: globalThis.crypto,
    location: { origin: 'https://example.github.io', pathname: '/guitar-class/index.html', search: '?teacher=true', hash: '#x' },
    navigator: { clipboard: { writeText: async t => { ctx.__copied = t; } } },
    document: { getElementById: id => id === 't-guest-block' ? block : id === 't-guest-until' ? dateBox : null, querySelector: () => null, execCommand: () => false },
    confirm: () => true, teacherView: 'manage', escAttr: esc, escHtml: esc, db, ensureDb: async () => db,
    firebase: { firestore: { Timestamp, FieldValue: { serverTimestamp: () => ({ __server: true }) } } },
  };
  vm.createContext(ctx);
  vm.runInContext(SRC + '\n;this.__get = () => ({ teacherGuest, teacherGuestErr, teacherGuestNote, teacherGuestDraft, teacherGuestBusy }); this.__age = () => { teacherGuestAt = 0; };', ctx);
  ctx.__block = block; ctx.__date = dateBox;
  ctx.__html = () => block.innerHTML;
  ctx.__text = () => block.innerHTML.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  return ctx;
}
const day = off => { const d = new Date(Date.now() + off * 86400000), p = n => (n < 10 ? '0' : '') + n; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };

let n = 0; const fails = [];
const expect = (name, ok, extra) => { n++; if (!ok) fails.push(name + (extra ? ' :: ' + extra : '')); console.log((ok ? '  ok   ' : '  FAIL ') + name + (ok ? '' : ' :: ' + extra)); };

// 1-3. A stale second console must never undo the first one's revoke.
{
  const s = makeServer(), A = makeConsole(s), B = makeConsole(s);
  await A.teacherGuestLoad(); A.teacherGuestTurn(true); await sleep(40);
  const code1 = s.doc.code;
  await B.teacherGuestLoad(); B.teacherGuestPaint();
  A.teacherGuestNewLink(); await sleep(40);
  const code2 = s.doc.code;
  B.teacherGuestTurn(false); await sleep(40); B.teacherGuestTurn(true); await sleep(60);
  expect('stale tab: off then on keeps the new code', s.doc.code === code2 && s.doc.code !== code1, 'server code ' + s.doc.code.slice(0, 6) + ' (revoked ' + code1.slice(0, 6) + ')');
}
{
  const s = makeServer(), A = makeConsole(s), B = makeConsole(s);
  await A.teacherGuestLoad(); A.teacherGuestTurn(true); await sleep(40);
  const code1 = s.doc.code;
  await B.teacherGuestLoad();
  A.teacherGuestNewLink(); await sleep(40);
  const code2 = s.doc.code;
  B.__date.value = day(5); B.teacherGuestSetEnd(); await sleep(60);
  expect('stale tab: Set end date keeps the new code', s.doc.code === code2 && s.doc.code !== code1 && s.doc.until !== null, 'server code ' + s.doc.code.slice(0, 6));
}
{
  const s = makeServer(), A = makeConsole(s), B = makeConsole(s);
  await A.teacherGuestLoad(); A.teacherGuestTurn(true); await sleep(40);
  await B.teacherGuestLoad();
  A.teacherGuestTurn(false); await sleep(40);
  B.teacherGuestClearEnd(); await sleep(60);
  expect('stale tab: No end date does not turn a link that was turned off back on', s.doc.on === false, 'server on=' + s.doc.on);
  expect('stale tab: its note says the link is off', /link is off/.test(B.__get().teacherGuestNote), B.__get().teacherGuestNote);
}
// 4. The Off line.
{
  const s = makeServer(); const A = makeConsole(s);
  s.doc = { on: false, code: 'ab'.repeat(16), until: { toMillis: () => Date.now() - 3 * 86400000 } };
  await A.teacherGuestLoad(); A.teacherGuestPaint();
  expect('Off with a passed end date does not promise to keep it', /Off\./.test(A.__text()) && !/is kept/.test(A.__text()), A.__text().slice(0, 300));
  s.doc = { on: false, code: 'ab'.repeat(16), until: { toMillis: () => Date.now() + 3 * 86400000 } };
  A.teacherGuestRefresh(); await sleep(40);
  expect('Off with a future end date keeps it (and Turn on does)', /is kept for when you turn it on/.test(A.__text()));
  A.teacherGuestTurn(true); await sleep(60);
  expect('Turn on keeps the future end date', s.doc.on === true && s.doc.until && s.doc.until.toMillis() > Date.now());
}
// 5. Read-back failures after a landed write.
{
  const s = makeServer(); const A = makeConsole(s); await A.teacherGuestLoad();
  A.teacherGuestTurn(true); await sleep(4); s.denied = true; await sleep(60);
  const g = A.__get();
  expect('write landed, read-back refused: no error line, note and link stay', g.teacherGuestErr === '' && /Turned on\. Copy the link/.test(A.__text()) && /data-guest-link/.test(A.__html()), 'err=' + g.teacherGuestErr + ' text=' + A.__text().slice(0, 200));
  expect('write landed, read-back refused: buttons still work', !/disabled[^>]*data-guest-turn|data-guest-turn[^>]*disabled/.test(A.__html()));
}
{
  const s = makeServer(); const A = makeConsole(s); await A.teacherGuestLoad();
  const p = A.teacherGuestLoad();             // a read starts before the write ...
  s.failReads = 1; A.teacherGuestTurn(true);  // ... the write starts; the read fails after it began
  await sleep(80);
  expect('a read that began before a write and fails after it sets no error', A.__get().teacherGuestErr === '' && /Turned on\. Copy the link/.test(A.__text()), 'err=' + A.__get().teacherGuestErr + ' text=' + A.__text().slice(0, 200));
  void p;
}
{
  const s = makeServer(); const A = makeConsole(s); await A.teacherGuestLoad();
  s.denied = true; A.teacherGuestRefresh(); await sleep(40);
  expect('a plain refused read still shows the rules line', A.__get().teacherGuestErr === 'denied' && /needs the new rules pasted/.test(A.__text()), A.__text().slice(0, 200));
}
// 6. Ended.
{
  const s = makeServer(); const A = makeConsole(s);
  s.doc = { on: true, code: 'ab'.repeat(16), until: { toMillis: () => Date.now() - 86400000 } };
  await A.teacherGuestLoad(); A.teacherGuestPaint();
  expect('Ended says a new end date or No end date opens it again', /Ended .*Setting a new end date or pressing No end date opens it again/.test(A.__text()) && /data-guest-state="ended"/.test(A.__html()), A.__text().slice(0, 300));
  A.teacherGuestClearEnd(); await sleep(60);
  expect('Ended + No end date opens it (unchanged behaviour)', s.doc.on === true && s.doc.until === null);
}
// 7. Year 9999.
{
  const s = makeServer(); const A = makeConsole(s); await A.teacherGuestLoad(); A.teacherGuestPaint();
  expect('the date box has a max', /data-guest-until max="9998-12-31"/.test(A.__html()), A.__html().slice(-400));
  for (const t of ['9999-12-31', '9999-01-01']) {
    A.__date.value = t; A.teacherGuestSetEnd(); await sleep(30);
    expect('typed ' + t + ' is refused plainly', s.writes.length === 0 && A.__get().teacherGuestNote === 'Pick a date before the year 9999.', s.writes.length + ' writes; note ' + A.__get().teacherGuestNote);
  }
  A.__date.value = '9998-12-31'; A.teacherGuestSetEnd(); await sleep(60);
  expect('9998-12-31 is written', s.writes.length === 1 && s.writes[0].until > 0, JSON.stringify(s.writes));
}
// 8. A typed, unsaved day survives another click's write.
{
  const s = makeServer(); const A = makeConsole(s); await A.teacherGuestLoad(); A.teacherGuestPaint();
  const typed = day(9);
  A.__date.value = typed;
  // the page's input listener sets the draft; the box's listener is not bound in this harness, so do what it does
  vm.runInContext('teacherGuestDraft = ' + JSON.stringify(typed), A);
  A.teacherGuestTurn(true); await sleep(60);
  expect('typed day stays in the box after Turn on', A.__get().teacherGuestDraft === typed && A.__html().indexOf('value="' + typed + '"') >= 0, 'draft ' + A.__get().teacherGuestDraft);
  A.teacherGuestSetEnd(); await sleep(60);
  expect('Set end date saves it and the box shows the saved day', s.doc.until && A.__get().teacherGuestDraft === null && A.__html().indexOf('value="' + typed + '"') >= 0);
}
// 9. Shape and the double click.
{
  const s = makeServer(); const A = makeConsole(s); await A.teacherGuestLoad();
  A.teacherGuestTurn(true); A.teacherGuestTurn(true); A.teacherGuestClearEnd(); await sleep(80);
  expect('4 clicks in one go: 1 write, none of the wrong shape', s.writes.length === 1 && !s.writes.some(w => w.bad), JSON.stringify(s.writes.map(w => w.bad ? 'bad' : 'ok')));
}
// 10. A transaction that conflicts runs again on the fresh doc (the fake transaction versions the doc and retries).
{
  const s = makeServer(), A = makeConsole(s), B = makeConsole(s);
  await A.teacherGuestLoad(); A.teacherGuestTurn(true); await sleep(40);
  await B.teacherGuestLoad();
  const other = 'cd'.repeat(16);
  s.interfere = () => { s.doc = { on: true, code: other, until: null, changedAt: { __ts: 1 } }; s.ver++; };      // another console makes a new link in B's commit window
  B.teacherGuestTurn(false); await sleep(80);
  expect('a conflicting write runs again once, and keeps the other console\'s new code', s.retries === 1 && s.doc.code === other && s.doc.on === false, `retries ${s.retries}, on=${s.doc.on}, code ${s.doc.code.slice(0, 6)}`);
}
{
  const s = makeServer(), A = makeConsole(s);
  s.doc = { on: false, code: 'ab'.repeat(16), until: { toMillis: () => Date.now() - 86400000 } };
  await A.teacherGuestLoad();
  s.interfere = () => { s.doc = { on: false, code: 'ab'.repeat(16), until: null, changedAt: { __ts: 1 } }; s.ver++; };   // the passed end date is cleared elsewhere, mid-write
  A.teacherGuestTurn(true); await sleep(80);
  expect('a retried Turn on judges the end date again: its note is the one for the fresh doc', s.retries === 1 && s.doc.on === true && /^Turned on\. Copy the link/.test(A.__get().teacherGuestNote), `retries ${s.retries}, note ${A.__get().teacherGuestNote}`);
}
// 11. A read that is out while a write runs must not paint the doc from before it (served before the commit, answers after).
const shownOf = c => ({ kind: (c.__html().match(/data-guest-state="(\w+)"/) || [])[1], code: (c.__html().match(/guest=([0-9a-f]{32})/) || [])[1] });
for (const when of ['before', 'during']) for (const click of ['new', 'off', 'on']) {
  const s = makeServer(), A = makeConsole(s); await A.teacherGuestLoad();
  A.teacherGuestTurn(true); await sleep(40);
  if (click === 'on') { A.teacherGuestTurn(false); await sleep(40); }
  A.teacherGuestPaint();
  const old = s.doc.code;
  s.readLag = 70; s.commitLag = 30;
  A.__age();
  if (when === 'before') { A.teacherGuestMount(); await sleep(1); }
  if (click === 'new') A.teacherGuestNewLink(); else A.teacherGuestTurn(click === 'on');
  if (when === 'during') { await sleep(2); A.__age(); A.teacherGuestMount(); }
  await sleep(300);
  const sh = shownOf(A), want = s.doc.on ? 'live' : 'off';
  expect(`a read out ${when} a write (${click}): the screen shows what the write left`, sh.kind === want && (!s.doc.on || sh.code === s.doc.code) && (click !== 'new' || s.doc.code !== old), `server on=${s.doc.on} code ${s.doc.code.slice(0, 6)}; screen ${sh.kind} ${(sh.code || '').slice(0, 6)}`);
}
// 12. The early read AND the write's read-back both fail: no error line over a write that landed.
{
  const s = makeServer(), A = makeConsole(s); await A.teacherGuestLoad(); A.teacherGuestPaint();
  A.__age(); A.teacherGuestMount();
  s.failReads = 2; A.teacherGuestTurn(true); await sleep(150);
  expect('an early read and the read-back both fail: still no error line, the written state stays', A.__get().teacherGuestErr === '' && shownOf(A).kind === 'live', `err=${A.__get().teacherGuestErr} screen ${shownOf(A).kind}`);
}
// 13. Copy reads the doc from the server first.
{
  const s = makeServer(), A = makeConsole(s), B = makeConsole(s);
  await A.teacherGuestLoad(); A.teacherGuestTurn(true); await sleep(40);
  await B.teacherGuestLoad(); B.teacherGuestPaint();
  const code1 = s.doc.code;
  A.teacherGuestNewLink(); await sleep(40);
  await B.teacherGuestCopy();
  expect('Copy on a stale tab copies the CURRENT link and says it changed', B.__copied === 'https://example.github.io/guitar-class/?guest=' + s.doc.code && s.doc.code !== code1 && /had changed/.test(B.__get().teacherGuestNote), `copied ${String(B.__copied).slice(-34)}; note ${B.__get().teacherGuestNote}`);
  await B.teacherGuestCopy();
  expect('Copy on an up-to-date tab says plainly "Link copied."', B.__get().teacherGuestNote === 'Link copied.', B.__get().teacherGuestNote);
  A.teacherGuestTurn(false); await sleep(40);
  B.__copied = null; await B.teacherGuestCopy();
  expect('Copy after another console turned the link off copies nothing and says so', B.__copied == null && /not on any more/.test(B.__get().teacherGuestNote), `copied ${B.__copied}; note ${B.__get().teacherGuestNote}`);
}
// 14. The words promise only what is true.
{
  const s = makeServer(), A = makeConsole(s); await A.teacherGuestLoad(); A.teacherGuestPaint();
  expect('the intro says anyone who has the link can open it, forwarded or not', /Anyone who has the link can open it, including people it is forwarded to\./.test(A.__text()) && !/Only people you send/.test(A.__text()), A.__text().slice(0, 300));
  A.teacherGuestTurn(true); await sleep(40); A.teacherGuestTurn(false); await sleep(40);
  expect('Turn off says a page that is already open is shut out when it next loads', /no longer opens; a page that is already open is shut out when it next loads/.test(A.__get().teacherGuestNote) && !/stops working now/.test(A.__get().teacherGuestNote), A.__get().teacherGuestNote);
  A.teacherGuestTurn(true); await sleep(40); A.teacherGuestNewLink(); await sleep(40);
  expect('Make a new link says old links stop working the next time a page loads', /Old links stop working the next time a page loads/.test(A.__get().teacherGuestNote) && !/locked out/.test(A.__get().teacherGuestNote), A.__get().teacherGuestNote);
}
console.log(fails.length ? `\nguestlink-sim: ${fails.length} of ${n} FAILED\n` + fails.join('\n') : `\nguestlink-sim: ${n} of ${n} ok`);
process.exit(fails.length ? 1 : 0);
