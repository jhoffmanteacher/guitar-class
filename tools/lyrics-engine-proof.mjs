#!/usr/bin/env node
/* lyrics-engine-proof.mjs — what of the REAL engine (lyrics/engine.js, transformers.js 4.3.2 vendored) can run without
   the model (quick songs stage 4, 2026-12-10). The model comes from huggingface.co, which no test reaches (the wall,
   tools/chrome-wall.mjs, sends nothing past 127.0.0.1; huggingface.co is blocked in the cloud container too). So this
   tool serves a FAKE HUB on the test server and points the real engine at it: lyrics/engine.js is served with its one
   line `const LY_HOST = 'https://huggingface.co/';` swapped for this server's /__hub/ (nothing else changed; the tool
   refuses to run if that line is not there exactly once). Everything runs under lyrics.html's own
   Content-Security-Policy (the proof page copies its meta tag, read from lyrics.html).

     node tools/lyrics-engine-proof.mjs            two Chrome runs (about a minute); CHROME=... or --chrome <path>

   RUN 1, WebGPU on (SwiftShader, --enable-unsafe-webgpu --enable-unsafe-swiftshader; no shader-f16 there):
     a. THE LIBRARY UNDER THE PAGE'S POLICY: a Worker made from a blob (as lyrics/page.js makes it) runs the real
        lyEngineLib(): the vendored bundle imported, its settings made; then a TINY ONNX model this tool writes by hand
        (y = x + x, two floats; config.json says bert) is loaded from the fake hub through the library
        (AutoModel.from_pretrained) on WebGPU and on wasm, and run: the ONNX Runtime files come from vendor/ (never
        cdn.jsdelivr.net), the WebAssembly compiles under 'wasm-unsafe-eval', the answer is right, and no
        'unsafe-eval' is needed (any eval refused would show as an error here), and the model is kept in the browser's
        cache ('transformers-cache'), where the engine's lyEngineCached finds it (and does not find files never fetched);
     b. THE REAL PAGE: lyrics.html on its own, a made-up recording chosen, "Write the words": the real Worker, the real
        engine: a WebGPU adapter found, the library imported, the model asked for from the fake hub, which has a
        made-up minimal Whisper config.json (at main and at the pinned commit) and no model files: the page shows the
        "could not be found" line (a 404, review 6 R6-6; it was "did not download" before). The tool
        prints every file the library asked the hub for, with its Range header (which files that dtype means; seen
        2026-12-10: its metadata pass asks for bytes 0-0 of the fp32 onnx/encoder_model.onnx, then it fetches
        onnx/encoder_model_q4.onnx and onnx/decoder_model_merged_q4.onnx).
   RUN 2, no WebGPU (--disable-gpu): the real page, "Write the words": the one plain line, and nothing asked of the hub.
   Not proved here (needs the model): Whisper's own answers, its timings, the language looks, the pieces' seconds, the
   download's MB of MB. Made-up data only. */
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir, platform } from 'node:os';
import { join, extname, normalize, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';
import { WALL_FLAGS, wallWatch, browserSlot } from './chrome-wall.mjs';
import { synth, wavOf } from './quick-song-listen-sim.mjs';

const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const ROOT = resolve(join(dirname(fileURLToPath(import.meta.url)), '..'));
const J = JSON.stringify;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.wasm': 'application/wasm', '.onnx': 'application/octet-stream' };
const HOST_LINE = "const LY_HOST = 'https://huggingface.co/';";

/* ── a tiny ONNX model, written by hand: y = Add(x, x), x and y float[2] ── */
function pb(){
  const out = [];
  const varint = n => { n = BigInt(n); do { let b = Number(n & 0x7fn); n >>= 7n; if(n) b |= 0x80; out.push(b); } while(n); };
  const api = {
    int: (f, v) => { varint(f << 3); varint(v); return api; },
    bytes: (f, b) => { varint((f << 3) | 2); varint(b.length); out.push(...b); return api; },
    str: (f, s) => api.bytes(f, [...Buffer.from(s, 'utf8')]),
    msg: (f, m) => api.bytes(f, m.done()),
    done: () => out,
  };
  return api;
}
function tinyOnnx(){
  const valueInfo = name => pb().str(1, name).msg(2, pb().msg(1, pb().int(1, 1).msg(2, pb().msg(1, pb().int(1, 2)))));
  const node = pb().str(1, 'x').str(1, 'x').str(2, 'y').str(3, 'add').str(4, 'Add');
  const graph = pb().msg(1, node).str(2, 'tiny').msg(11, valueInfo('x')).msg(12, valueInfo('y'));
  return Buffer.from(pb().int(1, 8).str(2, 'gc-proof').msg(7, graph).msg(8, pb().str(1, '').int(2, 17)).done());
}
/* A made-up minimal Whisper config (not the model's own): enough for the library to name the files it would fetch. */
const WHISPER_CONFIG = { model_type: 'whisper', architectures: ['WhisperForConditionalGeneration'], is_encoder_decoder: true, d_model: 1280, encoder_layers: 32,
  decoder_layers: 4, encoder_attention_heads: 20, decoder_attention_heads: 20, num_mel_bins: 128, vocab_size: 51866, max_source_positions: 1500, max_target_positions: 448 };

function findChrome(){
  const given = opt('--chrome') || process.env.CHROME;
  if(given) return given;
  const c = platform() === 'darwin' ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'] : ['/usr/bin/google-chrome', '/usr/bin/chromium'];
  return c.find(p => existsSync(p));
}
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); s.on('error', rej); });

function proofPage(csp){
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">${csp}<title>engine proof</title></head><body><p>engine proof</p><script src="__proof.js"></script></body></html>`;
}
/* The proof page's script: a Worker made from a blob, as lyrics/page.js makes it; inside, the real shape.js and engine.js. */
const PROOF_JS = `(() => {
  const base = new URL('.', document.baseURI).href;
  const evals = [];
  document.addEventListener('securitypolicyviolation', e => evals.push(e.violatedDirective + ' ' + e.blockedURI));
  const inner = [
    'self.LY_BASE = ' + JSON.stringify(base) + ';',
    'importScripts(LY_BASE + "lyrics/shape.js", LY_BASE + "lyrics/engine.js");',
    '(async () => {',
    '  const r = { steps: [], wv: [] };',
    '  self.addEventListener("securitypolicyviolation", e => r.wv.push(e.violatedDirective + " " + e.blockedURI));',
    '  try {',
    '    const T = await lyEngineLib(LY_BASE);',
    '    const o = T.env.backends.onnx.wasm.wasmPaths;',
    '    r.env = { remoteHost: T.env.remoteHost, local: T.env.allowLocalModels, wasmCache: T.env.useWasmCache, mjs: o.mjs, wasm: o.wasm, threads: T.env.backends.onnx.wasm.numThreads, version: T.env.version };',
    '    const a = navigator.gpu ? await navigator.gpu.requestAdapter() : null;',
    '    r.adapter = a ? { f16: a.features.has("shader-f16"), info: a.info ? (a.info.vendor + " " + a.info.architecture) : "" } : null;',
    '    for (const device of ["webgpu", "wasm"]) {',
    '      try {',
    '        const m = await T.AutoModel.from_pretrained("proof/tiny-add", { device, dtype: "fp32" });',
    '        const out = await m.sessions.model.run({ x: new T.Tensor("float32", Float32Array.from([1.5, -2]), [2]).ort_tensor });',
    '        r.steps.push({ device, y: Array.from(out.y.data) });',
    '        await m.dispose();',
    '      } catch (e) { r.steps.push({ device, error: String(e && (e.stack || e.message) || e).slice(0, 400) }); }',
    '    }',
    '    r.cached = (await (await caches.open("transformers-cache")).keys()).map(q => q.url.replace(LY_BASE, ""));',
    '    r.ownCached = [await lyEngineCached("proof/tiny-add", { model: "fp32" }, "main"), await lyEngineCached("proof/tiny-add", { model: "q4" }, "main"), await lyEngineCached(LY_MODEL, LY_DTYPES.f32)];',
    '  } catch (e) { r.error = String(e && (e.stack || e.message) || e).slice(0, 600); }',
    '  postMessage(r);',
    '})();',
  ].join('\\n');
  const w = new Worker(URL.createObjectURL(new Blob([inner], { type: 'text/javascript' })));
  w.onmessage = e => { window.__proof = Object.assign(e.data, { violations: evals.concat(e.data.wv || []) }); };
  w.onerror = e => { window.__proof = { error: 'worker: ' + (e.message || 'stopped'), violations: evals }; };
})();`;

function serve(hubLog){
  const lyHtml = readFileSync(join(ROOT, 'lyrics.html'), 'utf8');
  const csp = (lyHtml.match(/<meta http-equiv="Content-Security-Policy"[^>]*>/) || [''])[0];
  const engine = readFileSync(join(ROOT, 'lyrics/engine.js'), 'utf8');
  if(!csp) throw new Error('lyrics.html has no Content-Security-Policy meta');
  if(engine.split(HOST_LINE).length !== 2) throw new Error('lyrics/engine.js must have the line ' + HOST_LINE + ' exactly once');
  const fakeEngine = engine.replace(HOST_LINE, "const LY_HOST = self.LY_BASE + '__hub/';");
  const tiny = tinyOnnx();
  const srv = createServer((req, res) => {
    const p = decodeURIComponent((req.url || '/').split('?')[0]);
    const send = (type, body, code = 200) => { res.writeHead(code, { 'content-type': type, 'content-length': Buffer.byteLength(body), 'cache-control': 'no-store' }); res.end(req.method === 'HEAD' ? undefined : body); };
    if(p === '/sw.js') return send('text/plain', 'no', 404);
    if(p === '/lyrics/engine.js') return send(MIME['.js'], fakeEngine);
    if(p === '/__proof.html') return send(MIME['.html'], proofPage(csp));
    if(p === '/__proof.js') return send(MIME['.js'], PROOF_JS);
    if(p.startsWith('/__hub/')){
      const f = p.slice('/__hub/'.length);
      hubLog.push(req.method + ' ' + f + (req.headers.range ? ' (' + req.headers.range + ')' : ''));
      if(f === 'proof/tiny-add/resolve/main/config.json') return send(MIME['.json'], J({ model_type: 'bert', architectures: ['BertModel'] }));
      if(f === 'proof/tiny-add/resolve/main/onnx/model.onnx') return send(MIME['.onnx'], tiny);
      /* at main (4.3.2's file list) and at the pinned commit (the model's own load: LY_REVISION, review 6 R6-6) */
      if(/^onnx-community\/whisper-large-v3-turbo\/resolve\/[^/]+\/config\.json$/.test(f)) return send(MIME['.json'], J(WHISPER_CONFIG));
      return send('text/plain', 'not on the fake hub', 404);
    }
    const file = normalize(join(ROOT, p === '/' ? 'index.html' : p));
    if(!file.startsWith(ROOT) || !existsSync(file) || !statSync(file).isFile()) return send('text/plain', 'not found', 404);
    const body = readFileSync(file);
    res.writeHead(200, { 'content-type': MIME[extname(file).toLowerCase()] || 'application/octet-stream', 'content-length': body.length });
    res.end(req.method === 'HEAD' ? undefined : body);
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r({ srv, port: srv.address().port })));
}

async function cdpPage(cdp){
  const t = await (await fetch(`http://127.0.0.1:${cdp}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pending = new Map(), handlers = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); if(m.id && pending.has(m.id)){ const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(J(m.error))) : res(m.result); } else if(m.method) handlers.forEach(h => h(m.method, m.params)); };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(J({ id: i, method, params })); });
  const js = async expression => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if(r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || J(r.exceptionDetails)); return r.result.value; };
  const waitFor = async (expr, ms) => { for(let t = 0; t < ms; t += 200){ const v = await js(expr).catch(() => null); if(v) return v; await sleep(200); } return null; };
  return { id: t.id, send, js, waitFor, on: h => handlers.push(h), close: () => { try { ws.close(); } catch {} } };
}

async function run(chrome, flags, name, body){
  const hubLog = [];
  const { srv, port } = await serve(hubLog);
  const prof = mkdtempSync(join(tmpdir(), 'gc-lyrics-proof-'));
  const cdp = await freePort();
  const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${cdp}`, `--user-data-dir=${prof}`, '--no-first-run', ...flags, ...WALL_FLAGS, 'about:blank'], { stdio: 'ignore' });
  let wall = null, page = null, code = 0;
  try {
    for(let i = 0; i < 80; i++){ try { await fetch(`http://127.0.0.1:${cdp}/json/version`); break; } catch { await sleep(250); } }
    wall = await wallWatch(cdp, 'lyrics-engine-proof ' + name);
    page = await cdpPage(cdp);
    await wall.page(page.id);
    await page.send('Runtime.enable'); await page.send('Page.enable'); await page.send('DOM.enable');
    const errs = [];
    page.on((m, p) => { if(m === 'Runtime.exceptionThrown'){ const d = p.exceptionDetails; errs.push((d.exception && d.exception.description) || d.text); } });
    code = await body({ page, port, hubLog, errs, base: `http://127.0.0.1:${port}/` });
  } catch(e){ console.log('  ✗ ' + name + ' stopped: ' + (e && e.message || e)); code = 1; }
  finally {
    if(wall && await wall.finish(0)){ console.log('  ✗ ' + name + ': the wall (above)'); code = 1; }
    if(page) page.close();
    try { proc.kill(); } catch {}
    srv.close();
  }
  return code;
}

async function main(){
  const chrome = findChrome();
  if(!chrome){ console.log('lyrics-engine-proof: no Chrome (pass --chrome or set CHROME)'); return 2; }
  await browserSlot('lyrics-engine-proof');
  let pass = 0, fail = 0;
  const ok = (c, line) => { console.log((c ? '  ✓ ' : '  ✗ ') + line); c ? pass++ : fail++; return c; };
  const wav = join(mkdtempSync(join(tmpdir(), 'gc-lyrics-proof-wav-')), 'made-up-song.wav');
  (await import('node:fs')).writeFileSync(wav, wavOf(synth([['G', 2], ['C', 2], ['D', 2], ['Em', 2]], { fs: 44100, lead: 1, tail: 1, seed: 3 })));
  const realPage = async ({ page, base }) => {
    await page.send('Page.navigate', { url: base + 'lyrics.html' });
    await page.waitFor(`document.readyState === 'complete' && typeof lyRun === 'function'`, 10000);
    const { root } = await page.send('DOM.getDocument', { depth: 0 });
    const { nodeId } = await page.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-ly-file]' });
    await page.send('DOM.setFileInputFiles', { nodeId, files: [wav] });
    await page.js(`document.querySelector('[data-ly-file]').dispatchEvent(new Event('change')); document.querySelector('[data-ly-go]').click(); true`);
    await page.waitFor(`!document.querySelector('[data-ly-error]').hidden || !document.querySelector('[data-ly-result]').hidden`, 60000);
    return page.js(`({ error: document.querySelector('[data-ly-error]').hidden ? '' : document.querySelector('[data-ly-error]').textContent, status: document.querySelector('[data-ly-status]').textContent })`);
  };

  console.log('RUN 1: WebGPU on (SwiftShader)');
  fail += await run(chrome, ['--enable-unsafe-webgpu', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], 'run 1', async ({ page, base, hubLog, errs }) => {
    await page.send('Page.navigate', { url: base + '__proof.html' });
    const r = await page.waitFor(`window.__proof || null`, 90000);
    if(!r){ ok(false, 'the proof page did not answer in 90 s'); return 0; }
    if(r.error) ok(false, 'the library in a blob Worker under the page\'s policy: ' + r.error);
    else {
      const env = r.env || {};
      ok(env.remoteHost === base + '__hub/' && env.local === false && env.wasmCache === false && env.mjs === base + 'vendor/transformers-4.3.2/ort-wasm-simd-threaded.asyncify.mjs' && env.wasm === base + 'vendor/transformers-4.3.2/ort-wasm-simd-threaded.asyncify.wasm' && env.threads === 1,
        `the real lyEngineLib() in a Worker made from a blob, under lyrics.html's policy: transformers.js ${env.version} imported from vendor/, its settings made (models from the hub only, the ONNX Runtime files from vendor/, by address, one thread)`);
      ok(!!r.adapter, `a WebGPU adapter in the Worker (${r.adapter ? r.adapter.info + ', shader-f16 ' + r.adapter.f16 : 'none'}): the engine would take the ${r.adapter && r.adapter.f16 ? 'fp16 + q4 (about 1.6 GB)' : 'q4 + q4 (about 0.76 GB)'} files here`);
      for(const s of r.steps) ok(!s.error && J(s.y) === J([3, -4]), `a tiny ONNX model (y = x + x) loaded from the hub through the library and run on ${s.device}: ${s.error ? s.error.split('\n')[0] : J(s.y)}`);
      ok(r.steps.length === 2 && !r.violations.length, `no 'unsafe-eval' needed: ${r.violations.length} policy violations while the library, the WebAssembly and both runs went${r.violations.length ? ': ' + r.violations.slice(0, 3).join(' | ') : ''}`);
      ok((r.cached || []).some(u => /proof\/tiny-add\/resolve\/main\/onnx\/model\.onnx$/.test(u)), `the model kept in the browser's cache ('transformers-cache': ${(r.cached || []).length} files)`);
    }
    ok(J(r.ownCached) === J([true, false, false]), `the engine's own "already on this computer?" (lyEngineCached): the tiny model's fp32 file yes, its q4 file no, Whisper's no (${J(r.ownCached)})`);
    const h0 = hubLog.length;
    const res = await realPage({ page, base });
    const asked = hubLog.slice(h0);
    console.log('  · the real page asked the fake hub for: ' + [...new Set(asked)].join(', '));
    ok(/^The model could not be found at huggingface\.co/.test(res.error) && asked.some(a => /whisper-large-v3-turbo\/resolve\/[0-9a-f]{40}\/config\.json$/.test(a)),
      `the REAL page and engine: a WebGPU adapter, the library, the model asked for (${new Set(asked).size} different requests to the hub); none there: "${res.error.slice(0, 110)}…"`);
    const files = [...new Set(asked.map(a => a.replace(/^\w+ onnx-community\/whisper-large-v3-turbo\/resolve\/[^/]+\//, '')))].filter(f => /^onnx\//.test(f));
    console.log('  · the model files the library named for this chip: ' + (files.join(', ') || 'none (it stopped before naming them)'));
    const pe = errs.filter(e => !/did not download|could not be found|Could not locate|404/.test(e));
    ok(!pe.length, `no page error${pe.length ? ': ' + pe.slice(0, 2).join(' | ') : ''}`);
    return 0;
  });

  console.log('RUN 2: no WebGPU (--disable-gpu)');
  fail += await run(chrome, ['--disable-gpu'], 'run 2', async ({ page, base, hubLog }) => {
    const res = await realPage({ page, base });
    ok(/^This browser cannot use the computer's graphics chip \(WebGPU\)/.test(res.error) && !hubLog.length, `no WebGPU: the real engine refuses with the plain line, and asks the hub for nothing ("${res.error.slice(0, 80)}…")`);
    return 0;
  });
  console.log(`lyrics-engine-proof: ${pass} of ${pass + fail} checks pass`);
  return fail ? 1 : 0;
}
process.exit(await main());
