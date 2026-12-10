/* lyrics-standin-engine.js — a STAND-IN for lyrics/engine.js (quick songs stage 4, 2026-12-10), served at that
   address by the test tools (tools/quick-song-console-shots.mjs through tools/quick-song-lyrics-walk.mjs), never by
   the site. The real engine needs the model from huggingface.co, which tests never reach. Same three calls, the same
   messages back; what it does is set by the tool: it reads LY_BASE + '__standin.json' (served by the tool, this
   site's own origin, so lyrics.html's policy allows it), each time it needs to know:
     { gpu: true | false,           false: refused as the real engine refuses (no WebGPU adapter)
       fail: null | 'download' | 'missing' | 'memory',   thrown at the model stage, with the words the library (or the
                                    browser) would use
       cached: false,               the model already on this computer
       totalMb: 1603,               the model's size in the status line
       odds: [ ... ],               Auto's looks (log odds of Spanish over English)
       pieces: [{ start, end, text }],   what it "hears" (seconds of the samples it was handed)
       hold: null | 'model' | 'listen' }  waits at that stage (model at a quarter, listen after one window) until the
                                    tool clears it, so a screenshot can be taken while it works
   Made-up words only. */
/* global LY_BASE */
const LY_STANDIN = { calls: [] };
async function lySiScenario(){ return (await fetch(LY_BASE + '__standin.json', { cache: 'no-store' })).json(); }
const lySiSleep = ms => new Promise(r => setTimeout(r, ms));
async function lySiHold(stage){ for(;;){ const s = await lySiScenario(); if(s.hold !== stage) return s; await lySiSleep(100); } }

async function lyEngineLoad(base, onModel){
  const s = await lySiScenario();
  LY_STANDIN.calls.push('load');
  if(!s.gpu) throw { kind: 'nogpu', message: 'no WebGPU adapter (stand-in)' };
  const total = (s.totalMb || 1603) * 1e6;
  onModel(0, 0, !!s.cached);
  for(let k = 1; k <= 4; k++){
    await lySiSleep(60);
    onModel(total * [0, 0.257, 0.5, 0.75, 1][k], total, !!s.cached);
    if(k === 1){
      await lySiHold('model');
      if(s.fail === 'download') throw new TypeError('Failed to fetch');
      if(s.fail === 'missing') throw new Error('Could not locate file: "https://huggingface.co/onnx-community/whisper-large-v3-turbo/resolve/360ebcde2559d60bb474678be3c1de9ef347d01a/onnx/encoder_model_fp16.onnx".');
      if(s.fail === 'memory') throw new Error('Failed to allocate a buffer: out of memory');
    }
  }
  return { dtype: { encoder_model: 'fp16', decoder_model_merged: 'q4' } };
}
async function lyEngineLang(samples, windows){
  const s = await lySiScenario();
  LY_STANDIN.calls.push('lang:' + windows.length);
  await lySiSleep(50);
  return windows.map((w, i) => (s.odds || [])[i] == null ? -1 : s.odds[i]);
}
async function lyEngineListen(samples, language, onWindow){
  LY_STANDIN.calls.push('listen:' + language);
  const of = lyWindows(samples.length / LY_RATE);
  for(let k = 1; k <= of; k++){
    await lySiSleep(40);
    onWindow(k);
    if(k === 1) await lySiHold('listen');
  }
  const s = await lySiScenario();
  return (s.pieces || []).map(p => ({ start: p.start, end: p.end, text: p.text }));
}
