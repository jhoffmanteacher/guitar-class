#!/usr/bin/env node
/* sheet-edit-smoke.mjs — Manage → Lyric sheets (teacher-sheets.js) and TEXT SHEETS (app/sheet-text.js), 2026-12-07,
   in headless Chrome against a STUB Firestore (the stub of tools/manage-layout-smoke.mjs; made-up students only, never
   signs in, never reads live data).

     node tools/sheet-edit-smoke.mjs                 run it, print each check
     node tools/sheet-edit-smoke.mjs --shots <dir>   also save screenshots at 1366x657
     node tools/sheet-edit-smoke.mjs --chrome <path> Chrome binary (or CHROME=...)

   What it proves:
     LIST     the section lists every sheet a card draws (teacherSheetUses), once, each "The original pdf".
     SEEDS    every sheet in sheets/ opened in the editor: its pdf read as text (teacherSheetSeed), made into a text sheet
              (sheetTextPdf), FOLLOWS every card that uses it, in each chord set (the judge: pcSheetFits). The private
              sheet (not in the repo) cannot be read here: the editor says so and stays usable.
     TEXT     a sheet typed from a card's own chord changes ([section] + one chord line a lap) follows that card,
              loose (ca-77) and one-name-per-change (ca-30's Lyrics view; the card ca-44 until 2026-12-13); its chord tokens read back from the pdf are the text box's,
              in order (teacherSheetTextToks = model.toks, name by name).
     EDITS    on ca-60's sheet: a chord renamed is a ✗ naming the text box's line, Save off; Undo is ✓ again; a lyric
              word changed is ✓ and Save writes sheetEdits/house-of-the-rising-sun = { v, url, text, editedAt } and
              nothing else; the list says "Your edit"; a card's model (pcSheetModel) then draws the edit (its text has
              the new word, its key is the edit's) with the same chord names; "Use the original pdf" deletes it and the
              model is the pdf's again.
     STALE    a stored edit that no longer follows its card: the list says so, and the card draws the pdf with the dot.
     QUICK    a keystroke, Back and another sheet inside the check's pause: the other sheet is not stuck.
     LOOK     no sideways scroll at 1366x657 on the list and the editor; no page error.
   Exit 0 when every check passes. At most two headless-Chrome runs at a time (tools/chrome-wall.mjs). */
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir, platform } from 'node:os';
import { join, extname, normalize, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';
import { WALL_FLAGS, wallWatch, browserSlot } from './chrome-wall.mjs';

const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const ROOT = resolve(opt('--root') || join(dirname(fileURLToPath(import.meta.url)), '..'));
const SHOTS = opt('--shots');
const MEASURE = args.includes('--measure');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
function findChrome(){
  const given = opt('--chrome') || process.env.CHROME;
  if (given) return given;
  const c = platform() === 'darwin' ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium'] : ['/usr/bin/google-chrome', '/usr/bin/chromium'];
  return c.find(p => existsSync(p));
}
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); s.on('error', rej); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
function serve(dir){
  const srv = createServer((req, res) => {
    let p = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]);
    if (p.endsWith('/')) p += 'index.html';
    if (p === '/sw.js'){ res.writeHead(404); res.end(); return; }
    const f = normalize(join(dir, p));
    if (!f.startsWith(dir) || !existsSync(f) || !statSync(f).isFile()){ res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[extname(f).toLowerCase()] || 'application/octet-stream' });
    res.end(readFileSync(f));
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r({ srv, port: srv.address().port })));
}
/* The wall (tools/chrome-wall.mjs): set once Chrome is up; every tab is watched before its first navigation. */
let wall = null;
async function openPage(port){
  const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  if (wall) await wall.page(t.id);
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pending = new Map(); const handlers = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)){ const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } else if (m.method) handlers.forEach(h => h(m.method, m.params)); };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJs = async expression => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || JSON.stringify(r.exceptionDetails)); return r.result.value; };
  return { send, evalJs, on: h => handlers.push(h), close: async () => { try { ws.close(); } catch {} } };
}
const NOISE = /firebase|firestore|googleapis|gstatic|google\.com|youtube|ytimg|net::ERR|Failed to fetch|ERR_|auth\/|identitytoolkit|favicon|Content Security|websocket|WebChannel|offline|Could not reach|NotAllowedError|play\(\) request|AbortError|NotSupportedError|sw\.js|ServiceWorker/i;

/* The page-side stub. Every name is made up. Students 0..29; 24 on @seq.org, 6 not (3 of them allowed). */
const STUB = String.raw`(() => {
  const DEL = { __del: true };
  const store = new Map(); window.__store = store; window.__writes = [];
  const allow = {};
  for (let i = 0; i < 30; i++){
    const u = 'test-uid-' + String(i).padStart(2, '0');
    const outside = i % 5 === 4;
    if (outside && i < 15) allow[u] = true;
    store.set('progress/' + u, { name: 'Test ' + i + ' Student', email: 'test' + i + (outside ? '@example.test' : '@seq.org'), period: ['4', '7', 'CAS'][i % 3], migrations: { swap45: true },
      completed: { 'm1w1-b-sec0-0': true }, skills: { 'm1w1-s1': 'gotit' }, classActivities: {}, games: {}, caSteps: {} });
  }
  store.set('accessRequests/test-req-1', { name: 'Test Request 1', email: 'req1@example.test', status: 'asked' });
  store.set('accessRequests/test-req-2', { name: 'Test Request 2', email: 'req2@example.test', status: 'asked' });
  store.set('config/access', { allow });
  store.set('config/class', { configVersion: 3, gamesEnabled: true, paused: { 'test-uid-02': true }, archived: { 'test-uid-29': true } });
  const clone = v => v === undefined ? v : JSON.parse(JSON.stringify(v));
  const merge = (dst, src) => { Object.keys(src).forEach(k => { const v = src[k];
    if (v && v.__del) delete dst[k];
    else if (k.includes('.')) { const [a, b] = k.split('.'); dst[a] = dst[a] || {}; if (v && v.__del) delete dst[a][b]; else dst[a][b] = clone(v); }
    else if (v && typeof v === 'object' && !Array.isArray(v)) { if (!dst[k] || typeof dst[k] !== 'object' || Array.isArray(dst[k])) dst[k] = {}; merge(dst[k], v); }
    else dst[k] = clone(v); }); return dst; };
  const snapOf = p => ({ exists: store.has(p), data: () => clone(store.get(p)), id: p.split('/').pop(), ref: docRef(p) });
  function docRef(p){ return { path: p, id: p.split('/').pop(), get: async () => snapOf(p),
    set: async (d, o) => { window.__writes.push('set ' + p); store.set(p, o && o.merge ? merge(clone(store.get(p) || {}), d) : merge({}, d)); },
    update: async d => { window.__writes.push('update ' + p); store.set(p, merge(clone(store.get(p) || {}), d)); },
    delete: async () => { window.__writes.push('delete ' + p); store.delete(p); }, collection: n => colRef(p + '/' + n) }; }
  function colRef(p, filters, after){ filters = filters || [];
    const q = { doc: id => docRef(p + '/' + id), orderBy: () => q, limit: () => q, where: (f, op, v) => colRef(p, filters.concat([[f, op, v]]), after),
      startAfter: d => colRef(p, filters, d && d.id),
      get: async () => { const docs = [...store.keys()].filter(k => k.startsWith(p + '/') && k.slice(p.length + 1).indexOf('/') < 0).sort()
        .filter(k => after == null || k.split('/').pop() > after).filter(k => filters.every(([f, op, v]) => {
        const x = f === '__name__' ? k.split('/').pop() : (store.get(k) || {})[f]; return op === '==' ? x === v : op === '>=' ? x >= v : op === '<=' ? x <= v : false; })).map(snapOf);
        return { docs, empty: !docs.length, size: docs.length, forEach: f => docs.forEach(f) }; } }; return q; }
  const fdb = { collection: n => colRef(n),
    batch: () => { const ops = []; return { delete: r => ops.push(r), commit: async () => { for (const r of ops) await r.delete(); } }; },
    runTransaction: async fn => fn({ get: r => r.get(), set: (r, d, o) => r.set(d, o), update: (r, d) => r.update(d) }) };
  window.db = fdb; try { db = fdb; } catch (e) {}
  window.ensureDb = async () => fdb; try { ensureDb = window.ensureDb; } catch (e) {}
  window.firebase = window.firebase || {};
  firebase.firestore = Object.assign(firebase.firestore || {}, { FieldValue: { serverTimestamp: () => 'ts', delete: () => DEL, increment: n => n }, FieldPath: { documentId: () => '__name__' } });
  window.confirm = () => true; window.alert = m => { window.__alerts = (window.__alerts || []).concat(String(m)); };
  return store.size;
})()`;


async function main(){
  const chrome = findChrome();
  if (!chrome){ console.error('sheet-edit-smoke: no Chrome found (pass --chrome or set CHROME)'); process.exit(2); }
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const { srv, port } = await serve(ROOT);
  await browserSlot('sheet-edit-smoke');
  const prof = mkdtempSync(join(tmpdir(), 'gc-sheet-edit-chrome-'));
  const cdp = await freePort();
  const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${cdp}`, `--user-data-dir=${prof}`, '--no-first-run', '--disable-gpu', ...WALL_FLAGS, 'about:blank'], { stdio: 'ignore' });
  let pass = 0, fail = 0;
  const ok = (c, line) => { console.log((c ? '  ✓ ' : '  ✗ ') + line); c ? pass++ : fail++; return c; };
  let page;
  try {
    for (let i = 0; i < 80; i++){ try { await fetch(`http://127.0.0.1:${cdp}/json/version`); break; } catch { await sleep(250); } }
    wall = await wallWatch(cdp, 'sheet-edit-smoke');
    page = await openPage(cdp);
    const errs = [];
    page.on((m, p) => { if (m === 'Runtime.exceptionThrown'){ const d = p.exceptionDetails; errs.push((d.exception && d.exception.description) || d.text); } if (m === 'Runtime.consoleAPICalled' && p.type === 'error') errs.push(p.args.map(a => a.value || a.description || '').join(' ')); });
    await page.send('Runtime.enable'); await page.send('Page.enable');
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
    const js = e => page.evalJs(e);
    const shot = async (name) => { if (!SHOTS) return; const r = await page.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(SHOTS, name + '.png'), Buffer.from(r.data, 'base64')); };
    const waitFor = async (expr, ms = 8000) => { for (let t = 0; t < ms; t += 100){ if (await js(expr).catch(() => false)) return true; await sleep(100); } return false; };
    await page.send('Page.navigate', { url: `http://127.0.0.1:${port}/index.html?teacher=true` });
    await waitFor(`typeof ensureTeacherJs === 'function' && typeof CLASS_ACTIVITIES !== 'undefined'`, 15000);
    await js(`(() => { try { localStorage.clear(); } catch (e) {} return true; })()`);
    await js(`ensureTeacherJs()`); await waitFor(`typeof showTeacherApp === 'function' && typeof teacherSheetsMount === 'function'`);
    await js(STUB);
    await js(`showTeacherApp({ uid: 'stub-teacher', email: TEACHER_EMAIL, displayName: 'Teacher' }).catch(e => { window.__showErr = e.message; })`);
    await waitFor(`allStudentsRaw.length === 30`);
    /* The site's own host for the edit's read (songFileHost: currentUser, and ensureDb(), a promise), never a stand-in. */
    await js(`currentUser = { uid: 'stub-teacher', email: TEACHER_EMAIL }; delete window.SONG_FILE_HOST; true`);
    await js(`teacherManageOpen('sheets')`);
    ok(await waitFor(`!!document.querySelector('#t-sheets-block table') && !tsh.reading`), 'Manage → Lyric sheets draws its list');
    const urls = await js(`[...teacherSheetUses().keys()]`);
    const rows = await js(`[...document.querySelectorAll('#t-sheets-block [data-tsh-act="open"]')].map(b => b.dataset.tshUrl)`);
    ok(urls.length >= 6 && JSON.stringify(rows) === JSON.stringify(urls), `the list has one row per sheet a card draws: ${rows.length} of ${urls.length}`);
    ok(await js(`[...document.querySelectorAll('#t-sheets-block tbody tr')].every(r => /The original pdf/.test(r.textContent))`), 'every row says "The original pdf" (no edit stored)');
    ok(await js(`document.documentElement.scrollWidth <= document.documentElement.clientWidth`), 'the list: no sideways scroll at 1366x657');
    await shot('01-lyric-sheets-list-1366');

    const settle = `!tsh.seeding && !tsh.checking && tsh.res && tsh.res.text === tsh.text`;
    const open = async url => { await js(`teacherSheetOpen(${JSON.stringify(url)}); true`); return waitFor(settle, 20000); };
    console.log('seeds: each sheet in sheets/ read from its pdf and checked against its cards');
    let seeded = 0, pub = 0;
    for (const url of urls){
      if (url.indexOf('private:') === 0) continue;
      pub++;
      const done = await open(url);
      const r = await js(`({ ok: !!(tsh.res && tsh.res.ok), why: tsh.res && (tsh.res.why || tsh.res.refuse), cards: tsh.res && tsh.res.cards, names: tsh.res && tsh.res.names, lines: tsh.text.split('\\n').length, drift: !!(tsh.res && tsh.res.drift) })`);
      if (ok(done && r.ok && !r.drift, `${url}: ${r.lines} lines, ${r.names} chord names, follows ${(r.cards || []).join(', ')}${r.ok ? '' : ' — ' + r.why}`)) seeded++;
    }
    ok(seeded === pub && pub >= 5, `${seeded} of ${pub} sheets in sheets/ follow their cards from the text read off their pdf`);
    await open(urls.find(u => u.indexOf('house-of-the-rising-sun') >= 0));
    { // The read-in's words: runs a chord split are joined, gaps are one space, no page numbers or running heads.
      const t = await js(`tsh.text`);
      const bad = [/New Or leans/, /satis fied/, /Down {2,}in/, /^\s*\d+ \/ \d+\s*$/m, /Rising Sun · Traditional/].filter(re => re.test(t)).map(String);
      ok(!bad.length && (t.match(/New Orleans/g) || []).length === 4 && /satisfied/.test(t), `the Rising Sun read-in: 4 "New Orleans", "satisfied", no page numbers or running head${bad.length ? ' — found ' + bad.join(', ') : ''}`);
    }
    await open(urls.find(u => u.indexOf('the-cure') >= 0));
    ok(/that he _____ 'til/.test(await js(`tsh.text`)), 'the cure read-in: the blank "_____" sits in its line');
    await open(urls.find(u => u.indexOf('house-of-the-rising-sun') >= 0));
    ok(await js(`document.documentElement.scrollWidth <= document.documentElement.clientWidth`), 'the editor: no sideways scroll at 1366x657');
    ok(await js(`document.querySelector('[data-tsh-act="save"]').disabled && /Nothing to save yet/.test(document.querySelector('[data-tsh-side]').textContent)`), 'the pdf\'s text, untouched: Save is off ("Nothing to save yet")');
    await waitFor(`document.querySelectorAll('#t-sheets-block [data-tsh-preview] canvas').length > 0`, 8000);
    ok(await js(`document.querySelectorAll('#t-sheets-block [data-tsh-preview] canvas').length`) > 0, 'the preview draws the sheet');
    await shot('02-editor-follows-1366');

    console.log('quick moves');
    await js(`(() => { const ta = document.querySelector('#t-sheets-block [data-tsh-text]'); ta.value += ' x'; ta.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await js(`window.confirm = () => true; document.querySelector('[data-tsh-act="back"]').click(); teacherSheetOpen('sheets/the-cure.pdf'); true`);
    ok(await waitFor(settle + ` && tsh.sel === 'sheets/the-cure.pdf' && !document.querySelector('[data-tsh-text]').disabled`, 20000), 'a keystroke, then Back and another sheet before the check: the other sheet reads and checks (not stuck)');
    console.log('text typed from a card');
    const typed = await js(`(async () => {
      const out = {};
      for (const [id, url] of [['ca-77', 'private:ben-e-king-stand-by-me-lyrics-sheet'], ['ca-30', 'sheets/the-cure.pdf']]){
        const uses = (teacherSheetUses().get(url) || []).filter(u => u.a.id === id);
        const ly = teacherSheetLayouts(url, uses)[0];
        if (!ly){ out[id] = { err: 'no layout' }; continue; }
        const { tok, start } = pcSheetMap(ly.L), lines = ['# A made-up title'];
        ly.L.sections.forEach((S, si) => { for (let r = 0; r < S.reps; r++){
          const names = []; let last = -1;
          tok[si][r].forEach(n => { if (n !== last && n >= 0 && start[n] && start[n].si === si && start[n].rep === r) names.push(start[n].name); last = n; });
          lines.push('', '[' + String(S.s.label || 'Part').replace(/[\\[\\]]/g, '') + ']');
          if (names.length) lines.push(names.join('   '), 'la la la');
        } });
        const text = lines.join('\\n');
        const res = await teacherSheetJudge(url, text);
        const tt = teacherSheetTextToks(text).map(t => t.name).join(' ');
        out[id] = { ok: res.ok, why: res.why || res.refuse, same: !!res.model && tt === res.model.toks.map(t => t.name).join(' '), n: res.names };
      }
      return out; })()`);
    for (const [id, r] of Object.entries(typed)) ok(r.ok && r.same, `${id}: a sheet typed from its changes follows it (${r.n} names; the pdf's chord tokens are the text box's, in order)${r.ok ? '' : ' — ' + (r.why || r.err)}`);

    console.log('edits on House of the Rising Sun');
    const url = 'sheets/house-of-the-rising-sun.pdf';
    await open(url);
    const base = await js(`tsh.text`);
    const L = base.split('\n');
    const kinds = await js(`sheetTextLines(tsh.text).map(l => l.kind)`);
    const ci = L.findIndex((l, i) => i > 3 && kinds[i] === 'chords' && /\bAm\b/.test(l));
    const wi = L.findIndex((l, i) => kinds[i] === 'words' && i > 2);
    ok(ci > 0 && wi >= 0, `found a chord line (line ${ci + 1}) and a words line (line ${wi + 1})`);
    const set = async text => { await js(`(() => { const ta = document.querySelector('#t-sheets-block [data-tsh-text]'); ta.value = ${JSON.stringify(text)}; ta.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`); await sleep(50); return waitFor(settle, 15000); };
    const bad = L.slice(); bad[ci] = bad[ci].replace(/\bAm\b/, 'G');
    await set(bad.join('\n'));
    const v1 = await js(`({ ok: tsh.res.ok, line: tsh.res.line, why: tsh.res.why, save: document.querySelector('[data-tsh-act="save"]').disabled, btn: !!document.querySelector('[data-tsh-act="line"]') })`);
    ok(!v1.ok && v1.line === ci + 1 && v1.save && v1.btn, `a chord renamed on line ${ci + 1}: ✗ "${v1.why}" names line ${v1.line}; Save is off`);
    await js(`document.querySelector('[data-tsh-act="line"]').click(); true`);
    ok(await js(`(() => { const ta = document.querySelector('[data-tsh-text]'); return ta.value.slice(0, ta.selectionStart).split('\\n').length; })()`) === ci + 1, 'the Line button selects that line in the text box');
    await shot('03-editor-wrong-chord-1366');
    await js(`document.querySelector('[data-tsh-act="undo"]').click(); true`);
    await waitFor(settle, 15000);
    ok(await js(`tsh.res.ok && tsh.text === ${JSON.stringify(base)}`), 'Undo changes: back to the text read from the pdf, ✓');
    const good = L.slice(); good[wi] = good[wi] + ' Zebrafish';
    await set(good.join('\n'));
    ok(await js(`tsh.res.ok && !document.querySelector('[data-tsh-act="save"]').disabled`), 'a lyric word changed: ✓ and Save is on');
    const w0 = await js(`window.__writes.length`);
    await js(`document.querySelector('[data-tsh-act="save"]').click(); true`);
    await waitFor(`!tsh.busy && tsh.saved !== null`, 8000);
    const doc = await js(`window.__store.get('sheetEdits/house-of-the-rising-sun')`);
    const writes = await js(`window.__writes.slice(${w0})`);
    ok(JSON.stringify(writes) === JSON.stringify(['set sheetEdits/house-of-the-rising-sun']) && doc && Object.keys(doc).sort().join() === 'editedAt,text,url,v' && doc.v === 1 && doc.url === url && /Zebrafish/.test(doc.text), `Save writes one doc: ${JSON.stringify(writes)}, keys ${doc ? Object.keys(doc).sort().join(',') : 'none'}`);
    ok(await js(`document.querySelector('[data-tsh-act="save"]').disabled && !!document.querySelector('[data-tsh-act="original"]')`), 'after Save: nothing to save, "Use the original pdf" offered');
    await shot('04-editor-saved-1366');
    const model = async () => js(`(async () => { sheetEditForget(${JSON.stringify(url)}); const m = await pcSheetModel(${JSON.stringify(url)}); const words = []; for (const P of m.pages){ const tc = await P.page.getTextContent(); tc.items.forEach(i => words.push(i.str)); } return { names: m.toks.map(t => t.name).join(' '), zebra: words.join(' ').indexOf('Zebrafish') >= 0, edit: Object.keys(pcSheetModels).some(k => k.indexOf(${JSON.stringify(url)} + '#edit:') === 0) }; })()`);
    const m1 = await model();
    const pdfNames = await js(`(async () => { const m = await pcSheetRead(async () => ${JSON.stringify(url)}, false); return m.toks.map(t => t.name).join(' '); })()`);
    ok(m1.zebra && m1.edit && m1.names === pdfNames, `a card's sheet is now the edit (its words have the new one; ${m1.names.split(' ').length} chord names, the same as the pdf's)`);
    /* What a student sees: the card drawn from the edit, the dot on (the console's preview of ca-60 is the card). */
    await js(`setTeacherView('activities'); true`);
    await waitFor(`typeof teacherPickActivity === 'function' && !!document.querySelector('[data-ta-list]')`, 8000);
    await js(`teacherPickActivity('ca-60'); true`);
    const drew = await waitFor(`(() => { const p = document.querySelector('.pc-sheet-paper'); return !!(p && p._sheet && p._sheet.ok && p.querySelector('canvas')); })()`, 15000);
    const card = await js(`(() => { const p = document.querySelector('.pc-sheet-paper'); const key = Object.keys(pcSheetModels).find(k => k.indexOf('sheets/house-of-the-rising-sun.pdf#edit:') === 0); return { ok: !!(p && p._sheet && p._sheet.ok), hits: p ? p.querySelectorAll('.pc-sheet-hit').length : 0, dot: !!(p && p.querySelector('.pc-sheet-dot')), edit: !!key }; })()`);
    ok(drew && card.ok && card.edit && card.dot && card.hits === m1.names.split(' ').length, `ca-60's card draws the edit with the dot: ${card.hits} chord taps, dot ${card.dot ? 'on' : 'missing'}`);
    await js(`(() => { const p = document.querySelector('.pc-sheet-paper'); p.scrollIntoView({ block: 'start' }); return true; })()`);
    await sleep(300);
    await shot('04b-card-draws-the-edit-1366');
    await js(`teacherManageOpen('sheets'); true`);
    await waitFor(`!!document.querySelector('#t-sheets-block [data-tsh-act="back"]')`, 8000);
    await js(`document.querySelector('[data-tsh-act="back"]').click(); true`);
    await waitFor(`!!document.querySelector('#t-sheets-block table')`);
    ok(await js(`[...document.querySelectorAll('#t-sheets-block tbody tr')].filter(r => /Your edit/.test(r.textContent)).length`) === 1, 'the list: one row says "Your edit"');
    await shot('05-list-with-edit-1366');
    await open(url);
    ok(await js(`/Zebrafish/.test(tsh.text) && tsh.saved === tsh.text`), 'opened again: the stored edit, not the pdf');
    await js(`document.querySelector('[data-tsh-act="original"]').click(); true`);
    await waitFor(`!tsh.busy && tsh.saved === null && ${settle}`, 20000);
    ok(!(await js(`window.__store.has('sheetEdits/house-of-the-rising-sun')`)) && !(await js(`/Zebrafish/.test(tsh.text)`)), 'Use the original pdf: the edit is deleted, the editor is back on the pdf\'s text');
    const m2 = await model();
    ok(!m2.zebra, 'a card\'s sheet is the pdf again');
    console.log('an edit that no longer follows its card');
    await js(`window.__store.set('sheetEdits/house-of-the-rising-sun', { v: 1, url: ${JSON.stringify(url)}, text: '# Old\\n[Intro]\\nAm   G\\nwords', editedAt: 'ts' }); sheetEditForget(${JSON.stringify(url)}); true`);
    await js(`document.querySelector('[data-tsh-act="back"]') && document.querySelector('[data-tsh-act="back"]').click(); tsh.readAt = 0; teacherSheetsLoad(); true`);
    ok(await waitFor(`[...document.querySelectorAll('#t-sheets-block tbody tr')].some(r => /no longer follows ca-60/.test(r.textContent))`, 20000), 'the list: "✗ no longer follows ca-60 … students see the pdf"');
    await shot('06-list-stale-edit-1366');
    await js(`setTeacherView('activities'); true`);
    await waitFor(`!!document.querySelector('[data-ta-list]')`, 8000);
    await js(`activityDetailId = null; teacherPickActivity('ca-60'); true`);
    const fell = await waitFor(`(() => { const p = document.querySelector('.pc-sheet-paper'); return !!(p && p._sheet && p._sheet.ok && !p._sheet.model.edited); })()`, 15000);
    ok(fell, 'ca-60\'s card draws the pdf, dot on, when the stored edit does not follow it');
    await js(`window.__store.delete('sheetEdits/house-of-the-rising-sun'); sheetEditForget(${JSON.stringify(url)}); true`);
    const pageErrs = errs.filter(e => !NOISE.test(e));
    ok(!pageErrs.length, `no page errors${pageErrs.length ? ': ' + pageErrs.slice(0, 3).join(' | ') : ''}`);
  } catch (e) {
    ok(false, 'the run threw: ' + (e && e.stack || e));
  } finally {
    if (wall && await wall.finish(0)) fail++;
    if (page) await page.close();
    proc.kill('SIGTERM');
    srv.close();
    console.log(`sheet-edit-smoke: ${pass} passed, ${fail} failed`);
  }
  process.exit(fail ? 1 : 0);
}
main();
