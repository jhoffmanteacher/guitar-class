/* ── lyrics.html's engine: Whisper through transformers.js (quick songs stage 4, 2026-12-10) ─────────────────────────
   THE ONLY CODE THAT TOUCHES THE LIBRARY. Loaded by lyrics/worker.js (importScripts) inside lyrics.html's Worker; the
   library is vendored (vendor/transformers-4.3.2/README.md: version, file hashes) and imported from this site only when
   the teacher presses the button. Three calls, nothing else:
     lyEngineLoad(base, onModel(loaded, total, cached))  the graphics chip checked (WebGPU, or { kind: 'nogpu' }), the
                                                         library imported, the model loaded (downloaded the first time;
                                                         onModel with the bytes so far, of all its files)
     lyEngineLang(samples, windows) → [log odds]         Auto: at each window ({ from, to } seconds), how much more the
                                                         model takes the singing for Spanish than for English
     lyEngineListen(samples, language, onWindow(done))   the pieces heard: [{ start, end, text }], seconds of samples;
                                                         onWindow after each 30-second window
   Cancel is the page's: it terminates the Worker (nothing here needs to stop itself).

   THE MODEL: onnx-community/whisper-large-v3-turbo (the ONNX build of OpenAI's whisper-large-v3-turbo, multilingual,
   from huggingface.co), on WebGPU, at ONE commit (LY_REVISION, review 6 R6-6: read from the model's file tree on
   huggingface.co, 2026-12-10: 360ebcd "Transformers.js - Enable external data format in Node.js", the latest; checks.mjs
   1gd pins it), so a file renamed or re-exported on its `main` cannot change or break what the page loads. 4.3.2's
   pipeline() still reads `main` for its file list and sizes (config.json, and the sizes for the progress total): if
   `main` lost the model, the page says the model could not be found. Its files (LY_DTYPES; sizes from the model's file list on huggingface.co, read
   2026-12-10):
     shader-f16 on the chip  encoder fp16 (1.27 GB) + decoder q4 (334 MB): about 1.6 GB, the mix the library's own
                             WebGPU Whisper examples use and the size Jonathan was told;
     no shader-f16           encoder q4 (425 MB) + decoder q4: about 0.76 GB (fp16 cannot run on such a chip).
   KNOWN RISK (transformers.js issue 1590, open on 2026-12-10): with v4 on WebGPU, the fp16 encoder of this model gave a
   song one long piece with words missing, where the fp32 encoder (2.55 GB) did much better. If the first real songs
   come back with whole lines missing, change LY_DTYPES.f16.encoder_model to 'fp32' (about 2.9 GB in all).
   No WebGPU: refused with one plain line (lyrics/page.js, 'nogpu'), not a smaller model: on the CPU here (one thread,
   the page is not cross-origin isolated) a 4-minute song would take many minutes even with a small model, and the
   small models make far more mistakes on sung words over music.
   DECODING: greedy (one beam: the fewest made-up lines, arXiv 2501.11378), 30-second windows overlapping 5 seconds
   each side (each window heard on its own, so a made-up line does not feed the next window), timestamps on (each
   piece's seconds), task transcribe, the language given or found (Auto). What Whisper still makes up is filtered
   after (lyrics/shape.js).
   THE LIBRARY'S SETTINGS: models only from LY_HOST (never this site: allowLocalModels off); the browser cache on (the
   model downloads once); the ONNX Runtime files from vendor/ (the library would take them from cdn.jsdelivr.net),
   loaded by address (useWasmCache off: its blob copy of the .mjs would need blob: scripts); one thread. */
const LY_LIB = 'vendor/transformers-4.3.2/';
const LY_HOST = 'https://huggingface.co/';
const LY_MODEL = 'onnx-community/whisper-large-v3-turbo';
const LY_REVISION = '360ebcde2559d60bb474678be3c1de9ef347d01a';   // the model's commit (above); a new one is re-pinned in 1gd with its reason
const LY_DTYPES = {
  f16: { encoder_model: 'fp16', decoder_model_merged: 'q4' },
  f32: { encoder_model: 'q4', decoder_model_merged: 'q4' },
};
let lyT = null, lyPipe = null;

/* The library, imported once and set up (tools/lyrics-engine-proof.mjs runs this very function in Chrome;
   tools/lyrics-page-sim.mjs in Node over a stand-in library, checking every setting's name against the library's). */
async function lyEngineLib(base){
  if(lyT) return lyT;
  const T = await import(base + LY_LIB + 'transformers.min.js'), env = T.env;
  env.allowLocalModels = false;
  env.allowRemoteModels = true;
  env.remoteHost = LY_HOST;
  env.useBrowserCache = true;
  env.useWasmCache = false;
  env.backends.onnx.wasm.wasmPaths = { mjs: base + LY_LIB + 'ort-wasm-simd-threaded.asyncify.mjs', wasm: base + LY_LIB + 'ort-wasm-simd-threaded.asyncify.wasm' };
  env.backends.onnx.wasm.numThreads = 1;
  lyT = T;
  return T;
}
/* Are this dtype's model files already in the browser's cache (the library keeps each under its address)? Only for the
   status line's words ("from this computer"). Read here rather than with the library's ModelRegistry.is_pipeline_cached:
   given a dtype per file, 4.3.2 looks for the fp32 encoder (tools/lyrics-engine-proof.mjs saw its metadata pass ask
   the hub for onnx/encoder_model.onnx before it loaded encoder_model_q4.onnx). */
const LY_DTYPE_SUFFIX = { fp32: '', fp16: '_fp16', q4: '_q4', q4f16: '_q4f16', int8: '_int8', uint8: '_uint8', q8: '_quantized', bnb4: '_bnb4' };
async function lyEngineCached(model, dtype, revision = LY_REVISION){
  try {
    const c = await caches.open('transformers-cache');
    for(const [name, d] of Object.entries(dtype)){
      if(!(await c.match(`${LY_HOST}${model}/resolve/${encodeURIComponent(revision)}/onnx/${name}${LY_DTYPE_SUFFIX[d] || ''}.onnx`))) return false;
    }
    return true;
  } catch(e){ return false; }
}
/* The download's bytes so far, of the files this dtype loads (review 6, R6-5): 4.3.2's progress_total adds up every
   file its metadata pass sized, and that pass, given a dtype per file, sizes the fp32 encoder (about 2.5 GB) that is
   never downloaded, so its total read about 2.5 times too large and stalled near 39%. Counted: the json files and the
   onnx files (with their external data) of this dtype's encoder and decoder. files: { path: { loaded, total } }. */
function lyModelBytes(files, dtype){
  const own = Object.entries(dtype).map(([name, d]) => `onnx/${name}${LY_DTYPE_SUFFIX[d] || ''}.onnx`);
  let loaded = 0, total = 0;
  for(const [path, f] of Object.entries(files || {})){
    if(path.startsWith('onnx/') && !own.some(o => path.startsWith(o))) continue;
    loaded += Number(f && f.loaded) || 0; total += Number(f && f.total) || 0;
  }
  return { loaded, total };
}
async function lyEngineLoad(base, onModel){
  const gpu = typeof navigator !== 'undefined' && navigator.gpu;
  const adapter = gpu ? await gpu.requestAdapter().catch(() => null) : null;
  if(!adapter) throw { kind: 'nogpu', message: gpu ? 'no WebGPU adapter' : 'no navigator.gpu' };
  const dtype = adapter.features && adapter.features.has('shader-f16') ? LY_DTYPES.f16 : LY_DTYPES.f32;
  await lyEngineLib(base);
  if(lyPipe) return { dtype };
  const cached = await lyEngineCached(LY_MODEL, dtype);
  onModel(0, 0, cached);
  lyPipe = await lyT.pipeline('automatic-speech-recognition', LY_MODEL, {
    device: 'webgpu', dtype, revision: LY_REVISION,
    progress_callback: p => {
      if(!p || p.status !== 'progress_total') return;
      const b = p.files ? lyModelBytes(p.files, dtype) : { loaded: p.loaded, total: p.total };
      onModel(b.loaded, b.total, cached);
    },
  });
  return { dtype };
}

async function lyEngineLang(samples, windows){
  const model = lyPipe.model, gc = model.generation_config, en = gc.lang_to_id['<|en|>'], es = gc.lang_to_id['<|es|>'];
  const odds = [];
  /* One token after <|startoftranscript|>: the language. Its two scores read, then only those two left. */
  class LyEnOrEs extends lyT.LogitsProcessor {
    _call(ids, logits){
      for(let i = 0; i < ids.length; i++){
        const d = logits[i].data;
        odds.push(d[es] - d[en]);
        for(let k = 0; k < d.length; k++) if(k !== en && k !== es) d[k] = -Infinity;
      }
      return logits;
    }
  }
  for(const w of windows){
    const part = samples.subarray(Math.floor(w.from * LY_RATE), Math.min(samples.length, Math.ceil(w.to * LY_RATE)));
    const { input_features } = await lyPipe.processor(part);
    const list = new lyT.LogitsProcessorList();
    list.push(new LyEnOrEs());
    await model.generate({ inputs: input_features, decoder_input_ids: [gc.decoder_start_token_id], max_new_tokens: 1, return_timestamps: false, logits_processor: list });
  }
  return odds;
}

async function lyEngineListen(samples, language, onWindow){
  const model = lyPipe.model, own = model.generate;
  let done = 0;
  /* The pipeline calls generate once per 30-second window, in order: each return is one window heard. */
  model.generate = async function(...args){ const r = await own.apply(this, args); onWindow(++done); return r; };
  try {
    const out = await lyPipe(samples, { chunk_length_s: LY_WIN_SEC, stride_length_s: LY_STRIDE_SEC, return_timestamps: true, task: 'transcribe', language });
    return (out && Array.isArray(out.chunks) ? out.chunks : []).map(c => ({ start: c.timestamp[0], end: c.timestamp[1], text: c.text }));
  } finally {
    delete model.generate;
  }
}
