/* quick-song-lyrics-walk.mjs — the words by listening in headless Chrome (quick songs stage 4, 2026-12-10), a walk that
   tools/quick-song-console-shots.mjs runs on its own server and Chrome (so the wall, tools/chrome-wall.mjs, watches
   every page, tab and Worker of it). Both pages: the console's Quick song page (teacher-quicksong-lyrics.js) and the
   words tab it opens, lyrics.html (its own CSP, its Worker made from a blob), and lyrics.html on its own.

   THE ENGINE IS A STAND-IN: the tool serves tools/lyrics-standin-engine.js at lyrics/engine.js (lyricsServe) and its
   scenario at __standin.json; the real engine needs huggingface.co, which no test reaches. Everything else is the
   site's own code: the console part, lyrics.html, lyrics/page.js (the decoding at 16 kHz, the quiet stretches, the
   Worker, the messages), lyrics/worker.js and lyrics/shape.js.

   WHAT IT CHECKS (each line ✓/✗), with a screenshot of each state at 1366x657 (w01…w12):
     the console: the block under the recording (button, Auto chosen); NO request for lyrics.html, lyrics/, the vendored
     library or any outside host before the press; the press opens the words tab (one), the job handed over (the page
     keeps its own bytes); while it works: the tab's "Getting the model (once): 412 of 1,603 MB" and "Listening: N%", the
     console's status line following it and its Cancel; the words into the EMPTY box, the chords guessed over them (2026-12-10) (the made-up credit, sound tag
     and "Thank you" left out), each line's start kept in page state; the tab: the words, "left out" listed, "Sent to
     the Quick song page"; the box with text: the question, "Under them"; Cancel in the console stops the tab;
     lyrics.html ON ITS OWN: before "Write the words" it has asked for its own four files (and its icon) and nothing else (choosing a
     file asks nothing); the words in Spanish (Auto); no WebGPU: the plain line; the download failing: the plain line;
     ITS POLICY: a request to another origin (localhost on the same port: not this site) refused by the page's CSP,
     and from a Worker made from a blob too (it runs under the page's policy); every request the walk saw went to
     127.0.0.1. Made-up words only. */
import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const J = JSON.stringify;
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* What the stand-in hears, in seconds of the samples handed over (the made-up song's silent first second already cut,
   all but half a second of it): made-up words, with junk Whisper makes up on music. */
const PIECES_EN = [
  { start: 0.6, end: 3.4, text: ' Rowing out on a made-up sea.' },
  { start: 3.6, end: 6.8, text: ' Every word is only a test for me.' },
  { start: 7.0, end: 8.0, text: ' [Music]' },
  { start: 12.4, end: 15.6, text: ' Sing it loud, it is not a real song.' },
  { start: 15.8, end: 18.9, text: ' Made up words to play along.' },
  { start: 21.0, end: 23.0, text: ' Thanks for watching!' },
  { start: 41.4, end: 42.4, text: ' Thank you.' },   // as the music ends (41 chords, a second each): made up
];
const WORDS_EN = 'Rowing out on a made-up sea\nEvery word is only a test for me\n\nSing it loud, it is not a real song\nMade up words to play along';
const PIECES_ES = [
  { start: 0.6, end: 3.6, text: ' ¿Dónde está la canción de prueba?' },
  { start: 3.8, end: 7.0, text: ' Mañana el sol saldrá otra vez.' },
  { start: 7.2, end: 9.0, text: ' Subtítulos realizados por la comunidad de Amara.org' },
];
const WORDS_ES = '¿Dónde está la canción de prueba?\nMañana el sol saldrá otra vez';
const CHART_SHORT = 'G      C\nA line I typed myself\nD      G\nAnd a second one';

export const STANDIN = { scenario: { gpu: true, fail: null, cached: false, totalMb: 1603, odds: [-2, -1.5, -3], pieces: PIECES_EN, hold: null } };
/* The tool's server asks this first: the stand-in engine at lyrics/engine.js, and its scenario. */
export function lyricsServe(path){
  if(path === '/lyrics/engine.js') return { type: 'text/javascript; charset=utf-8', body: readFileSync(join(ROOT, 'tools/lyrics-standin-engine.js')) };
  if(path === '/__standin.json') return { type: 'application/json', body: J(STANDIN.scenario) };
  return null;
}

/* A CDP connection to a target already open (the words tab), or to a new one. */
async function attach(cdp, targetId){
  const list = await (await fetch(`http://127.0.0.1:${cdp}/json/list`)).json();
  const t = list.find(x => x.id === targetId);
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pending = new Map(), handlers = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); if(m.id && pending.has(m.id)){ const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(J(m.error))) : res(m.result); } else if(m.method) handlers.forEach(h => h(m.method, m.params)); };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(J({ id: i, method, params })); });
  const js = async expression => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if(r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || J(r.exceptionDetails)); return r.result.value; };
  return { id: targetId, send, js, on: h => handlers.push(h), close: () => { try { ws.close(); } catch {} } };
}

export async function lyricsWalk(x){
  const { cdp, port, wall, page, js, click, typeInto, setFile, waitFor, shot, ok, scrollTo, idle, mp3, errs, NOISE } = x;
  const base = `http://127.0.0.1:${port}/`;
  const seen = [];
  const watchNet = (p, who) => p.on((m, q) => { if(m === 'Network.requestWillBeSent') seen.push({ who, url: q.request.url }); });
  const own = /\/(lyrics\.html|lyrics\/|vendor\/transformers|__standin)/;
  const tabs = [];
  const tabErrs = [];
  const watchErrs = (p, who) => p.on((m, q) => { if(m === 'Runtime.exceptionThrown'){ const d = q.exceptionDetails; tabErrs.push(who + ': ' + ((d.exception && d.exception.description) || d.text)); } });
  const wordsTarget = async () => { for(let i = 0; i < 60; i++){ const l = await (await fetch(`http://127.0.0.1:${cdp}/json/list`)).json(); const t = l.find(z => z.type === 'page' && /lyrics\.html#console/.test(z.url)); if(t) return t.id; await sleep(150); } return null; };
  const front = async p => { await p.send('Page.bringToFront').catch(() => {}); await sleep(150); };
  const tabShot = async (p, name) => { await front(p); await shot(name, p); };
  const consoleShot = async name => { await front(page); await shot(name); };

  /* ── the console ── */
  await page.send('Network.enable');
  watchNet(page, 'console');
  await js(`setTeacherView('songbuilder'); true`);
  await waitFor(`!!document.querySelector('.ta-list [data-sb-act="quick-new"]')`, 8000);
  await click('.ta-list [data-sb-act="quick-new"]');
  await waitFor(`!!document.querySelector('[data-tqs]') && !tqs.title`, 8000);
  await typeInto('[data-tqs-field="title"]', 'Words By Listening');
  ok(await js(`!document.querySelector('[data-tqs-words]')`), 'the words by listening: no recording, no button');
  await setFile('[data-tqs-mp3]', mp3.good); await idle(); await sleep(300);
  const blk = await js(`(() => { const b = document.querySelector('[data-tqs-words]'); if (!b) return null; const s = b.querySelector('[data-tqs-wordslang]'); return { btn: (b.querySelector('[data-sb-act="tqs-words-go"]') || {}).textContent, lang: s && s.value, opts: s ? [...s.options].map(o => o.textContent) : [], text: b.textContent }; })()`);
  ok(blk && blk.btn === 'Write the words by listening' && blk.lang === 'auto' && J(blk.opts) === J(['Auto', 'English', 'Spanish']) && /A first draft by listening/.test(blk.text) && /only the model is downloaded/.test(blk.text),
    `with a recording, under it: "${blk && blk.btn}", the language (${blk && blk.opts.join(', ')}; ${blk && blk.lang} chosen), the two plain lines`);
  await scrollTo('[data-tqs-words]', 'center'); await consoleShot('w01-words-button');
  const before = seen.filter(s => s.who === 'console');
  ok(!before.some(s => own.test(s.url)) && before.every(s => s.url.startsWith(base) || /^(data|blob):/.test(s.url)),
    `before the press: the console asked for nothing of the words (no lyrics.html, lyrics/, vendored library or outside host; ${before.length} requests, all to this site)`);

  STANDIN.scenario = { gpu: true, fail: null, cached: false, totalMb: 1603, odds: [-2, -1.5, -3], pieces: PIECES_EN, hold: 'model' };
  await click('[data-sb-act="tqs-words-go"]');
  const tid = await wordsTarget();
  ok(!!tid, 'the press opens lyrics.html#console in a new tab');
  if(!tid) return;
  if(wall) await wall.page(tid).catch(() => {});
  const tab = await attach(cdp, tid);
  tabs.push(tab);
  watchErrs(tab, 'words tab');
  await tab.send('Runtime.enable'); await tab.send('Page.enable');
  await tab.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
  const tjs = tab.js;
  const tWait = async (expr, ms = 10000) => { for(let t = 0; t < ms; t += 100){ if(await tjs(expr).catch(() => false)) return true; await sleep(100); } return false; };
  const model = await tWait(`/Getting the model \\(once\\): 412 of 1,603 MB/.test(document.querySelector('[data-ly-status]').textContent)`, 15000);
  const c1 = await js(`({ state: tqs.words && tqs.words.state, line: tqs.words && tqs.words.line, cancel: !!document.querySelector('[data-sb-act="tqs-words-cancel"]'), off: document.querySelector('[data-sb-act="tqs-words-go"]').disabled, kept: tqs.rec.bytes ? tqs.rec.bytes.length : -1, ui: (document.querySelector('[data-tqs-wordsline]') || {}).textContent })`);
  ok(model && c1.state === 'run' && c1.cancel && c1.off && c1.kept > 1000 && c1.ui === c1.line && /Getting the model \(once\): 412 of 1,603 MB/.test(c1.ui),
    `while the tab gets the model: the tab says "Getting the model (once): 412 of 1,603 MB", the console's line follows it ("${c1.ui}"), with Cancel; the console kept its own bytes (${c1.kept})`);
  await tabShot(tab, 'w02-tab-getting-the-model');
  await scrollTo('[data-tqs-words]', 'center'); await consoleShot('w03-console-while-it-works');
  STANDIN.scenario = Object.assign({}, STANDIN.scenario, { hold: 'listen' });
  const listening = await tWait(`/^Listening: \\d+%$/.test(document.querySelector('[data-ly-status]').textContent)`, 15000);
  ok(listening, `then "${await tjs(`document.querySelector('[data-ly-status]').textContent`)}" (the language found first: Auto)`);
  await tabShot(tab, 'w04-tab-listening');
  STANDIN.scenario = Object.assign({}, STANDIN.scenario, { hold: null });
  /* 2026-12-10: a box with no chord line once the words are in gets the chords guessed by listening over them */
  const filled = await waitFor(`tqs.words && tqs.words.state === 'done' && !!tqs.wordsAt && !!tqs.wordsAt.chords`, 15000);
  const c2 = await js(`({ box: document.querySelector('[data-tqs-field="text"]').value, text: tqs.text, words: qsWordsLines(tqs.text), chords: tqsHasChordLine(tqs.text), at: tqs.wordsAt, line: tqs.words.line, left: [...document.querySelectorAll('[data-tqs-wordsleft] li')].map(l => l.textContent) })`);
  ok(filled && c2.box === c2.text && c2.chords && c2.words.join('\n') === WORDS_EN.split('\n').filter(l => l).join('\n') && c2.at && c2.at.line === 0 && c2.at.lines.filter(l => l.text).length === 4
    && c2.at.lines.every(l => l.text ? l.start > 0 && l.end > l.start : l.start === null && l.end === undefined),
    `the words into the EMPTY box (the made-up "[Music]", "Thanks for watching!" and "Thank you" left out; a blank line at the gap), the chords guessed by listening over them; each line's start and end kept in page state (${c2.at ? c2.at.lines.map(l => l.text ? l.start + '-' + l.end : '').join(', ') : 'none'}): "${c2.line}"`);
  ok(c2.left.length === 3 && /“Thank you” \(a lone word where the music is not\)$/.test(c2.left[2]),
    `under the result, the 3 lines left out as made up (review 6, R6-2): ${c2.left.join('; ')}`);
  await scrollTo('[data-tqs-field="text"]'); await consoleShot('w05-words-in-the-box');
  await scrollTo('[data-tqs-wordsleft]', 'center'); await consoleShot('w05b-left-out-listed');
  const t2 = await tjs(`({ words: document.querySelector('[data-ly-words]').value, status: document.querySelector('[data-ly-status]').textContent, left: [...document.querySelectorAll('[data-ly-droppedlist] li')].map(l => l.textContent), sum: document.querySelector('[data-ly-droppedsum]').textContent })`);
  ok(t2.words === WORDS_EN && /^Done: 4 lines heard, in English\. Sent to the Quick song page; they are here too, to copy\.$/.test(t2.status) && t2.left.length === 3 && t2.sum === '3 lines left out',
    `the tab: the words with Copy, "${t2.status}", ${t2.left.length} left out (${t2.left.map(l => l.replace(/^[\d:]+\s+/, '')).join('; ')})`);
  await tjs(`(() => { document.querySelector('[data-ly-dropped]').open = true; return true; })()`);
  await tabShot(tab, 'w06-tab-done');

  /* a box with text: the question */
  await typeInto('[data-tqs-field="text"]', CHART_SHORT, true);
  await sleep(300);
  await click('[data-sb-act="tqs-words-go"]');
  const asked = await waitFor(`tqs.words && tqs.words.state === 'ask'`, 15000);
  const q = await js(`(document.querySelector('[data-tqs-wordsask]') || {}).textContent || ''`);
  const tabsNow = (await (await fetch(`http://127.0.0.1:${cdp}/json/list`)).json()).filter(z => /lyrics\.html/.test(z.url)).length;
  ok(asked && /4 lines of words heard\. The chart box already has 4 lines \(it starts “G      C”\)\. Where do the words go\?/.test(q) && await js(`tqs.text`) === CHART_SHORT && tabsNow === 1,
    `the box with text: not overwritten, a question ("${q.slice(0, 90)}…"); the second press used the same words tab (${tabsNow} open)`);
  await scrollTo('[data-tqs-words]', 'center'); await consoleShot('w07-question-box-has-text');
  await click('[data-sb-act="tqs-words-under"]'); await sleep(300);
  ok(await js(`tqs.text`) === CHART_SHORT + '\n\n' + WORDS_EN && await js(`tqs.wordsAt.line`) === 5, '"Under them": the words under the typed chart, after a blank line');
  await scrollTo('[data-tqs-field="text"]'); await consoleShot('w08-words-under-the-chart');

  /* Cancel in the console stops the tab */
  STANDIN.scenario = Object.assign({}, STANDIN.scenario, { hold: 'model' });
  await click('[data-sb-act="tqs-words-go"]');
  await waitFor(`tqs.words && tqs.words.state === 'run' && /Getting the model/.test(tqs.words.line)`, 15000);
  await click('[data-sb-act="tqs-words-cancel"]');
  const stopped = await tWait(`document.querySelector('[data-ly-status]').textContent === 'Stopped from the Quick song page.' && document.querySelector('[data-ly-run]').hidden`, 8000);
  ok(stopped && await js(`tqs.words.state === 'stopped' && tqs.text === ${J(CHART_SHORT + '\n\n' + WORDS_EN)}`), 'Cancel on the Quick song page: the words tab stops ("Stopped from the Quick song page."), the box untouched');
  STANDIN.scenario = Object.assign({}, STANDIN.scenario, { hold: null });

  /* ── lyrics.html on its own ── */
  const nt = await (await fetch(`http://127.0.0.1:${cdp}/json/new?about:blank`, { method: 'PUT' })).json();
  if(wall) await wall.page(nt.id).catch(() => {});
  const solo = await attach(cdp, nt.id);
  tabs.push(solo);
  watchErrs(solo, 'lyrics.html');
  await solo.send('Runtime.enable'); await solo.send('Page.enable'); await solo.send('Network.enable'); await solo.send('DOM.enable');
  watchNet(solo, 'solo');
  await solo.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
  await solo.send('Page.navigate', { url: base + 'lyrics.html' });
  const sjs = solo.js;
  const sWait = async (expr, ms = 10000) => { for(let t = 0; t < ms; t += 100){ if(await sjs(expr).catch(() => false)) return true; await sleep(100); } return false; };
  await sWait(`document.readyState === 'complete' && typeof lyRun === 'function'`);
  await sleep(300);
  await tabShot(solo, 'w09-lyrics-on-its-own');
  const { root } = await solo.send('DOM.getDocument', { depth: 0 });
  const { nodeId } = await solo.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-ly-file]' });
  await solo.send('DOM.setFileInputFiles', { nodeId, files: [mp3.good] });
  await sjs(`document.querySelector('[data-ly-file]').dispatchEvent(new Event('change')); true`);
  await sleep(300);
  const asked0 = seen.filter(s => s.who === 'solo').map(s => s.url.replace(base, ''));
  const need = ['lyrics.html', 'lyrics/lyrics.css', 'lyrics/shape.js', 'lyrics/page.js'], may = need.concat(['icon-192.png']), got = [...new Set(asked0)];
  ok(need.every(f => got.includes(f)) && got.every(f => may.includes(f)) && await sjs(`!document.querySelector('[data-ly-go]').disabled`),
    `lyrics.html on its own, a file chosen, before "Write the words": it asked for its own files and nothing else (${got.join(', ')}; its icon may be asked too)`);
  STANDIN.scenario = { gpu: true, fail: null, cached: true, totalMb: 1603, odds: [1.5, 2, 0.5], pieces: PIECES_ES, hold: null };
  await sjs(`document.querySelector('[data-ly-go]').click(); true`);
  const soloDone = await sWait(`!document.querySelector('[data-ly-result]').hidden`, 15000);
  const s1 = await sjs(`({ words: document.querySelector('[data-ly-words]').value, status: document.querySelector('[data-ly-status]').textContent, left: document.querySelectorAll('[data-ly-droppedlist] li').length, from: document.querySelector('[data-ly-from]').hidden })`);
  ok(soloDone && s1.words === WORDS_ES && s1.status === 'Done: 2 lines heard, in Spanish.' && s1.left === 1 && s1.from,
    `on its own: Auto finds Spanish, the words with Copy ("${s1.status}"), the Amara.org credit left out`);
  await sjs(`(() => { document.querySelector('[data-ly-dropped]').open = true; return true; })()`);
  await tabShot(solo, 'w10-lyrics-on-its-own-spanish');
  STANDIN.scenario = Object.assign({}, STANDIN.scenario, { gpu: false });
  await sjs(`document.querySelector('[data-ly-go]').click(); true`);
  const noGpu = await sWait(`!document.querySelector('[data-ly-error]').hidden`, 10000);
  const e1 = await sjs(`document.querySelector('[data-ly-error]').textContent`);
  ok(noGpu && /^This browser cannot use the computer's graphics chip \(WebGPU\)/.test(e1), `no WebGPU: "${e1.slice(0, 90)}…"`);
  await tabShot(solo, 'w11-lyrics-no-webgpu');
  STANDIN.scenario = Object.assign({}, STANDIN.scenario, { gpu: true, fail: 'download' });
  await sjs(`document.querySelector('[data-ly-go]').click(); true`);
  await sWait(`/did not download/.test(document.querySelector('[data-ly-error]').textContent) && !document.querySelector('[data-ly-error]').hidden`, 10000);
  const e2 = await sjs(`document.querySelector('[data-ly-error]').textContent`);
  ok(/^The model did not download: the internet connection dropped, or this network blocks huggingface\.co \(a school filter may\)\. Check the connection, then press again: the files that finished are kept\. \(Failed to fetch\)$/.test(e2), `the download failing: "${e2.slice(0, 100)}…"`);
  await tabShot(solo, 'w12-lyrics-download-failed');
  /* review 6, R6-6: the model's files not on the host (a 404) is said plainly, not "check the internet" */
  STANDIN.scenario = Object.assign({}, STANDIN.scenario, { fail: 'missing' });
  await sjs(`document.querySelector('[data-ly-go]').click(); true`);
  await sWait(`/could not be found/.test(document.querySelector('[data-ly-error]').textContent) && !document.querySelector('[data-ly-error]').hidden`, 10000);
  const e3 = await sjs(`document.querySelector('[data-ly-error]').textContent`);
  ok(/^The model could not be found at huggingface\.co, at the version this page asks for: its files have moved or been taken down\. Pressing again will not help; send Claude this whole message\. \(Could not locate file: "https:\/\/huggingface\.co\/onnx-community\/whisper-large-v3-turbo\/resolve\/[0-9a-f]{40}\//.test(e3),
    `the model's files not on the host (404): "${e3.slice(0, 110)}…"`);
  await tabShot(solo, 'w12b-lyrics-model-not-found');
  STANDIN.scenario = Object.assign({}, STANDIN.scenario, { fail: null });

  /* ITS POLICY: another origin refused, from the page and from a Worker made from a blob */
  const other = `http://localhost:${port}/lyrics.html`;
  const csp = await sjs(`(async () => {
    const v = []; document.addEventListener('securitypolicyviolation', e => v.push(e.violatedDirective + ' ' + e.blockedURI));
    let page = 'answered';
    try { await fetch(${J(other)}); } catch (e) { page = 'refused'; }
    const w = new Worker(URL.createObjectURL(new Blob(['fetch(' + ${J(J(other))} + ').then(() => postMessage("answered"), () => postMessage("refused"));'], { type: 'text/javascript' })));
    const worker = await new Promise(r => { w.onmessage = e => r(e.data); setTimeout(() => r('no answer'), 4000); });
    w.terminate();
    await new Promise(r => setTimeout(r, 200));
    return { page, worker, v };
  })()`);
  ok(csp.page === 'refused' && csp.worker === 'refused' && csp.v.some(s => /^connect-src/.test(s)),
    `its policy: a request to another origin (${other}) refused from the page (${csp.page}) and from a Worker made from a blob (${csp.worker}); ${csp.v.length} violation(s) reported (${[...new Set(csp.v.map(s => s.split(' ')[0]))].join(', ')})`);

  const outside = seen.filter(s => !s.url.startsWith(base) && !/^(data|blob):/.test(s.url) && s.url !== other);
  ok(!outside.length, `every request the walk saw went to this site (${seen.length} requests${outside.length ? '; outside: ' + outside.slice(0, 3).map(s => s.url).join(', ') : ''})`);
  const te = tabErrs.filter(e => !(NOISE && NOISE.test(e)));
  ok(!te.length, `the words tab and lyrics.html: no page error${te.length ? ': ' + te.slice(0, 3).join(' | ') : ''}`);
  const ce = (errs || []).filter(e => !(NOISE && NOISE.test(e)));
  ok(!ce.length, `the console during the walk: no page error${ce.length ? ': ' + ce.slice(0, 3).join(' | ') : ''}`);
  for(const t of tabs){ t.close(); await fetch(`http://127.0.0.1:${cdp}/json/close/${t.id}`).catch(() => {}); }
  await front(page);
  await page.send('Network.disable').catch(() => {});
}
