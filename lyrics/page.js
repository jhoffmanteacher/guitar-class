/* ── lyrics.html: the page (quick songs stage 4, the words by listening, 2026-12-10) ───────────────────────────────
   Two ways in:
   - ON ITS OWN (its address, no '#console'): choose an mp3, a language (Auto, English, Spanish), "Write the words";
     the words appear with Copy.
   - FROM THE CONSOLE (teacher-quicksong-lyrics.js opens 'lyrics.html#console' in a new tab): the Quick song page hands
     over the recording's bytes and the language by postMessage (a transferable ArrayBuffer), and gets the words back
     the same way. Same origin both ways: a message is taken only from this tab's opener (e.source) with this site's
     origin (e.origin), and only with the id of the job it handed over. THE MESSAGES, all { gc: 'lyrics', type, ... }:
       here → console  ready { page } (this page is listening: on load, and as the answer to hello; page marks this
                            load, so the console tells a reload from a second answer)
                       alive { id }               every LY_BEAT_MS while the console's job runs (review 6, R6-10)
                       status { id, text, pct }   the line this page shows (pct 0..1 or null)
                       done { id, text, lines: [{ text, start, end }], lang, dropped: [{ text, start, why }] (the lines left
                            out as made up, at most LY_DROPPED_SENT: the Quick song page lists them too, review 6 R6-2) }
                       error { id, kind, line }   the line this page shows
                       stopped { id }             Cancel pressed here
       console → here  hello (are you there? the console asks until ready comes: a tab it opened before is reused)
                       job { id, lang, name, bytes }
                       cancel { id }              the Quick song page was left, its recording changed, or Cancel
                       took { id }                the words reached the Quick song page
     Whatever happens, the words also stay on THIS page with Copy: when the console tab is gone (no opener, or no
     'took' within LY_TOOK_MS) this page says so.
   THE WORK: the mp3 decoded here at 16 kHz (OfflineAudioContext), made mono; the silent lead-in and tail cut off
   (lyrics/shape.js: lyFrames, lySilence, lyTrim); the rest handed to a Worker (lyrics/worker.js, which loads
   lyrics/engine.js, the only code that touches transformers.js), so this tab and the console stay quick. The Worker is
   made from a blob, so it runs under THIS page's Content-Security-Policy (a Worker loaded from its own address would
   run under none: the site sends no CSP header). Cancel, a new job, or leaving the page ends the Worker at once
   (terminate). The heard pieces come back with their seconds; lyShape makes the words.
   Nothing is stored by this page: no localStorage, no Firestore, no sign-in. The only things kept are the model files,
   in the browser's own cache (transformers.js: 'transformers-cache'), and the site's own service worker's copies of
   this page's files. Console text, English only. */
const LY_TOOK_MS = 3000;        // the Quick song page answers 'took' this soon, or it is taken to be gone
const LY_DROPPED_SENT = 200;    // the left-out lines sent back, at most
const LY_BEAT_MS = 10000;       // 'alive' to the console this often while its job runs (it gives up after a long silence)
const LY_PAGE = Math.random().toString(36).slice(2, 10);   // this page load's mark, in 'ready'
const LY_LINES = {
  nogpu: 'This browser cannot use the computer\'s graphics chip (WebGPU), and without it Whisper is far too slow to be worth it. Use Chrome or Edge, up to date, on a computer from the last few years.',
  download: 'The model did not download: the internet connection dropped, or this network blocks huggingface.co (a school filter may). Check the connection, then press again: the files that finished are kept.',
  missing: 'The model could not be found at huggingface.co, at the version this page asks for: its files have moved or been taken down. Pressing again will not help; send Claude this whole message.',
  host: 'huggingface.co, where the model comes from, answered with an error. Press again in a few minutes; if it keeps happening, send Claude this whole message.',
  memory: 'This computer ran out of memory for the model. Close other tabs and programs, then press again, or use a computer with more memory.',
  gpu: 'The graphics chip stopped while Whisper was working. Press again; if it happens again, restart the browser.',
  decode: 'This file could not be read as a recording. Pick an mp3.',
  silent: 'The recording is silent: there are no words to hear.',
  long: 'This recording is longer than 10 minutes; this page hears songs up to 10 minutes.',
  big: 'This file is over 60 MB; a song\'s mp3 is far smaller.',
  other: 'Something went wrong. Press again; if it happens again, send Claude this whole message.',
};
const LY_OTHER_BARE = 'Something went wrong. Press again.';   // 'other' with no words to send (review 6, R6-9)
const LY_WHY = { credit: 'a credit Whisper makes up', tag: 'a sound tag', silence: 'heard in silence', filler: 'a lone word where the music is not', loop: 'the same line again sooner than it could be sung', cut: 'cut short in the words above: the same words over and over' };
const LY_LANG_NAME = { en: 'English', es: 'Spanish' };

let lyJob = null;           // the work in hand: { worker, url, consoleId }
let lyFile = null;          // on its own: the file chosen
let lyConsole = null;       // the console's job: { id, took, timer }

const lyEl = sel => document.querySelector(sel);
function lyBase(){ return new URL('.', document.baseURI).href; }
function lyMb(n){ return Math.round(n / 1e6).toLocaleString('en-US'); }
function lyClock(sec){ const s = Math.max(0, Math.floor(Number(sec) || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

/* ── To the console ── */
function lyOpener(){ try { return window.opener && !window.opener.closed ? window.opener : null; } catch(e){ return null; } }
function lyToConsole(msg){
  const o = lyOpener();
  if(!o || !lyConsole) return false;
  try { o.postMessage(Object.assign({ gc: 'lyrics', id: lyConsole.id }, msg), location.origin); return true; } catch(e){ return false; }
}
function lyReady(){ const o = lyOpener(); if(o){ try { o.postMessage({ gc: 'lyrics', type: 'ready', page: LY_PAGE }, location.origin); } catch(e){} } }

/* ── What the page shows ── */
function lySay(text, pct){
  lyEl('[data-ly-status]').textContent = text;
  const p = lyEl('[data-ly-progress]');
  if(pct == null) p.removeAttribute('value'); else p.value = Math.round(Math.max(0, Math.min(1, pct)) * 100);
  lyToConsole({ type: 'status', text, pct: pct == null ? null : pct });
}
function lyBusy(on){
  lyEl('[data-ly-run]').hidden = !on;
  lyEl('[data-ly-go]').disabled = on || !lyFile;
  lyEl('[data-ly-file]').disabled = on;
  lyEl('[data-ly-lang]').disabled = on;
}
function lyFail(e){
  const kind = e && e.kind && LY_LINES[e.kind] ? e.kind : lyErrorKind(e && e.kind, e && (e.message || e));
  if(kind === 'stopped') return;
  const detail = String((e && (e.message || (typeof e === 'string' ? e : ''))) || '').slice(0, 200);
  const line = kind === 'other' && !detail ? LY_OTHER_BARE : LY_LINES[kind] || LY_LINES.other;
  const box = lyEl('[data-ly-error]');
  box.textContent = line + (detail && (kind === 'other' || kind === 'download' || kind === 'missing' || kind === 'host' || kind === 'gpu') ? ' (' + detail + ')' : '');
  box.hidden = false;
  lyEl('[data-ly-status]').textContent = '';
  lyToConsole({ type: 'error', kind, line: box.textContent });
}
function lyProgress(m){
  if(m.stage === 'gpu') lySay('Checking this computer\'s graphics chip…', null);
  else if(m.stage === 'model'){
    const t = Number(m.total) || 0, l = Math.min(Number(m.loaded) || 0, t);
    if(m.cached) lySay('Loading the model from this computer…' + (t ? ' ' + Math.floor(l / t * 100) + '%' : ''), t ? l / t : null);
    else lySay(t ? `Getting the model (once): ${lyMb(l)} of ${lyMb(t)} MB` : 'Getting the model (once)…', t ? l / t : null);
  }
  else if(m.stage === 'lang') lySay('Listening for the language (English or Spanish)…', null);
  else if(m.stage === 'listen'){ const of = Math.max(1, Number(m.of) || 1), d = Math.min(of, Number(m.done) || 0); lySay(`Listening: ${Math.floor(d / of * 100)}%`, d / of); }
}
function lyShow(out, lang){
  const n = out.lines.filter(l => l.text).length;
  lyEl('[data-ly-words]').value = out.text;
  lyEl('[data-ly-copied]').textContent = '';
  const drop = lyEl('[data-ly-dropped]'), list = lyEl('[data-ly-droppedlist]');
  list.textContent = '';
  for(const d of out.dropped){
    const li = document.createElement('li');
    li.textContent = `${lyClock(d.start)}  “${d.text}”: ${LY_WHY[d.why] || d.why}`;
    list.appendChild(li);
  }
  lyEl('[data-ly-droppedsum]').textContent = `${out.dropped.length} line${out.dropped.length === 1 ? '' : 's'} left out`;
  drop.hidden = !out.dropped.length;
  lyEl('[data-ly-result]').hidden = false;
  const name = LY_LANG_NAME[lang] || '';
  lyEl('[data-ly-progress]').value = 100;
  lySay(n ? `Done: ${n} line${n === 1 ? '' : 's'} heard${name ? ', in ' + name : ''}.` : 'Done, but no words were heard (an instrumental, or the words too buried in the music).', 1);
}

/* ── The work ── */
/* The mp3 → its channels at 16 kHz (the browser resamples as it decodes). */
async function lyDecode(bytes){
  let buf;
  try { buf = await new OfflineAudioContext(1, 1, LY_RATE).decodeAudioData(bytes); }
  catch(e){ throw { kind: 'decode' }; }
  const chans = [];
  for(let c = 0; c < buf.numberOfChannels; c++) chans.push(buf.getChannelData(c));
  return chans;
}
/* The Worker: made from a blob (so this page's policy covers it), its script and the engine loaded by address. */
function lyWork(job, samples, lang){
  return new Promise((resolve, reject) => {
    const base = lyBase();
    const boot = 'self.LY_BASE = ' + JSON.stringify(base) + ';\nimportScripts(' + JSON.stringify(base + 'lyrics/worker.js') + ');\n';
    job.url = URL.createObjectURL(new Blob([boot], { type: 'text/javascript' }));
    try { job.worker = new Worker(job.url); } catch(e){ reject({ kind: 'other', message: 'the Worker would not start: ' + (e && e.message || e) }); return; }
    job.worker.onmessage = e => {
      const m = e.data || {};
      if(lyJob !== job) return;
      if(m.type === 'progress') lyProgress(m);
      else if(m.type === 'result') resolve(m);
      else if(m.type === 'error') reject({ kind: m.kind, message: m.message });
    };
    job.worker.onerror = e => { if(e && e.preventDefault) e.preventDefault(); reject({ kind: 'other', message: 'the Worker stopped: ' + (e && e.message || 'no reason given') }); };
    job.worker.postMessage({ type: 'run', samples, lang }, [samples.buffer]);
  });
}
/* Ends the work in hand at once (its Worker terminated); nothing it sends later is read. */
function lyStop(){
  const job = lyJob;
  lyJob = null;
  if(job){
    if(job.worker){ try { job.worker.terminate(); } catch(e){} }
    if(job.url){ try { URL.revokeObjectURL(job.url); } catch(e){} }
  }
  lyBusy(false);
}
/* bytes: an ArrayBuffer (handed over, or read from the file chosen); lang: 'auto' | 'en' | 'es'. */
async function lyRun(bytes, lang){
  lyStop();
  const job = { worker: null, url: null };
  lyJob = job;
  const live = () => lyJob === job;
  lyEl('[data-ly-error]').hidden = true;
  lyEl('[data-ly-result]').hidden = true;
  lyBusy(true);
  try {
    if(!(bytes && bytes.byteLength > 0) || bytes.byteLength > LY_MAX_BYTES) throw { kind: bytes && bytes.byteLength ? 'big' : 'decode' };
    lySay('Reading the recording…', null);
    const chans = await lyDecode(bytes);
    if(!live()) return;
    const mono = lyMono(chans), dur = mono.length / LY_RATE;
    if(dur > LY_MAX_SEC) throw { kind: 'long' };
    const sil = lySilence(lyFrames(mono, LY_RATE)), trim = lyTrim(sil.silent, dur);
    if(!trim) throw { kind: 'silent' };
    const samples = mono.slice(Math.floor(trim.from * LY_RATE), Math.ceil(trim.to * LY_RATE));
    const res = await lyWork(job, samples, lang);
    if(!live()) return;
    const segs = (Array.isArray(res.segments) ? res.segments : []).map(g => ({ start: Number(g.start) + trim.from, end: g.end == null ? null : Number(g.end) + trim.from, text: g.text }));
    const out = lyShape(segs, { silent: sil.silent, durSec: dur });
    lyShow(out, res.lang);
    lySend(out, res.lang);
  } catch(e){
    if(live()) lyFail(e);
  } finally {
    if(lyJob === job) lyStop();
  }
}
/* The words to the Quick song page, when it handed the recording over. */
function lySend(out, lang){
  if(!lyConsole) return;
  const c = lyConsole;
  const dropped = out.dropped.slice(0, LY_DROPPED_SENT).map(d => ({ text: String(d.text).slice(0, 200), start: d.start, why: d.why }));
  if(!lyToConsole({ type: 'done', text: out.text, lines: out.lines, lang, dropped })){
    lyEl('[data-ly-status]').textContent += ' The Quick song page is gone: copy the words here.';
    return;
  }
  c.timer = setTimeout(() => { if(lyConsole === c && !c.took) lyEl('[data-ly-status]').textContent += ' The Quick song page did not take them: copy the words here.'; }, LY_TOOK_MS);
}

/* ── Wiring ── */
window.addEventListener('message', e => {
  const m = e.data;
  if(e.origin !== location.origin || !m || typeof m !== 'object' || m.gc !== 'lyrics') return;
  const o = lyOpener();
  if(!o || e.source !== o) return;
  if(m.type === 'hello'){ lyReady(); return; }
  if(m.type === 'job'){
    if(typeof m.id !== 'string' || !m.id || m.id.length > 80 || !(m.bytes instanceof ArrayBuffer)) return;
    if(lyConsole && lyConsole.timer) clearTimeout(lyConsole.timer);
    lyConsole = { id: m.id, took: false, timer: 0 };
    const lang = m.lang === 'en' || m.lang === 'es' ? m.lang : 'auto';
    lyEl('[data-ly-from]').hidden = false;
    lyEl('[data-ly-fromname]').textContent = `${String(m.name || 'the recording').slice(0, 200)}, language ${lang === 'auto' ? 'Auto' : LY_LANG_NAME[lang]}`;
    lyEl('[data-ly-pick]').hidden = true;
    lyRun(m.bytes, lang);
    return;
  }
  if(!lyConsole || m.id !== lyConsole.id) return;
  if(m.type === 'cancel'){
    lyStop();
    lyConsole = null;
    lyEl('[data-ly-status]').textContent = 'Stopped from the Quick song page.';
    lyEl('[data-ly-pick]').hidden = false;
    return;
  }
  if(m.type === 'took'){
    lyConsole.took = true;
    lyEl('[data-ly-status]').textContent += ' Sent to the Quick song page; they are here too, to copy.';
  }
});
lyEl('[data-ly-file]').addEventListener('change', e => {
  const f = e.target.files && e.target.files[0];
  lyFile = f || null;
  lyBusy(!!lyJob);
});
lyEl('[data-ly-go]').addEventListener('click', async () => {
  if(!lyFile || lyJob) return;
  if(lyConsole && lyConsole.timer) clearTimeout(lyConsole.timer);
  lyConsole = null;
  lyEl('[data-ly-from]').hidden = true;
  let bytes;
  try { bytes = await lyFile.arrayBuffer(); } catch(e){ lyFail({ kind: 'decode' }); return; }
  lyRun(bytes, lyEl('[data-ly-lang]').value);
});
lyEl('[data-ly-cancel]').addEventListener('click', () => {
  if(!lyJob) return;
  lyStop();
  if(lyConsole){ lyToConsole({ type: 'stopped' }); lyConsole = null; lyEl('[data-ly-pick]').hidden = false; }
  lyEl('[data-ly-status]').textContent = 'Stopped.';
});
lyEl('[data-ly-copy]').addEventListener('click', async () => {
  const t = lyEl('[data-ly-words]'), said = lyEl('[data-ly-copied]');
  try { await navigator.clipboard.writeText(t.value); said.textContent = 'Copied.'; }
  catch(e){ t.select(); said.textContent = 'Press Ctrl+C (⌘C on a Mac) to copy the selected words.'; }
});
window.addEventListener('pagehide', () => lyStop());
setInterval(() => { if(lyConsole && lyJob) lyToConsole({ type: 'alive' }); }, LY_BEAT_MS);
if(location.hash === '#console'){
  if(lyOpener()){ lyEl('[data-ly-pick]').hidden = true; lyEl('[data-ly-status]').textContent = 'Waiting for the recording from the Quick song page…'; lyReady(); }
  else lyEl('[data-ly-status]').textContent = 'The Quick song page that opened this tab is gone: choose the mp3 here.';
}
