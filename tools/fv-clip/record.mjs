/* fv-clip/record.mjs — serves the checkout with the two in-memory patches and the made-up audio, opens the live
   Fretboard Animator at ?fv=ca-fvclip&fvdebug=1 in headless Chrome (through tools/chrome-wall.mjs: the wall and the
   two-run lock), presses the view's own Save video with a real mouse click and hands back the saved file's bytes.
   The path is tools/fingerview-e2e.mjs --video's (serve, wall, dev bypass, open, Save video, wait for 'ready', read
   the blob in 4 MB slices); nothing on the page is drawn or changed by this tool. */
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync, statSync, rmSync } from 'node:fs';
import { tmpdir, platform } from 'node:os';
import { join, extname, normalize, sep } from 'node:path';
import net from 'node:net';
import { WALL_FLAGS, wallWatch, browserSlot } from '../chrome-wall.mjs';
import { CARD_ID } from './plan.mjs';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.webmanifest': 'application/manifest+json' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); s.on('error', rej); });

export function findChrome(given) {
  if (given) return given;
  if (process.env.CHROME) return process.env.CHROME;
  const c = platform() === 'darwin' ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium']
    : platform() === 'win32' ? [process.env['ProgramFiles'] + '\\Google\\Chrome\\Application\\chrome.exe', process.env['ProgramFiles(x86)'] + '\\Google\\Chrome\\Application\\chrome.exe']
      : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  return c.find((p) => p && existsSync(p)) || null;
}

/* The checkout as it is, except `patched` (path -> Buffer, built in memory). Byte ranges, so <audio> can seek. */
export function serve(root, patched) {
  const srv = createServer((req, res) => {
    let p = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const rel = p.replace(/^\/+/, '');
    let body;
    if (Object.prototype.hasOwnProperty.call(patched, rel)) body = patched[rel];
    else {
      const f = normalize(join(root, rel));
      if (!(f === root || f.startsWith(root + sep)) || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404); res.end('not found'); return; }
      body = readFileSync(f);
    }
    const type = MIME[extname(rel).toLowerCase()] || 'application/octet-stream';
    const rg = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (rg && (rg[1] || rg[2])) {
      const a = rg[1] ? +rg[1] : Math.max(0, body.length - +rg[2]), b = rg[1] && rg[2] ? Math.min(+rg[2], body.length - 1) : body.length - 1;
      if (a > b || a >= body.length) { res.writeHead(416, { 'content-range': `bytes */${body.length}` }); res.end(); return; }
      res.writeHead(206, { 'content-type': type, 'cache-control': 'no-store', 'accept-ranges': 'bytes', 'content-range': `bytes ${a}-${b}/${body.length}`, 'content-length': b - a + 1 });
      res.end(body.subarray(a, b + 1));
      return;
    }
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store', 'accept-ranges': 'bytes', 'content-length': body.length });
    res.end(body);
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r({ srv, port: srv.address().port })));
}

async function openTab(cdp, wall) {
  const t = await (await fetch(`http://127.0.0.1:${cdp}/json/new?about:blank`, { method: 'PUT' })).json();
  await wall.page(t.id);
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pending = new Map(); const handlers = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); }
    else if (m.method) handlers.forEach((h) => h(m.method, m.params));
  };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || JSON.stringify(r.exceptionDetails));
    return r.result.value;
  };
  const until = async (expr, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await ev(expr)) return true; } catch { /* busy */ } await sleep(200); } return false; };
  return { send, ev, until, on: (h) => handlers.push(h) };
}

/* Page errors that are the wall doing its job (blocked outside files, no Firebase), not a fault of the view. */
const NOISE = /firebase|firestore|googleapis|gstatic|google\.com|youtube|ytimg|net::ERR|Failed to fetch|ERR_|auth\/|identitytoolkit|favicon|Content Security|websocket|WebChannel|Missing or insufficient|offline|Could not reach|play\(\) request|AbortError|NotSupportedError|The play\(\)|Failed to load resource/i;

/* Records the clip. Returns { bytes, mime, name, timeline, constants, errors, shot }. Throws with a reason. */
export async function record({ root, patched, chrome, lang = 'en', expectSec, log = () => {} }) {
  const cleanup = [];
  let wall = null, code = 0;
  try {
    await browserSlot('fv-clip');
    const prof = mkdtempSync(join(tmpdir(), 'fv-clip-chrome-'));
    const cdp = await freePort();
    const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${cdp}`, `--user-data-dir=${prof}`,
      '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--no-first-run', '--disable-gpu', '--hide-scrollbars', ...WALL_FLAGS, 'about:blank'], { stdio: 'ignore' });
    cleanup.push(() => proc.kill(), () => rmSync(prof, { recursive: true, force: true }));
    for (let i = 0; i < 80; i++) { try { await fetch(`http://127.0.0.1:${cdp}/json/version`); break; } catch { await sleep(250); } }
    wall = await wallWatch(cdp, 'fv-clip');
    const here = await serve(root, patched); cleanup.push(() => here.srv.close());
    const base = `http://127.0.0.1:${here.port}`;
    const page = await openTab(cdp, wall);
    const errors = [];
    page.on((m, p) => {
      if (m === 'Runtime.exceptionThrown') errors.push('exception: ' + ((p.exceptionDetails.exception && p.exceptionDetails.exception.description) || p.exceptionDetails.text));
      if (m === 'Runtime.consoleAPICalled' && p.type === 'error') errors.push('error: ' + p.args.map((a) => a.value || a.description || '').join(' '));
    });
    await page.send('Runtime.enable'); await page.send('Page.enable');
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('gc-lang', ${JSON.stringify(lang)}); } catch (e) {}` });
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
    await page.send('Page.navigate', { url: `${base}/index.html?fv=${CARD_ID}&fvdebug=1` });
    if (!(await page.until(`typeof devBypass === 'function' && document.readyState !== 'loading'`, 30000))) throw new Error('the site did not load (no devBypass)');
    await sleep(500);
    await page.ev('devBypass()');
    const opened = `!!window.__fv && !!__fv.state() && __fv.state().open && !!__fv.state().neck && __fv.state().neck.ready`;
    if (!(await page.until(opened, 30000))) {
      const why = await page.ev(`JSON.stringify({ fv: !!window.__fv, state: window.__fv && __fv.state(), card: !!(window.CLASS_ACTIVITIES || []).find(a => a && a.id === ${JSON.stringify(CARD_ID)}), track: typeof SNIPPET_TRACKS !== 'undefined' && !!SNIPPET_TRACKS['fv-clip'] })`).catch((e) => String(e));
      throw new Error(`the view did not open on ${CARD_ID}: ${why}; page errors: ${errors.filter((e) => !NOISE.test(e)).slice(0, 3).join(' | ') || 'none'}`);
    }
    if (!(await page.until(`!!document.querySelector('#fv-root .fv-vsave') && !!(window.__fv && __fv.video)`, 20000))) throw new Error('no Save video button (the dev bypass is the teacher account: it should be there)');
    /* The finger-number proof, from the view's own timeline: every chord event is an exact library shape with fingers. */
    const timeline = await page.ev(`(() => { const T = __fv.timeline(); const ch = T.events.filter(e => e.kind === 'chord');
      return { chords: ch.length, withFingers: ch.filter(e => e.fingers && e.places.every(p => p.f === 0 || (p.finger >= 1 && p.finger <= 4))).length, names: ch.map(e => e.name), endBars: T.endBars }; })()`);
    const constants = await page.ev('__fv.video().constants');
    const type = await page.ev('__fv.video().type');
    if (!type) throw new Error('this Chrome cannot record (Save video says unsupported)');
    const shot = Buffer.from((await page.send('Page.captureScreenshot', { format: 'png' })).data, 'base64');
    /* A real mouse click on Save video. */
    const r = await page.ev(`(() => { const b = document.querySelector('#fv-root .fv-vsave'); const q = b.getBoundingClientRect(); const z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1; return { x: (q.left + q.width / 2) * z, y: (q.top + q.height / 2) * z }; })()`);
    for (const t of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type: t, x: r.x, y: r.y, button: 'left', clickCount: 1 });
    const t0 = Date.now();
    log(`recording in real time (about ${Math.round(expectSec)} s)…`);
    let st = null;
    while (Date.now() - t0 < (expectSec + 90) * 1000) {
      st = await page.ev('__fv.video()').catch(() => null);
      if (st && (st.state === 'ready' || st.state === 'stopped')) break;
      await sleep(500);
    }
    if (!st || st.state !== 'ready') throw new Error(`Save video did not finish: ${JSON.stringify(st && { state: st.state, why: st.why, phase: st.phase })}`);
    await page.ev('(() => { window.__fvClipBlob = __fv.videoBlob(); return window.__fvClipBlob.size; })()');
    const size = await page.ev('window.__fvClipBlob.size'), parts = [];
    for (let o = 0; o < size; o += 4 << 20) parts.push(Buffer.from(await page.ev(`new Promise(r => { const f = new FileReader(); f.onload = () => r(String(f.result).split(',')[1] || ''); f.readAsDataURL(window.__fvClipBlob.slice(${o}, ${o + (4 << 20)})); })`), 'base64'));
    const bytes = Buffer.concat(parts);
    if (bytes.length !== size) throw new Error(`read ${bytes.length} of ${size} bytes of the saved file`);
    return { bytes, mime: st.type, name: st.name, timeline, constants, errors: errors.filter((e) => !NOISE.test(e)), shot, recordSec: (Date.now() - t0) / 1000 };
  } catch (e) { code = 1; throw e; }
  finally {
    let wallBad = false;
    if (wall) { const c = await wall.finish(code); wallBad = !!c && !code; }
    for (const f of cleanup.reverse()) { try { f(); } catch { /* gone */ } }
    if (wallBad) throw new Error('the wall failed (see the line above)');   // overrides the return: no file without the wall
  }
}


