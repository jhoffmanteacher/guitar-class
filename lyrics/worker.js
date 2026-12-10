/* ── lyrics.html's Worker (quick songs stage 4, the words by listening, 2026-12-10) ──────────────────────────────────
   Made by lyrics/page.js from a blob that sets self.LY_BASE (the site's address) and loads this file, so it runs under
   lyrics.html's Content-Security-Policy. It loads lyrics/shape.js (the windows, the language looks) and
   lyrics/engine.js (the ONLY code that touches transformers.js: lyEngineLoad, lyEngineLang, lyEngineListen; the shots
   tool serves a stand-in engine at that address). One job, then the page terminates it.
     page → here   { type: 'run', samples: Float32Array (16 kHz mono, the silent lead-in and tail already cut), lang:
                     'auto' | 'en' | 'es' }
     here → page   { type: 'progress', stage: 'gpu' | 'model' | 'lang' | 'listen', cached, loaded, total, done, of }
                   { type: 'result', segments: [{ start, end, text }] (seconds of the samples), lang: 'en' | 'es' }
                   { type: 'error', kind, message }
   Auto: the library has no language detection of its own (it takes every song for English), so the engine asks the
   model "English or Spanish?" at up to 3 places (lyLangWindows) and the sum of its answers decides (lyLangPick). */
/* global LY_BASE */
importScripts(LY_BASE + 'lyrics/shape.js', LY_BASE + 'lyrics/engine.js');

async function lyWorkerRun(m){
  const say = p => postMessage(Object.assign({ type: 'progress' }, p));
  const samples = m.samples, sec = samples.length / LY_RATE;
  say({ stage: 'gpu' });
  await lyEngineLoad(LY_BASE, (loaded, total, cached) => say({ stage: 'model', loaded, total, cached }));
  let pick = m.lang === 'en' || m.lang === 'es' ? m.lang : null;
  if(!pick){
    say({ stage: 'lang' });
    pick = lyLangPick(await lyEngineLang(samples, lyLangWindows(sec)));
  }
  const of = lyWindows(sec);
  say({ stage: 'listen', done: 0, of });
  const segments = await lyEngineListen(samples, lyLangOf(pick), done => say({ stage: 'listen', done: Math.min(done, of), of }));
  postMessage({ type: 'result', segments, lang: pick });
}
self.onmessage = e => {
  const m = e.data;
  if(!m || m.type !== 'run' || !(m.samples instanceof Float32Array)) return;
  lyWorkerRun(m).catch(err => {
    const message = String((err && (err.message || err.why)) || err || '').slice(0, 300);
    postMessage({ type: 'error', kind: lyErrorKind(err && err.kind, message), message });
  });
};
