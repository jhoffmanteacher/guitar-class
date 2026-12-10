#!/usr/bin/env node
/* lyrics-page-sim.mjs — the words tab's own code (lyrics/page.js, lyrics/worker.js, lyrics/engine.js; quick songs stage
   4, the words by listening, 2026-12-10; review 6, R6-1), RUN in Node: no browser, no model, a second or two.
   checks.mjs 1gd runs it and pins the case count (LYRICS_PAGE_SIM_PIN).

     node tools/lyrics-page-sim.mjs            every case; the last line is "lyrics-page-sim: N cases, M failed"
     node tools/lyrics-page-sim.mjs --breaks   also broken copies of the three files (each must turn a case red)

   THREE WORLDS, each the site's own file in a Node vm (never a copy):
   - THE ENGINE (lyrics/shape.js + lyrics/engine.js) over a STAND-IN LIBRARY: engine.js's own `import()` of
     vendor/transformers-4.3.2/transformers.min.js reaches a small module this tool writes in a temp folder (same path
     under a temp base), whose env, pipeline and classes record what the engine sets and passes. A stub WebGPU adapter
     (with or without shader-f16) and a stub Cache API.
   - THE WORKER (lyrics/worker.js, which importScripts shape.js and engine.js by address) over the same stand-in.
   - THE PAGE (lyrics/shape.js + lyrics/page.js) with a stub document (every data-ly-* element), a stub opener (the
     console tab, recording what the page posts and to which origin), a stub OfflineAudioContext (a made-up recording)
     and a stub Worker that answers as lyrics/worker.js does; its clock is the sim's (setTimeout).
   THE LIBRARY'S OWN NAMES: the option names the engine passes, and the env settings it makes, are read against the
   VENDORED library's source (transformers.min.js, the file 1gd hashes), so a misspelt name (silently ignored by the
   library) goes red: pipeline()'s destructured options; the ASR call's options (what _call_whisper reads, what
   Whisper's generate takes, and the generation config's fields, which the rest becomes); generate's options for the
   language look; the env object's keys; ONNX Runtime's wasm flags. If the library's source no longer has those places
   (a new version), the contract case says so and the names must be re-derived.

   WHAT IS PROVED: the engine's settings (models only from LY_HOST, never local; browser cache on; no blob wasm cache;
   the ONNX Runtime files from vendor/; one thread); the dtype by the chip (shader-f16 → fp16 encoder, else q4); every
   option name the library's; the ASR call's values (30 s windows, 5 s stride, timestamps, transcribe, the language);
   the language look (one token, only <|en|> and <|es|> left, the odds read); the download counted over this dtype's files only (R6-5); the model at one commit (LY_REVISION) and
   the cache looked up there; every HTTP error the library words (its own table, read from the source) sorted: 404 and
   401 "missing", 403 "download", the rest "host"; the browser's own failures (review 6, R6-6); the worker's messages in order (gpu,
   model, lang for Auto, listen, result) and an error's kind; the page: 'ready' to its opener, with this site's origin;
   a message from another origin or another window is not read (no answer, no job); the job decoded, trimmed, handed to
   the Worker; every message to the console with this site's origin, never '*'; the words shown and sent ('done', with
   the left-out lines: text, second, reason); the left-out lines drawn as TEXT (a line with markup in it stays text: innerHTML never set); 'took' said; Cancel from the
   console ends the Worker; 'ready' marks the page load, 'alive' every 10 s while the console's job runs (review 6,
   R6-10). Made-up words only. */
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FILES = { page: 'lyrics/page.js', worker: 'lyrics/worker.js', engine: 'lyrics/engine.js', shape: 'lyrics/shape.js' };
const LIB_FILE = 'vendor/transformers-4.3.2/transformers.min.js';
const ORIGIN = 'https://sim.example';
const BASE = ORIGIN + '/gc/';
const J = JSON.stringify;
/* engine.js's import() goes through Node's own loader (the vm has no loader of its own); Node 21.7+ */
const LOADER = vm.constants && vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER;
process.removeAllListeners('warning');
process.on('warning', w => { if(w && w.name !== 'ExperimentalWarning') console.error(String(w)); });

/* ── The library's own names, read from the vendored file ── */
function libContract(src){
  const miss = [];
  const between = (a, b) => { const i = src.indexOf(a); if(i < 0) return null; const j = src.indexOf(b, i + a.length); return j < 0 ? null : src.slice(i, j); };
  const keysOf = s => [...s.matchAll(/([\w$]+):/g)].map(x => x[1]);
  const readsOf = (s, v) => [...s.matchAll(new RegExp('[^\\w$.]' + v.replace(/\$/g, '\\$') + '\\.([\\w$]+)', 'g'))].map(x => x[1]);
  /* pipeline(task, model, { progress_callback, ..., revision, device, dtype, ... }) */
  const pm = /async function [\w$]+\([\w$]+,[\w$]+=null,\{(progress_callback:[^]*?)\}=\{\}\)\{[^]{0,120}Unsupported pipeline/.exec(src);
  const pipeline = pm ? keysOf(pm[1].replace(/\{\}/g, '')) : (miss.push('pipeline()'), []);
  /* the ASR pipeline's Whisper call: the options it reads, the rest handed to generate */
  const cw = between('async _call_whisper(', 'async _call_moonshine(');
  const cwp = cw && /^async _call_whisper\([\w$]+,([\w$]+)\)/.exec(cw);
  const callWhisper = cwp ? readsOf(cw, cwp[1]) : (miss.push('_call_whisper'), []);
  /* Whisper's generate: its destructured options and what it reads from the rest */
  const gm = /async generate\(\{([^{}]*)\.\.\.([\w$]+)\}\)\{[\w$]+=this\._prepare_generation_config\([\w$]+,[\w$]+\);let [\w$]+=[\w$]+\.decoder_input_ids[^]*?async _generate_with_seek/.exec(src);
  const generate = gm ? [...keysOf(gm[1]), ...readsOf(gm[0], gm[2])] : (miss.push("Whisper's generate"), []);
  /* the generation config's fields (the base class and Whisper's) */
  const cls = [...src.matchAll(/=class(?: extends [\w$]+)?\{((?:[\w$]+=[^;{}]*;)+)/g)].filter(m => /max_new_tokens=|task=null;language=null/.test(m[1]));
  const genConfig = cls.flatMap(m => [...m[1].matchAll(/([\w$]+)=/g)].map(x => x[1]));
  if(cls.length !== 2) miss.push(`the generation config classes (found ${cls.length} of 2)`);
  /* env: the top-level keys of the library's env object */
  const env = [];
  const ei = src.indexOf('={version:');
  if(ei < 0) miss.push('the env object');
  else {
    let d = 0, tok = '';
    for(let i = ei + 1; i < src.length; i++){
      const c = src[i];
      if(c === '{' || c === '(' || c === '['){ d++; if(d === 1) tok = ''; continue; }
      if(c === '}' || c === ')' || c === ']'){ d--; if(d === 0) break; continue; }
      if(d === 1){ if(c === ',') tok = ''; else if(c === ':' && /^[\w$]+$/.test(tok.trim())) env.push(tok.trim()); else tok += c; }
    }
  }
  /* ONNX Runtime's wasm flags (env.backends.onnx.wasm.*), as the bundle reads them */
  const wasm = [...new Set([...src.matchAll(/\.wasm\??\.([\w$]+)/g)].map(x => x[1]))];
  /* the library's words for an HTTP error from the model host: { status: words } */
  const ht = /=\{(400:"[^"]*"(?:,\d{3}:"[^"]*")*)\}/.exec(src);
  const httpWords = ht ? Object.fromEntries([...ht[1].matchAll(/(\d{3}):"([^"]*)"/g)].map(x => [x[1], x[2]])) : (miss.push("the HTTP error words"), {});
  if(ht && !/Error \(\$\{[\w$]+\}\) occurred while trying to load file/.test(src)) miss.push('the words for an HTTP error with no entry');
  const c = { httpWords, pipeline: new Set(pipeline), asr: new Set([...callWhisper, ...generate, ...genConfig]), generate: new Set([...generate, ...genConfig]), env: new Set(env), wasm: new Set(wasm), miss };
  /* known names, so a region found wrongly cannot pass everything or nothing */
  for(const [k, names] of Object.entries({ pipeline: ['progress_callback', 'revision', 'device', 'dtype'], asr: ['chunk_length_s', 'stride_length_s', 'return_timestamps', 'language', 'task'],
    generate: ['inputs', 'logits_processor', 'decoder_input_ids', 'max_new_tokens'], env: ['remoteHost', 'allowLocalModels', 'useWasmCache', 'useBrowserCache'], wasm: ['wasmPaths', 'numThreads'] }))
    for(const n of names) if(!c[k].has(n)) miss.push(`${k} lacks ${n}`);
  return c;
}

/* ── The stand-in library (the temp module reads globalThis.__lySimLib at each call) ── */
let TMP = null;
function tmpBase(){
  if(TMP) return TMP;
  const dir = mkdtempSync(join(tmpdir(), 'lyrics-page-sim-'));
  mkdirSync(join(dir, 'vendor', 'transformers-4.3.2'), { recursive: true });
  writeFileSync(join(dir, LIB_FILE), [
    'const L = () => globalThis.__lySimLib;',
    'export const env = new Proxy({}, { get: (t, k) => L().env[k], set: (t, k, v) => { L().env[k] = v; return true; } });',
    'export function pipeline(...a){ return L().pipeline(...a); }',
    'export class LogitsProcessor { _call(){ throw new Error("Must implement _call"); } }',
    'export class LogitsProcessorList extends Array {}',
  ].join('\n'));
  TMP = { dir, base: pathToFileURL(dir + '/').href };
  process.on('exit', () => { try { rmSync(dir, { recursive: true, force: true }); } catch(e){ /* a temp folder */ } });
  return TMP;
}
/* A fresh stand-in: env that records each setting, a pipeline that records its options and hands back a pipe. */
function makeLib(sc = {}){
  const log = { sets: [], pipeline: [], asr: [], generate: [], progress: [] };
  const rec = (path, target) => new Proxy(target, { set(t, k, v){ log.sets.push([path + k, v]); t[k] = v; return true; } });
  const wasm = rec('backends.onnx.wasm.', {});
  const env = rec('', { backends: { onnx: { wasm } } });
  const EN = 50259, ES = 50262, VOCAB = 51866;
  const generation_config = { lang_to_id: { '<|en|>': EN, '<|es|>': ES }, decoder_start_token_id: 50258 };
  /* generate on the prototype, as the library's model has it (the engine wraps it on the instance, then deletes that) */
  const model = Object.create({
    async generate(o){
      log.generate.push(o);
      const logits = [{ data: Float32Array.from({ length: VOCAB }, (_, k) => k === ES ? (sc.es ?? 2) : k === EN ? (sc.en ?? 1) : 0.5) }];
      if(o && o.logits_processor) for(const p of o.logits_processor) p._call([[generation_config.decoder_start_token_id]], logits);
      log.masked = logits[0].data.filter(x => x !== -Infinity).length;
      return [[1]];
    },
  });
  model.generation_config = generation_config;
  const pipe = async (samples, opts) => {
    log.asr.push(opts);
    for(let k = 0; k < (sc.windows || 2); k++) await model.generate({ inputs: samples });
    if(sc.listenThrow) throw new Error(sc.listenThrow);
    return { text: '', chunks: (sc.chunks || [{ timestamp: [1, 3.5], text: ' Made up words here' }, { timestamp: [4, 6], text: ' More made up words' }]) };
  };
  pipe.model = model;
  pipe.processor = async part => ({ input_features: part });
  const lib = {
    env, log,
    async pipeline(task, id, opts){
      log.pipeline.push({ task, id, opts });
      if(sc.loadThrow) throw new Error(sc.loadThrow);
      for(const p of sc.progress || []) opts.progress_callback(p);
      return pipe;
    },
  };
  return lib;
}
const gpuOf = sc => sc.gpu === false ? undefined : { requestAdapter: async () => sc.adapter === null ? null : { features: new Set(sc.f16 ? ['shader-f16'] : []) } };
function cachesOf(sc, log){
  return { open: async name => ({ match: async url => { (log.cacheAsks = log.cacheAsks || []).push([name, url]); return sc.cachedRe && sc.cachedRe.test(url) ? {} : undefined; } }) };
}

/* ── World 1: the engine ── */
function engineWorld(src, sc = {}){
  const lib = makeLib(sc);
  globalThis.__lySimLib = lib;
  const box = { navigator: { gpu: gpuOf(sc) }, caches: cachesOf(sc, lib.log), console, Float32Array, Set, Object, Promise };
  vm.createContext(box);
  vm.runInContext(src.shape, box, { filename: FILES.shape });
  vm.runInContext(src.engine, box, { filename: FILES.engine, importModuleDynamically: LOADER });
  return { box, lib, run: code => vm.runInContext(code, box) };
}

/* ── World 2: the Worker ── */
function workerWorld(src, sc = {}){
  const lib = makeLib(sc);
  globalThis.__lySimLib = lib;
  const out = [];
  const box = { navigator: { gpu: gpuOf(sc) }, caches: cachesOf(sc, lib.log), console, Float32Array, Set, Object, Promise, LY_BASE: tmpBase().base, postMessage: m => out.push(m) };
  box.self = box;
  box.importScripts = (...urls) => {
    for(const u of urls){
      const f = u.startsWith(box.LY_BASE) ? u.slice(box.LY_BASE.length) : u;
      if(!src[Object.keys(FILES).find(k => FILES[k] === f)]) throw new Error('importScripts of an unknown file: ' + u);
      vm.runInContext(src[Object.keys(FILES).find(k => FILES[k] === f)], box, { filename: f, importModuleDynamically: LOADER });
    }
  };
  vm.createContext(box);
  vm.runInContext(src.worker, box, { filename: FILES.worker, importModuleDynamically: LOADER });
  return { box, lib, out };
}

/* ── World 3: the page ── */
function el(name){
  const e = { name, hidden: false, disabled: false, value: '', attrs: {}, kids: [], listeners: {}, htmlSet: 0, _text: '' };
  Object.defineProperty(e, 'textContent', { get(){ return e._text; }, set(v){ e._text = String(v); if(v === '') e.kids = []; } });
  Object.defineProperty(e, 'innerHTML', { get(){ return e._text; }, set(v){ e.htmlSet++; e._text = String(v); } });
  e.removeAttribute = k => { delete e.attrs[k]; if(k === 'value') e.value = null; };
  e.appendChild = k => { e.kids.push(k); return k; };
  e.addEventListener = (t, fn) => { (e.listeners[t] = e.listeners[t] || []).push(fn); };
  e.select = () => {};
  return e;
}
const PAGE_ELS = ['from', 'fromname', 'pick', 'file', 'lang', 'go', 'run', 'progress', 'cancel', 'status', 'error', 'result', 'words', 'copy', 'copied', 'dropped', 'droppedsum', 'droppedlist'];
/* sc: { hash, opener: true|false, rec: { sec, lead, tail } (the made-up recording), replies: [worker messages], hold } */
function pageWorld(src, sc = {}){
  const els = {}, made = [];
  for(const n of PAGE_ELS) els[n] = el(n);
  els.from.hidden = true; els.run.hidden = true; els.error.hidden = true; els.result.hidden = true; els.dropped.hidden = true; els.go.disabled = true;
  els.lang.value = 'auto';
  const document = {
    baseURI: BASE + 'lyrics.html',
    querySelector(s){ const m = /^\[data-ly-([a-z]+)\]$/.exec(s); if(!m || !els[m[1]]) throw new Error('the page asked for ' + s); return els[m[1]]; },
    createElement(t){ const e = el(t); made.push(e); return e; },
  };
  /* the clock: the sim's own */
  let now = 0, seq = 0;
  const timers = new Map();
  const setTimeout_ = (fn, ms) => { const id = ++seq; timers.set(id, { at: now + (ms || 0), fn }); return id; };
  const clearTimeout_ = id => { timers.delete(id); };
  const setInterval_ = (fn, ms) => { const id = ++seq; const t = { at: now + ms, fn, every: ms }; timers.set(id, t); return id; };
  const tick = async ms => {
    const end = now + ms;
    for(;;){
      let next = null;
      for(const [id, t] of timers) if(t.at <= end && (!next || t.at < next[1].at)) next = [id, t];
      if(!next){ now = end; break; }
      now = next[1].at;
      if(next[1].every) next[1].at = now + next[1].every; else timers.delete(next[0]);
      next[1].fn();
      await turn();
    }
  };
  const posted = [];
  const opener = { closed: false, postMessage(msg, target, transfer){ posted.push({ msg, target, transfer }); } };
  const listeners = {};
  const workers = [];
  class Worker {
    constructor(url){ this.url = url; this.got = []; this.terminated = false; workers.push(this); }
    postMessage(m){
      this.got.push(m);
      const replies = (sc.replies || REPLIES).slice(0, sc.hold == null ? undefined : sc.hold);
      (async () => { for(const r of replies){ await turn(); if(this.terminated) return; if(this.onmessage) this.onmessage({ data: r }); } })();
    }
    terminate(){ this.terminated = true; }
  }
  const rec = sc.rec || { sec: 20, lead: 2, tail: 2 };
  const box = {
    document, console, Float32Array, Uint8Array, Math, JSON, Object, Array, String, Number, Promise, Set, Map, ArrayBuffer, Date,
    setTimeout: setTimeout_, clearTimeout: clearTimeout_, setInterval: setInterval_, clearInterval: clearTimeout_,
    location: { origin: ORIGIN, hash: sc.hash == null ? '#console' : sc.hash, href: BASE + 'lyrics.html' + (sc.hash == null ? '#console' : sc.hash) },
    navigator: {},
    URL: Object.assign(function(u, b){ return new URL(u, b); }, { createObjectURL: () => 'blob:' + ORIGIN + '/w' + workers.length, revokeObjectURL: () => {} }),
    Blob: class { constructor(parts){ this.parts = parts; } },
    Worker,
    OfflineAudioContext: class {
      constructor(ch, len, rate){ this.rate = rate; }
      async decodeAudioData(bytes){
        if(!bytes || new Uint8Array(bytes)[0] === 0) throw new Error('EncodingError');
        const n = Math.round(rec.sec * this.rate), d = new Float32Array(n);
        for(let i = Math.round(rec.lead * this.rate); i < n - Math.round(rec.tail * this.rate); i++) d[i] = 0.3 * Math.sin(i * 0.05);
        return { numberOfChannels: 1, getChannelData: () => d };
      }
    },
  };
  box.window = box;
  box.opener = sc.opener === false ? null : opener;
  box.addEventListener = (t, fn) => { (listeners[t] = listeners[t] || []).push(fn); };
  vm.createContext(box);
  vm.runInContext(src.shape, box, { filename: FILES.shape });
  vm.runInContext(src.page, box, { filename: FILES.page });
  const send = (data, o = {}) => { for(const fn of listeners.message || []) fn({ data, origin: o.origin || ORIGIN, source: o.source === undefined ? opener : o.source }); };
  const job = (id, extra = {}) => { const b = new Uint8Array(64).fill(7).buffer; send(Object.assign({ gc: 'lyrics', type: 'job', id, lang: 'auto', name: 'made-up.mp3', bytes: b }, extra)); };
  return { box, els, made, posted, opener, workers, send, job, tick, turn, run: code => vm.runInContext(code, box), now: () => now };
}
const turn = () => new Promise(r => setImmediate(r));
const settle = async (n = 30) => { for(let i = 0; i < n; i++) await turn(); };
/* What lyrics/worker.js sends for a short song: the stages, then the pieces (seconds of the trimmed samples). */
const REPLIES = [
  { type: 'progress', stage: 'gpu' },
  { type: 'progress', stage: 'model', loaded: 0, total: 0, cached: false },
  { type: 'progress', stage: 'model', loaded: 400e6, total: 1600e6, cached: false },
  { type: 'progress', stage: 'lang' },
  { type: 'progress', stage: 'listen', done: 0, of: 1 },
  { type: 'progress', stage: 'listen', done: 1, of: 1 },
  { type: 'result', lang: 'en', segments: [{ start: 0.5, end: 3, text: ' Made up words of a song' }, { start: 4, end: 7, text: ' Another made up line here' },
    { start: 8, end: 10, text: ' <img src=x onerror=alert(1)> Thanks for watching' }] },
];

/* ── The cases ── */
async function runCases(src, C){
  const out = [];
  const ok = (cond, name) => out.push({ ok: !!cond, name });
  const safe = async (name, fn) => { try { await fn(); } catch(e){ out.push({ ok: false, name: `${name}: threw ${String(e && (e.stack || e.message) || e).split('\n').slice(0, 2).join(' ')}` }); } };
  const has = (set, keys) => keys.filter(k => !set.has(k));

  await safe('the library contract', async () => {
    ok(!C.miss.length, `the vendored library's own option names found (pipeline ${C.pipeline.size}, ASR call ${C.asr.size}, generate ${C.generate.size}, env ${C.env.size}, wasm ${C.wasm.size})` + (C.miss.length ? ': NOT FOUND ' + C.miss.join('; ') + ' (a new library version: re-derive libContract)' : ''));
  });

  /* 1. the engine */
  await safe('the engine', async () => {
    /* what 4.3.2's progress_total hands over mid-download: its metadata pass sized the fp32 encoder, never fetched */
    const FILES = { 'config.json': { loaded: 2e3, total: 2e3 }, 'generation_config.json': { loaded: 0, total: 4e3 }, 'preprocessor_config.json': { loaded: 0, total: 1e3 },
      'onnx/encoder_model.onnx': { loaded: 0, total: 2.55e9 }, 'onnx/encoder_model_fp16.onnx': { loaded: 500e6, total: 1.27e9 }, 'onnx/decoder_model_merged_q4.onnx': { loaded: 100e6, total: 334e6 } };
    const PROG = [{ status: 'progress_total', loaded: 600002e3, total: 4154007e3, files: FILES }];
    const E = engineWorld(src, { f16: true, cachedRe: /encoder_model_fp16\.onnx$/, progress: PROG });
    const base = tmpBase().base;
    await E.run(`lyEngineLib(${J(base)})`);
    const s = E.lib.log.sets, last = k => { const x = s.filter(z => z[0] === k); return x.length ? x[x.length - 1][1] : undefined; };
    const once = k => s.filter(z => z[0] === k).length === 1;
    ok(last('allowLocalModels') === false && last('allowRemoteModels') === true && last('remoteHost') === 'https://huggingface.co/' && once('remoteHost') && E.run('LY_HOST') === 'https://huggingface.co/',
      'the library takes models only from huggingface.co (remoteHost set once, to LY_HOST), never from this site (allowLocalModels false)');
    ok(last('useBrowserCache') === true && last('useWasmCache') === false && last('backends.onnx.wasm.numThreads') === 1,
      'the browser keeps the model (useBrowserCache), no blob copy of the runtime (useWasmCache false: it would need blob: scripts), one thread');
    const wp = last('backends.onnx.wasm.wasmPaths') || {};
    ok(wp.mjs === base + 'vendor/transformers-4.3.2/ort-wasm-simd-threaded.asyncify.mjs' && wp.wasm === base + 'vendor/transformers-4.3.2/ort-wasm-simd-threaded.asyncify.wasm',
      `ONNX Runtime's files from vendor/ (not cdn.jsdelivr.net): ${J(wp).slice(0, 160)}`);
    const envKeys = s.map(z => z[0]).filter(k => !k.startsWith('backends.')), wasmKeys = s.map(z => z[0]).filter(k => k.startsWith('backends.onnx.wasm.')).map(k => k.slice(19));
    ok(!has(C.env, envKeys).length && !has(C.wasm, wasmKeys).length, `every env setting is the library's own name (${envKeys.length} env, ${wasmKeys.length} wasm)` + (has(C.env, envKeys).length || has(C.wasm, wasmKeys).length ? ': NOT the library\'s: ' + [...has(C.env, envKeys), ...has(C.wasm, wasmKeys)].join(', ') : ''));

    E.box.__seen = [];
    E.box.__onModel = (l, t, c) => E.box.__seen.push([l, t, c]);
    await E.run(`lyEngineLoad(${J(base)}, __onModel)`);
    const p = E.lib.log.pipeline[0] || { opts: {} };
    ok(p.task === 'automatic-speech-recognition' && p.id === 'onnx-community/whisper-large-v3-turbo' && p.opts.device === 'webgpu' && J(p.opts.dtype) === J({ encoder_model: 'fp16', decoder_model_merged: 'q4' }),
      `a chip with shader-f16: the ASR pipeline of ${p.id} on WebGPU, fp16 encoder + q4 decoder (${J(p.opts.dtype)})`);
    ok(/^[0-9a-f]{40}$/.test(p.opts.revision || '') && p.opts.revision === E.run('LY_REVISION'),
      `the model at one commit (review 6, R6-6): revision ${p.opts.revision}, not the moving "main"`);
    const asks = (E.lib.log.cacheAsks || []).map(a => a[1]);
    ok(asks.length === 2 && asks.every(u => u.startsWith('https://huggingface.co/onnx-community/whisper-large-v3-turbo/resolve/' + E.run('LY_REVISION') + '/onnx/')) && /encoder_model_fp16\.onnx$/.test(asks[0]),
      `"already on this computer?" looks for the files at that commit, as the library keeps them: ${asks.map(u => u.replace(/^.*\/resolve\//, '')).join(', ').slice(0, 140)}`);
    const pk = Object.keys(p.opts);
    ok(pk.length && !has(C.pipeline, pk).length, `pipeline()'s options are the library's own names (${pk.join(', ')})` + (has(C.pipeline, pk).length ? ': NOT the library\'s: ' + has(C.pipeline, pk).join(', ') : ''));
    const mb = E.box.__seen[E.box.__seen.length - 1] || [];
    ok(E.box.__seen.length === 2 && J(E.box.__seen[0]) === J([0, 0, false]) && mb[0] === 600002e3 && mb[1] === 2e3 + 4e3 + 1e3 + 1.27e9 + 334e6,
      `the download's "MB of MB" counts only the files this chip's dtype loads (review 6, R6-5): ${Math.round(mb[0] / 1e6)} of ${Math.round(mb[1] / 1e6)} MB, not of the library's ${Math.round(PROG[0].total / 1e6)} (its fp32 encoder is never fetched)`);
    const E2 = engineWorld(src, { f16: false });
    await E2.run(`lyEngineLoad(${J(base)}, () => {})`);
    const p2 = E2.lib.log.pipeline[0] || { opts: {} };
    ok(J(p2.opts.dtype) === J({ encoder_model: 'q4', decoder_model_merged: 'q4' }), `a chip without shader-f16: q4 + q4 (fp16 cannot run there): ${J(p2.opts.dtype)}`);
    const E3 = engineWorld(src, { gpu: false });
    let threw = null;
    try { await E3.run(`lyEngineLoad(${J(base)}, () => {})`); } catch(e){ threw = e; }
    ok(threw && threw.kind === 'nogpu' && !E3.lib.log.pipeline.length, 'no WebGPU: { kind: "nogpu" }, and the model is never asked for');

    /* the listening call */
    E.box.__win = [];
    const chunks = await E.run(`lyEngineListen(new Float32Array(16000 * 50), 'spanish', d => __win.push(d))`);
    const a = E.lib.log.asr[0] || {}, ak = Object.keys(a);
    ok(ak.length && !has(C.asr, ak).length, `the ASR call's options are the library's own names (${ak.join(', ')})` + (has(C.asr, ak).length ? ': NOT the library\'s (silently ignored): ' + has(C.asr, ak).join(', ') : ''));
    ok(a.chunk_length_s === 30 && a.stride_length_s === 5 && a.return_timestamps === true && a.task === 'transcribe' && a.language === 'spanish',
      `the ASR call: 30 s windows, 5 s stride, timestamps, transcribe, the language given (${J(a)})`);
    ok(J(E.box.__win) === J([1, 2]) && J(chunks) === J([{ start: 1, end: 3.5, text: ' Made up words here' }, { start: 4, end: 6, text: ' More made up words' }]) && E.run('typeof lyPipe.model.generate') === 'function' && !Object.prototype.hasOwnProperty.call(E.run('lyPipe.model'), 'generate'),
      `each window heard counted (${J(E.box.__win)}), the pieces handed back with their seconds, the model's own generate back after`);

    /* the language look */
    E.lib.log.generate.length = 0;
    const odds = await E.run(`lyEngineLang(new Float32Array(16000 * 40), [{ from: 0, to: 30 }, { from: 10, to: 40 }])`);
    const g = E.lib.log.generate, gk = [...new Set(g.flatMap(o => Object.keys(o)))];
    ok(g.length === 2 && g.every(o => o.max_new_tokens === 1 && o.return_timestamps === false && J(o.decoder_input_ids) === J([50258])) && E.lib.log.masked === 2 && J(odds) === J([1, 1]),
      `Auto: one token per look after <|startoftranscript|>, all but <|en|> and <|es|> masked (${E.lib.log.masked} left), the odds read (${J(odds)})`);
    ok(gk.length && !has(C.generate, gk).length, `generate's options for the look are the library's own names (${gk.join(', ')})` + (has(C.generate, gk).length ? ': NOT the library\'s: ' + has(C.generate, gk).join(', ') : ''));
  });

  /* 2. the Worker */
  await safe('the worker', async () => {
    const K = workerWorld(src, { f16: true, es: 3, en: 1 });
    K.box.onmessage({ data: { type: 'run', samples: new Float32Array(16000 * 12), lang: 'auto' } });
    await settle(60);
    const types = K.out.map(m => m.type + (m.stage ? ':' + m.stage : ''));
    const res = K.out.find(m => m.type === 'result');
    ok(types[0] === 'progress:gpu' && types.includes('progress:model') && types.includes('progress:lang') && types.indexOf('progress:lang') < types.indexOf('progress:listen') && types[types.length - 1] === 'result'
      && res && res.lang === 'es' && (K.lib.log.asr[0] || {}).language === 'spanish' && res.segments.length === 2,
      `the Worker on Auto: ${types.join(' → ')}; Spanish heard, so the call asks for "spanish"`);
    const K2 = workerWorld(src, { f16: true });
    K2.box.onmessage({ data: { type: 'run', samples: [1, 2, 3], lang: 'en' } });
    K2.box.onmessage({ data: { type: 'other', samples: new Float32Array(10) } });
    await settle(10);
    ok(!K2.out.length, 'the Worker ignores anything but { type: "run", samples: Float32Array }');
    const K3 = workerWorld(src, { f16: true, loadThrow: C.httpWords['404'] + ': "https://huggingface.co/x/resolve/' + 'a'.repeat(40) + '/onnx/encoder_model_fp16.onnx".' });
    K3.box.onmessage({ data: { type: 'run', samples: new Float32Array(16000 * 5), lang: 'en' } });
    await settle(30);
    const er = K3.out.find(m => m.type === 'error');
    ok(er && er.kind === 'missing' && /^Could not locate file: "https/.test(er.message), `a file the hub does not have (404): an error of kind "${er && er.kind}" with the library's words`);
    /* review 6, R6-6: every HTTP error the library can throw, in ITS words (read from the vendored source), sorted */
    const kinds = {};
    for(const [code, words] of Object.entries(C.httpWords)) kinds[code] = K3.box.lyErrorKind(undefined, words + ': "https://huggingface.co/x/resolve/r/f.onnx".');
    kinds['429'] = K3.box.lyErrorKind(undefined, 'Error (429) occurred while trying to load file: "https://huggingface.co/x".');
    const want = code => code === '404' || code === '401' ? 'missing' : code === '403' ? 'download' : 'host';
    const wrong = Object.entries(kinds).filter(([code, k]) => k !== want(code));
    ok(Object.keys(kinds).length >= 10 && !wrong.length, `every HTTP error the library words (${Object.keys(kinds).length}): 404 and 401 "missing" (the model is not there), 403 "download" (a filter), the rest "host"` + (wrong.length ? ': WRONG ' + J(wrong) : ''));
    const k2 = ['Failed to fetch', 'NetworkError when attempting to fetch resource.', 'net::ERR_INTERNET_DISCONNECTED', 'Failed to allocate a buffer: out of memory', 'GPUDevice was lost', 'Something odd'].map(t => K3.box.lyErrorKind(undefined, t));
    ok(J(k2) === J(['download', 'download', 'download', 'memory', 'gpu', 'other']), `the browser's own failures: ${J(k2)}`);
  });

  /* 3. the page */
  await safe('the page', async () => {
    const P = pageWorld(src);
    const readies = () => P.posted.filter(p => p.msg && p.msg.type === 'ready');
    ok(readies().length === 1 && readies()[0].target === ORIGIN && P.els.pick.hidden && /Waiting for the recording/.test(P.els.status.textContent),
      `opened by the console: "ready" to its opener with this site's origin (${readies()[0] && readies()[0].target}), the file picker hidden`);
    P.send({ gc: 'lyrics', type: 'hello' }, { origin: 'https://elsewhere.example' });
    P.send({ gc: 'lyrics', type: 'hello' }, { source: {} });
    ok(readies().length === 1, 'a "hello" from another origin, or from another window of this site, is not answered');
    P.send({ gc: 'lyrics', type: 'hello' });
    ok(readies().length === 2 && readies()[1].target === ORIGIN, 'a "hello" from its opener is answered, with this site\'s origin');
    const P2 = pageWorld(src);
    const b = new Uint8Array(64).fill(7).buffer;
    P2.send({ gc: 'lyrics', type: 'job', id: 'j1', lang: 'en', name: 'x.mp3', bytes: b }, { origin: 'https://elsewhere.example' });
    P2.send({ gc: 'lyrics', type: 'job', id: 'j2', lang: 'en', name: 'x.mp3', bytes: b }, { source: {} });
    await settle();
    ok(!P2.workers.length && P2.els.from.hidden, 'a job from another origin, or from another window of this site, is not run (no Worker made)');

    const P3 = pageWorld(src);
    P3.job('job-1');
    await settle(80);
    const w = P3.workers[0];
    const run = w && w.got[0];
    ok(w && run && run.type === 'run' && run.lang === 'auto' && run.samples instanceof Float32Array && Math.abs(run.samples.length / 16000 - 17) < 0.6,
      `the job: decoded at 16 kHz, the silent lead-in and tail cut (${run ? (run.samples.length / 16000).toFixed(2) : '?'} s of 20), handed to the Worker with the language`);
    const toC = P3.posted.filter(p => p.msg && p.msg.type !== 'ready');
    ok(toC.length >= 5 && toC.every(p => p.target === ORIGIN && p.msg.gc === 'lyrics' && p.msg.id === 'job-1'),
      `every message to the console (${toC.length}: ${[...new Set(toC.map(p => p.msg.type))].join(', ')}) goes with this site's origin and the job's id, never '*'`);
    const done = toC.find(p => p.msg.type === 'done');
    ok(done && done.msg.text === 'Made up words of a song\nAnother made up line here' && done.msg.lang === 'en' && done.msg.lines.length === 2 && P3.els.words.value === done.msg.text && !P3.els.result.hidden,
      `the words shown on the page and sent back: "${done && done.msg.text.replace(/\n/g, ' / ')}"`);
    ok(done && Array.isArray(done.msg.dropped) && done.msg.dropped.length === 1 && done.msg.dropped[0].why === 'credit' && done.msg.dropped[0].start === 9.5 && /^<img src=x onerror=alert\(1\)> Thanks for watching$/.test(done.msg.dropped[0].text),
      `the lines left out go back with the words, each with its text, second and reason (review 6, R6-2: the Quick song page lists them): ${J(done && done.msg.dropped).slice(0, 120)}`);
    const li = P3.els.droppedlist.kids;
    ok(li.length === 1 && /<img src=x onerror=alert\(1\)>/.test(li[0].textContent) && P3.made.every(e => !e.htmlSet) && Object.values(P3.els).every(e => !e.htmlSet) && !P3.els.dropped.hidden,
      `the left-out lines drawn as text (a line with markup stays text, innerHTML never set): "${li[0] && li[0].textContent.slice(0, 70)}"`);
    P3.send({ gc: 'lyrics', type: 'took', id: 'job-1' });
    ok(/Sent to the Quick song page/.test(P3.els.status.textContent), `"took": the page says the words reached the Quick song page ("${P3.els.status.textContent.slice(-70)}")`);

    const P6 = pageWorld(src, { replies: [{ type: 'progress', stage: 'gpu' }, { type: 'error', kind: 'missing', message: 'Could not locate file: "https://huggingface.co/m/resolve/' + 'b'.repeat(40) + '/onnx/encoder_model_fp16.onnx".' }] });
    P6.job('job-6');
    await settle(60);
    const e6 = P6.els.error.textContent, sent6 = P6.posted.find(p => p.msg && p.msg.type === 'error');
    ok(!P6.els.error.hidden && /^The model could not be found at huggingface\.co, at the version this page asks for: its files have moved or been taken down\. Pressing again will not help; send Claude this whole message\. \(Could not locate file: "https:\/\/huggingface\.co\/m\/resolve\//.test(e6) && !/internet/.test(e6)
      && sent6 && sent6.msg.kind === 'missing' && sent6.msg.line === e6,
      `the model's files not on the host: said plainly with the address, not "check the internet", and the same line to the console: "${e6.slice(0, 90)}…"`);
    /* review 6, R6-9: the 'other' line points at what it says to send, and says nothing to send when there is none */
    const odd = [];
    for(const message of ['the Worker stopped: boom', '']){
      const P7 = pageWorld(src, { replies: [{ type: 'progress', stage: 'gpu' }, { type: 'error', kind: 'other', message }] });
      P7.job('job-7');
      await settle(60);
      odd.push(P7.els.error.textContent);
    }
    ok(J(odd) === J(['Something went wrong. Press again; if it happens again, send Claude this whole message. (the Worker stopped: boom)', 'Something went wrong. Press again.']),
      `something unexpected: "${odd[0]}"; with no words to send: "${odd[1]}"`);
    const P4 = pageWorld(src, { hold: 3 });
    P4.job('job-2');
    await settle(40);
    P4.send({ gc: 'lyrics', type: 'cancel', id: 'other-id' });
    const alive = P4.workers[0] && !P4.workers[0].terminated;
    P4.send({ gc: 'lyrics', type: 'cancel', id: 'job-2' });
    ok(alive && P4.workers[0].terminated && /Stopped from the Quick song page/.test(P4.els.status.textContent) && !P4.els.pick.hidden,
      'a cancel with another id changes nothing; the console\'s cancel ends the Worker at once and gives the picker back');
    /* review 6, R6-10: the console tells a reload from a second answer by the page load's mark, and hears 'alive' while
       the job runs */
    const marks = [...new Set(readies().map(r => r.msg.page))], other = pageWorld(src).posted.find(p => p.msg && p.msg.type === 'ready');
    ok(marks.length === 1 && typeof marks[0] === 'string' && marks[0].length >= 6 && other && other.msg.page !== marks[0],
      `"ready" carries this page load's mark, the same in every answer (${J(marks)}), another load's differs`);
    const P5 = pageWorld(src, { hold: 3 });
    P5.job('job-5');
    await settle(40);
    await P5.tick(35000);
    const beats = P5.posted.filter(p => p.msg && p.msg.type === 'alive');
    ok(beats.length === 3 && beats.every(p => p.msg.id === 'job-5' && p.target === ORIGIN), `while the job runs, "alive" with its id every 10 s (${beats.length} in 35 s, to this site's origin)`);
    P5.send({ gc: 'lyrics', type: 'cancel', id: 'job-5' });
    await P5.tick(35000);
    ok(P5.posted.filter(p => p.msg && p.msg.type === 'alive').length === 3, 'after the job ends, no more "alive"');
  });
  return out;
}

/* Broken copies: each must turn at least one case red. [file key, name, from, to] */
const BREAKS = [
  ['page', 'W1 the origin of a message not checked', 'if(e.origin !== location.origin || !m ||', 'if(!m ||'],
  ['page', "W2 the words sent to any origin ('*')", "o.postMessage(Object.assign({ gc: 'lyrics', id: lyConsole.id }, msg), location.origin)", "o.postMessage(Object.assign({ gc: 'lyrics', id: lyConsole.id }, msg), '*')"],
  ['page', 'W3 the source of a message not checked (any window of this site)', 'if(!o || e.source !== o) return;', ''],
  ['page', 'W4 the left-out lines drawn as HTML', 'li.textContent = `${lyClock(d.start)}', 'li.innerHTML = `${lyClock(d.start)}'],
  ['engine', 'G4 remoteHost set again, to another host', 'env.remoteHost = LY_HOST;', "env.remoteHost = LY_HOST; env.remoteHost = 'https://evil.example/';"],
  ['engine', 'G5 local models allowed', 'env.allowLocalModels = false;', 'env.allowLocalModels = true;'],
  ['engine', 'G6 the wasm blob cache on', 'env.useWasmCache = false;', 'env.useWasmCache = true;'],
  ['engine', 'G7 wasmPaths not set (cdn.jsdelivr.net)', "env.backends.onnx.wasm.wasmPaths = { mjs: base + LY_LIB + 'ort-wasm-simd-threaded.asyncify.mjs', wasm: base + LY_LIB + 'ort-wasm-simd-threaded.asyncify.wasm' };", ''],
  ['engine', 'G8 the shader-f16 test inverted', "adapter.features.has('shader-f16') ? LY_DTYPES.f16 : LY_DTYPES.f32", "adapter.features.has('shader-f16') ? LY_DTYPES.f32 : LY_DTYPES.f16"],
  ['engine', 'G14 language passed as lang', "task: 'transcribe', language });", "task: 'transcribe', lang: language });"],
  ['engine', 'G15 return_timestamps misspelt', 'return_timestamps: true, task', 'return_timestamp: true, task'],
  ['engine', 'G16 chunk_length_s misspelt', 'chunk_length_s: LY_WIN_SEC', 'chunk_length: LY_WIN_SEC'],
  ['engine', 'an env setting misspelt (useWasmCaches)', 'env.useWasmCache = false;', 'env.useWasmCaches = false;'],
  ['engine', 'the look asks for more than one token', 'max_new_tokens: 1,', 'max_new_token: 1,'],
  ['engine', 'a pipeline option misspelt (devices)', "device: 'webgpu', dtype,", "devices: 'webgpu', dtype,"],
  ['worker', 'Auto never looks for the language', "let pick = m.lang === 'en' || m.lang === 'es' ? m.lang : null;", "let pick = m.lang === 'es' ? 'es' : 'en';"],
  ['page', 'R6-2 only the count of the left-out lines sent', "lang, dropped })){", "lang, dropped: dropped.length })){"],
  ['page', 'R6-10 no "alive" while the job runs', "if(lyConsole && lyJob) lyToConsole({ type: 'alive' });", ""],
  ['page', 'R6-10 "ready" without the page load\'s mark', "{ gc: 'lyrics', type: 'ready', page: LY_PAGE }", "{ gc: 'lyrics', type: 'ready' }"],
  ['engine', 'R6-5 the library\'s total, the fp32 encoder in it', "const b = p.files ? lyModelBytes(p.files, dtype) : { loaded: p.loaded, total: p.total };", "const b = { loaded: p.loaded, total: p.total };"],
  ['engine', 'R6-5 every onnx file counted', "if(path.startsWith('onnx/') && !own.some(o => path.startsWith(o))) continue;", ""],
  ['page', 'R6-9 "send Claude this whole message" with nothing to send', "kind === 'other' && !detail ? LY_OTHER_BARE : ", ""],
  ['engine', 'R6-6 the model read from main', "device: 'webgpu', dtype, revision: LY_REVISION,", "device: 'webgpu', dtype,"],
  ['engine', 'R6-6 the cache looked up at main', "/resolve/${encodeURIComponent(revision)}/onnx/", "/resolve/main/onnx/"],
  ['shape', 'R6-6 a 404 called a download failure', "if(/could not locate file|unauthorized access to file|", "if(/^$|"],
  ['page', 'R6-6 the missing line without the address', "kind === 'missing' || kind === 'host' || kind === 'gpu') ? ' (' + detail + ')'", "kind === 'gpu') ? ' (' + detail + ')'"],
  ['shape', 'R6-8 memory errors called other', "exceeds the max/i.test(t)) return 'memory';", "exceeds the max/i.test(t)) return 'other';"],
  ['page', "a cancel read whatever its job id", "if(!lyConsole || m.id !== lyConsole.id) return;", "if(!lyConsole) return;"],
];

async function main(){
  const args = process.argv.slice(2);
  if(!LOADER){ console.log('lyrics-page-sim: this Node has no vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER (Node 21.7 or later is needed)'); return 1; }
  const src = Object.fromEntries(Object.entries(FILES).map(([k, f]) => [k, readFileSync(join(ROOT, f), 'utf8')]));
  const C = libContract(readFileSync(join(ROOT, LIB_FILE), 'latin1'));
  tmpBase();
  const t0 = Date.now();
  let out;
  try { out = await runCases(src, C); }
  catch(e){ console.log('lyrics-page-sim: the code would not run: ' + (e && e.stack || e)); return 1; }
  for(const r of out) console.log(`  ${r.ok ? '✓' : '✗'} ${r.name}`);
  const fails = out.filter(r => !r.ok).length;
  console.log(`lyrics-page-sim: ${out.length} cases, ${fails} failed (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  let missed = 0;
  if(args.includes('--breaks')){
    console.log('\n== broken copies of lyrics/page.js, worker.js, engine.js (each must turn at least one case red)');
    for(const [key, name, from, to] of BREAKS){
      const n = src[key].split(from).length - 1;
      if(n !== 1){ console.log(`  ✗ ${name}: its text is in ${FILES[key]} ${n} times (must be once)`); missed++; continue; }
      let red = null;
      try { red = (await runCases(Object.assign({}, src, { [key]: src[key].replace(from, () => to) }), C)).find(r => !r.ok); } catch(e){ red = { name: 'threw: ' + String(e && e.message || e).slice(0, 80) }; }
      if(red) console.log(`  ✓ caught: ${name} — ${red.name.slice(0, 110)}`); else { console.log(`  ✗ NOT caught: ${name}`); missed++; }
    }
    console.log(`${missed ? '✗' : '✓'} ${BREAKS.length - missed} of ${BREAKS.length} breaks caught`);
  }
  return fails || missed ? 1 : 0;
}
/* exit once stdout has flushed (a pipe on macOS writes asynchronously; checks.mjs reads the last line) */
if(resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)){ const code = await main(); process.stdout.write('', () => process.exit(code)); }
