/* ── New song: the PRACTICE CARD switch (the auto practice card, stage B, 2026-12-11) ────────────────────────────────
   Jonathan, 2026-12-11, the plan he picked: "One New song page (today's Quick song). A Practice card switch builds beat,
   bars, sections and Full/Power by itself; it stops only when it can't." The New song page is teacher-quicksong.js
   (the chart, the recording, the preview, Publish); this part is its switch, the engine run behind it
   (teacher-quicksong-card.js, tqcDraft), the questions it asks, the practice card's Publish and "Fix by hand".

   THE SWITCH "Practice card", off by default, drawn only when the page has a levelled recording and the chart has a
   chord line (typed, or guessed by listening). Off, the page is the chord sheet it always was. On:
     1. THE RUN (tqcuGo). Once typing stops (TQCU.wait), the engine makes the builder's own draft from the levelled
        recording and the chart: tqcDraft(a, his answers). It runs in a Worker (tqcuWorker: a blob that loads the same
        site files the engine's tools load, tools/quick-song-card-report.mjs loadEngine), so typing never waits on it;
        where a Worker cannot start it runs in this page once, and the line says so. The recording is read once per
        recording (the bytes levelled in this tab, or the stored copy read back by tqsListenFeat: one song download).
        A newer run supersedes an older one (cardGen: only the newest's result is used; a run waiting in line is
        dropped); leaving the page or the view stops it (tqcuStop) and coming back runs what is due.
     2. ONE LINE (tqcuSummary): "Practice card: 125 beats a minute, 4 beats a bar, 184 bars in 6 parts, Full and Power
        chords." Then the engine's ask, only when it asks, one at a time:
          'tap'    "Tap along with the beat (8 taps)": TAP (or the space bar) starts the recording on the first press;
                   eight taps the builder's tap fit (sbTapFit) takes run it again with { taps }; the sound stops on
                   every way out (tqcuStopSound, from sbStopSounds too: a hidden tab, another song, the view left).
          'meter'  three buttons: 3 beats, 4 beats, 6/8 in two → run again with { meter }.
          'chart'  the engine's own reasons in plain words, "Publish it as a chord sheet" (the switch off) and "Fix by
                   hand".
        UNSURE BARS (stage A decision 3, tqcuUnsure): two cheap tests per bar, each on the card's beats of the bar and
        the bars beside it. (1) Lined up with the onsets ±100 ms (sbLocalOffset): no shift stands out, or the music
        sits more than TQCU_UNSURE_MS off. (2) The same beats stretched or squeezed (0.8–1.25 of the grid's tempo) and
        slid up to half a beat line up with the onsets TQCU_UNSURE_GAIN times better than the grid's own (a record
        that slows or speeds there; test 1 alone misses a slowing end, where every shifted beat still finds a strum).
        Bad bars with at most one good bar between them make a stretch; the LONGEST of TQCU_UNSURE_MIN or more bars
        (never more than one line) says        (never more than one line) says "Check bars 178–184 by ear" with "Listen there": the recording from 2 s
        before its first bar with the builder's click (pcClick, as the Beat step's "Listen with clicks").
        The builder's "does not fit the builder / send to Claude" pins warning is never shown here (stage A decision
        2): the auto draft carries a pin on every bar that needs one. The 10-cent refusal is the page's, unchanged.
        Everything else is automatic: chords not taught yet kept (the card shows their diagrams), sections named from
        the chart's headers, Full and Power with the switch (Full where a chord has no power shape), the whole song.
     3. THE PREVIEW (teacher-quicksong.js tqsPvBuild): with a draft ready, the practice card students will get, the
        built-song expansion (builtSongExpand) of the exact doc Publish writes, drawn by caCardBodyHtml as the Song
        builder's Preview step draws it.
     4. PUBLISH (teacher-quicksong.js tqsPublish, the card branch): the recording first as before; then ONE
        transaction: builtSongs/{id} (sbDocOf of the draft), builtSongsMeta/list (teacherBsNextVer, the same "another
        tab changed it" refusal) and the builder draft songDrafts/{id} in the builder's own format (sbDraftDoc) plus
        auto: { text, at, conf } (the page's chart text, so the page opens it again), the stored draft checked as
        this page read it (sbDraftCheck). The switch off on a song published as a card publishes the sheet and deletes
        the draft in the same transaction; a sheet published again as a card writes its first draft.
     5. OPENING IT AGAIN (tqcuAutoOf): a published song whose draft has `auto` opens on this page with the switch on and
        the stored draft reused (no listening, no taps) while the chart text and the recording are the ones it was made
        from. The builder's own draft writer (sbDraftDoc) keeps no `auto`, so once Jonathan saves anything in the 7
        steps, the song is a builder song and opens there from then on.
     6. FIX BY HAND (tqcuFix): the draft this page would publish (or, with none, the chart and the recording) written
        as songDrafts/{id} (the recording uploaded first when this tab levelled it), then the Song builder's steps open
        on it (Beat, or Chart when the chart was the question); a published song's steps open as Edit does. Going back
        without saving anything there opens this page again.
   WRITES: only from Publish and Fix by hand (above), and the recording's upload; never progress/{uid} or config/class.
   tools/quick-song-console-sim.mjs block 18 (tools/quick-song-card-cases.mjs) checks the exact documents each action
   writes. Console text is English only; every value from the store or a file is escaped where it is drawn; buttons
   carry data-* only (data-sb-act, routed by sbClick → tqsAct → tqcuAct).

   THE PURE PART (tqcuSolve, tqcuUnsure, tqcuSummaryOf) touches no page state: the Worker runs it, and so does the
   sim. Everything above it in this file runs in the console page only. */
const TQCU = { worker: true, wait: 700 };   // the engine in a Worker (the console sim runs it in line); ms after typing stops
const TQCU_UNSURE_MS = 60;             // the music this far off the card's grid at a bar: the bar is unsure
const TQCU_UNSURE_MIN = 2;             // bars in a stretch, at least, for the "check by ear" line
const TQCU_UNSURE_GAIN = 1.2;          // test 2: a stretched or squeezed grid fits the onsets this many times better
/* Measured (scratch, 24 site recordings with their true bar lines + 10 synthetic): the four Sweet Child files' slowing
   end (true bars 178–184) → 178–184, 176–184, 180–182, 179–184; synthetic ritardandos all four caught; no line on
   the 6 steady recordings without a bad bar (House of the Rising Sun, De Colores, Cielito Lindo) nor on the 6
   synthetic steady songs; misses: the Cure's last bars and Luna's free intro (a line elsewhere in those songs). */
const TQCU_TAPS = 8;                   // taps asked for
const TQCU_TAPS_MAX = 16;              // taps kept before they start again
const TQCU_LISTEN_LEAD = 2;            // "Listen there" starts this many seconds before the first unsure bar
/* The files the Worker loads, in the console's own order (the engine's tools load the same: quick-song-card-report.mjs). */
const TQCU_FILES = ['i18n.js', 'guitar-diagrams.js', 'app/songfiles.js', 'app/builtsongs.js', 'app/quicksongs.js', 'teacher-sb-dsp.js',
  'teacher-sb-beat.js', 'teacher-sb-chart.js', 'teacher-quicksong-listen.js', 'teacher-quicksong-card.js', 'teacher-quicksong-cardui.js'];

/* ══ The pure part (the Worker and the sim run it) ══════════════════════════════════════════════════════════════ */
/* a: { E, mono, fs, durationSec, feat } kept per recording (tqcDraft keeps its bass vector on it); job: { text, title,
   artist, audio, ans: { taps?, meter?, bpm? } }. → { ask, draft, tempoWhy, chartWhy, unsure, summary } (plain values). */
function tqcuSolve(a, job){
  a.text = job.text; a.title = job.title; a.artist = job.artist; a.audio = job.audio;
  const ans = job.ans || {}, r = tqcDraft(a, { taps: ans.taps || null, meter: ans.meter || null, bpm: ans.bpm || null });
  const out = { ask: r.ask || null, draft: r.draft ? JSON.parse(JSON.stringify(r.draft)) : null,
    tempoWhy: r.beat && Array.isArray(r.beat.why) ? r.beat.why.slice() : [], chartWhy: r.bars && Array.isArray(r.bars.why) ? r.bars.why.slice() : [],
    unsure: null, summary: '' };
  if(out.draft){
    const n = out.draft.chart.sections.reduce((m, s) => m + s.bars.length, 0);
    out.unsure = tqcuUnsure(a.E, out.draft.beat, n);
    out.summary = tqcuSummaryOf(out.draft);
  }
  return out;
}
/* Bars the card's grid is not backed by the recording (the header's UNSURE BARS) → { from, to } (card bars, 1-based)
   or null. */
function tqcuUnsure(E, beat, nBars){
  if(!E || !E.env || !beat || !(nBars >= TQCU_UNSURE_MIN)) return null;
  const env = E.env, peak = (t) => { let m = 0; const i0 = Math.max(0, Math.round((t - 0.02 - E.t0) * E.fps)), i1 = Math.min(env.length - 1, Math.round((t + 0.02 - E.t0) * E.fps)); for(let i = i0; i <= i1; i++) if(env[i] > m) m = env[i]; return m; };
  const bad = [];
  for(let n = 1; n <= nBars; n++){
    const g = sbGridBeats(beat, Math.max(1, n - 1), Math.min(nBars + 1, n + 2)), o = sbLocalOffset(E, g.t, g.w);
    let off = !o.sure || Math.abs(o.ms) > TQCU_UNSURE_MS;
    if(!off && g.t.length > 1){
      const t0 = g.t[0], P = g.t[1] - g.t[0];
      const fit = (c, d) => { let s = 0; for(let i = 0; i < g.t.length; i++) s += g.w[i] * peak(t0 + d + (g.t[i] - t0) * c); return s; };
      let own = 0, best = 0;
      for(let d = -0.06; d <= 0.0601; d += 0.01) own = Math.max(own, fit(1, d));
      for(let c = 0.8; c <= 1.2501; c += 0.025) for(let d = -P / 2; d <= P / 2 + 1e-9; d += 0.01) best = Math.max(best, fit(c, d));
      off = own > 0 ? best / own > TQCU_UNSURE_GAIN : best > 0;
    }
    bad.push(off);
  }
  let best = null, from = -1, last = -1;
  const close = () => { if(from >= 0 && last - from + 1 >= TQCU_UNSURE_MIN && (!best || last - from > best.to - best.from)) best = { from: from + 1, to: last + 1 }; };
  for(let i = 0; i < bad.length; i++){
    if(!bad[i]) continue;
    if(from >= 0 && i - last <= 2){ last = i; continue; }
    close(); from = i; last = i;
  }
  close();
  return best;
}
/* The one line: "125 beats a minute, 4 beats a bar, 184 bars in 6 parts, Full and Power chords." (no "Practice card:") */
function tqcuSummaryOf(d){
  const b = d.beat, nb = d.chart.sections.reduce((m, s) => m + s.bars.length, 0), np = d.chart.sections.length;
  const bpm = Math.round(sbPinBpm(b)), m = b.meter === '6/8' ? '6/8 counted in two' : b.meter.slice(0, 1) + ' beats a bar';
  const lv = d.level && d.level.versions === 'both' ? 'Full and Power chords' : d.level && d.level.versions === 'power' ? 'Power chords' : 'Full chords';
  const kept = Array.isArray(d.chart.kept) && d.chart.kept.length ? ` Not taught yet: ${d.chart.kept.join(', ')} (the card shows ${d.chart.kept.length === 1 ? 'its diagram' : 'their diagrams'}).` : '';
  return `${bpm} ${b.meter === '6/8' ? 'big beats' : 'beats'} a minute, ${m}, ${nb} bar${nb === 1 ? '' : 's'} in ${np} part${np === 1 ? '' : 's'}, ${lv}.${kept}`;
}

/* ══ The page's side ═══════════════════════════════════════════════════════════════════════════════════════════ */
/* The switch is drawn: a levelled recording, and a chord line in the chart (typed, or guessed by listening). */
function tqcuShown(){ return !!(tqs && tqs.rec && tqsHasChordLine(tqs.text)); }
/* The page publishes a practice card (the switch drawn and on). */
function tqcuActive(){ return !!(tqs && tqs.cardOn && tqcuShown()); }
/* The run's key: the recording, the chart's text and his answers. */
function tqcuKey(text, audio, ans){ return audio.id + '|' + audio.sha256 + '|' + sbHash(String(text)) + '|' + sbCanon(ans || {}); }
/* Where the card stands for the page as it is: { state: 'off' | 'due' | 'run' | 'done' | 'fail', key, res, pct, why }.
   done: res = { ask, draft, tempoWhy, chartWhy, unsure, summary, kept (the stored draft reused) }. */
function tqcuNow(){
  if(!tqcuActive()) return { state: 'off' };
  const key = tqcuKey(tqsTextOf(tqs.text), tqs.rec.audio, tqs.cardAns);
  const k = tqs.cardKept;
  if(k && k.key === key) return { state: 'done', key, res: k.res };
  const c = tqs.card && tqs.card.key === key ? tqs.card : null;
  if(c && c.state === 'done') return { state: 'done', key, res: c.res };
  if(c && c.state === 'fail') return { state: 'fail', key, why: c.why };
  if(c) return { state: 'run', key, pct: c.pct };
  return { state: 'due', key };
}
/* The draft Publish writes (builder format, the page's title, artist and recording), or null while there is none to
   publish (being worked out, a question open, failed). */
function tqcuReadyDraft(){
  const n = tqcuNow();
  if(n.state !== 'done' || !n.res || !n.res.draft || n.res.ask) return null;
  return tqcuFull(n.res.draft);
}
/* The engine's draft made the builder's: the page's title and artist, its recording (and what this tab measured of it:
   the source, the loudness, the pitch; a recording known only from the store comes in as the builder's "imported" copy,
   whose levelled copy came with the song), step 7. */
function tqcuFull(d0){
  const d = JSON.parse(JSON.stringify(d0)), rec = tqs.rec, k = tqs.cardKept && tqs.cardKept.res && tqs.cardKept.res.draft;
  const same = k && k.audio && k.audio.sha256 === rec.audio.sha256 ? k : null;
  d.v = 1; d.title = String(tqs.title || '').trim(); d.artist = String(tqs.artist || '').trim(); d.step = 7;
  d.audio = Object.assign({}, rec.audio);
  d.source = rec.src ? Object.assign({}, rec.src) : same && same.source ? Object.assign({}, same.source) : null;
  d.volume = rec.vol ? Object.assign({}, rec.vol) : same && same.volume ? Object.assign({}, same.volume) : null;
  d.pitch = rec.pitch ? Object.assign({}, rec.pitch) : same && same.pitch ? Object.assign({}, same.pitch) : { cents: Number(rec.audio.centsOff), peaks: null };
  d.imported = !(d.source && d.volume) ? true : null;
  if(d.imported){ d.source = null; d.volume = null; }
  d.pubVer = null; d.sheet = null; d.capo = null;
  delete d.auto;
  return d;
}
/* The `auto` the draft carries in the store: the chart text the page opens it with, the engine's version and trust. */
function tqcuAutoOf(d0){
  const n = tqcuNow(), a = n.res && n.res.draft && n.res.draft.auto;
  return { text: tqsTextOf(tqs.text), at: (a && a.at) || 'tqc-1', conf: (a && a.conf) || null };
}
/* Why Publish is off for the card ('' = not off for it). */
function tqcuPubOff(){
  if(!tqcuActive()) return '';
  const n = tqcuNow();
  if(n.state === 'due' || n.state === 'run') return 'Wait: the practice card is being worked out from the recording.';
  if(n.state === 'fail') return 'The practice card could not be made: turn the switch off to publish the chord sheet, or press Fix by hand.';
  const r = n.res;
  if(r && r.ask === 'tap') return 'Tap along with the beat first (the line above).';
  if(r && r.ask === 'meter') return 'Say how many beats a bar first (the line above).';
  if(r && r.ask === 'chart') return 'The chart does not fit the recording for a practice card: publish it as a chord sheet, or fix it by hand.';
  if(!r || !r.draft) return 'The practice card could not be made: turn the switch off to publish the chord sheet, or press Fix by hand.';
  return '';
}

/* ── The page opened on a published song whose draft the page made ── */
/* The draft of published song `id` when it is the page's own (auto) and not saved since in the 7 steps (the builder's
   writer keeps no `auto`); not while its steps are open (Fix by hand, Edit). */
function tqcuAutoDraft(id){
  const d = sbDrafts && sbDrafts.get(id), p = sbPublished && sbPublished.get(id);
  if(!d || !p || !p.doc || d.stale || !d.auto || typeof d.auto.text !== 'string' || (d.chart && d.chart.edited)) return null;
  if(typeof sbEditing !== 'undefined' && sbEditing.has(id)) return null;
  if(!d.audio || !d.beat || !sbHasChart(d)) return null;
  return d;
}
/* Page s (tqsFromPub) made from its auto draft d: the switch on, the stored draft reused for this text and recording. */
function tqcuFromDraft(s, d){
  s.text = String(d.auto.text);
  s.cardOn = true;
  s.cardBase = sbBaseOf(d);
  const res = { ask: null, draft: JSON.parse(JSON.stringify(sbDraftDoc(d))), tempoWhy: [], chartWhy: [], unsure: null, summary: '', kept: true };
  res.draft.auto = JSON.parse(JSON.stringify(d.auto));
  res.summary = tqcuSummaryOf(res.draft);
  s.cardKept = { key: tqcuKey(tqsTextOf(s.text), d.audio, {}), res };
}

/* ── Running the engine ── */
function tqcuSoon(ms){
  const me = tqs;
  if(!me) return;
  clearTimeout(me.cardTimer); me.cardTimer = 0;
  if(tqcuNow().state !== 'due') return;
  me.cardTimer = setTimeout(() => { me.cardTimer = 0; if(tqs === me) tqcuGo(); }, ms == null ? TQCU.wait : ms);
}
function tqcuGo(){
  const me = tqs;
  if(!me) return Promise.resolve();
  clearTimeout(me.cardTimer); me.cardTimer = 0;
  const n = tqcuNow();
  if(n.state === 'run') return me.card.promise;
  if(n.state !== 'due') return Promise.resolve();
  const gen = ++me.cardGen, audio = Object.assign({}, me.rec.audio);
  const job = { text: tqsTextOf(me.text), title: String(me.title || '').trim(), artist: String(me.artist || '').trim(), audio, ans: JSON.parse(JSON.stringify(me.cardAns || {})) };
  const run = { key: n.key, state: 'run', pct: 0, res: null, why: '', promise: null };
  me.card = run;
  const live = () => tqs === me && me.cardGen === gen && me.card === run;
  const show = () => { if(live()) tqcuRefresh(); };
  run.promise = (async () => {
    try{
      const mem = await tqcuMem(me, audio, p => { run.pct = Math.floor(p * 100); show(); });
      if(!live()) return;
      const res = await tqcuEngine(me, mem, job);
      if(!live()) return;
      run.res = res; run.state = 'done';
    }catch(e){
      if(e !== 'stop' && live()){ run.state = 'fail'; run.why = typeof tqsListenWhy === 'function' ? tqsListenWhy(e) : String((e && e.message) || e); }
    }finally{
      if(run.state === 'run' && me.card === run) me.card = null;
      if(tqs === me && me.cardGen === gen) tqsRefresh();
    }
  })();
  show();
  return run.promise;
}
/* Settles once nothing is due or running for the page as it is (the sim, and Publish's own check). */
async function tqcuSettle(){
  for(let i = 0; i < 20 && tqs; i++){
    const s = tqcuNow().state;
    if(s !== 'due' && s !== 'run') return s;
    await tqcuGo();
  }
  return tqcuNow().state;
}
/* The recording decoded once per recording: { sha, mono, fs, durationSec, feat, bytes }. The 12-note features are the
   listening's own (tqsListenFeat: made when it was levelled, else from the stored copy read back once, which keeps its
   bytes on the recording). */
async function tqcuMem(me, audio, onPct){
  if(me.cardMem && me.cardMem.sha === audio.sha256) return me.cardMem;
  const feat = await tqsListenFeat(me, audio, onPct);
  const rec = me.rec;
  if(!rec || rec.audio.sha256 !== audio.sha256) throw 'stop';
  let bytes = rec.bytes || rec.readBytes;
  if(!bytes){
    if(typeof songFileLoadBytes !== 'function') throw { why: 'the stored recording cannot be read here' };
    bytes = await tqsListenWithin(songFileLoadBytes(audio.id), TQS_WAITS.read, `the stored recording took more than ${tqsSecs(TQS_WAITS.read)} to read`);
    if(me.rec === rec) rec.readBytes = bytes;
  }
  const info = sbMp3Info(bytes);
  if(!info) throw { why: 'the recording is not an mp3 this page can read' };
  const chans = await sbDecode(bytes, info.sampleRate);
  if(tqs !== me || me.rec !== rec) throw 'stop';
  me.cardMem = { sha: audio.sha256, mono: sbMono(chans), fs: info.sampleRate, durationSec: audio.durationSec, feat, bytes };
  me.cardA = null;
  return me.cardMem;
}
/* One engine job → tqcuSolve's answer: in the Worker, else in line (the sim; a browser that cannot start one). */
async function tqcuEngine(me, mem, job){
  if(TQCU.worker && typeof Worker === 'function' && typeof Blob === 'function' && !tqcuNoWorker){
    try{ return await tqcuWorkerRun(me, mem, job); }
    catch(e){ if(!(e && e.noWorker)) throw e; tqcuNoWorker = true; }
  }
  await new Promise(r => setTimeout(r, 0));
  if(!me.cardA || me.cardA.sha !== mem.sha) me.cardA = { sha: mem.sha, E: sbOnsetEnv(mem.mono, mem.fs), mono: mem.mono, fs: mem.fs, durationSec: mem.durationSec, feat: mem.feat };
  return tqcuSolve(me.cardA, job);
}

/* ── The Worker ── */
let tqcuNoWorker = false;      // a Worker could not start in this browser: the engine runs in the page
let tqcuW = null;              // { w, url, page, sha, busy: job | null, next: job | null }
/* The URL of a site file as this page loaded it (its <script> tag's, version query included), else from the page's. */
function tqcuUrlOf(f){
  const tags = typeof document !== 'undefined' && document.querySelectorAll ? Array.from(document.querySelectorAll('script[src]')) : [];
  for(const s of tags){ try{ const u = new URL(s.getAttribute('src'), document.baseURI); if(u.pathname.endsWith('/' + f)) return u.href; }catch(e){} }
  return new URL(f, typeof document !== 'undefined' && document.baseURI ? document.baseURI : location.href).href;
}
function tqcuWorkerCode(){
  const urls = TQCU_FILES.map(tqcuUrlOf);
  /* The site files expect a page: a window, a quiet document, storage that keeps nothing. */
  return `var window = self, A = null;
var __el = function(){ return { style: {}, dataset: {}, classList: { add: function(){}, remove: function(){}, toggle: function(){}, contains: function(){ return false; } }, setAttribute: function(){}, getAttribute: function(){ return null; }, querySelector: function(){ return null; }, querySelectorAll: function(){ return []; }, addEventListener: function(){}, removeEventListener: function(){}, appendChild: function(){} }; };
var __store = function(){ var d = {}; return { getItem: function(k){ return k in d ? d[k] : null; }, setItem: function(k, v){ d[k] = String(v); }, removeItem: function(k){ delete d[k]; } }; };
self.document = { documentElement: __el(), body: __el(), head: __el(), baseURI: ${JSON.stringify(typeof document !== 'undefined' && document.baseURI ? document.baseURI : '')}, getElementById: function(){ return null; }, querySelector: function(){ return null; }, querySelectorAll: function(){ return []; }, addEventListener: function(){}, removeEventListener: function(){}, createElement: __el, hidden: false };
self.localStorage = __store(); self.sessionStorage = __store();
self.matchMedia = function(){ return { matches: false, addEventListener: function(){}, removeEventListener: function(){} }; };
self.getComputedStyle = function(){ return { getPropertyValue: function(){ return ''; } }; };
importScripts(${urls.map(u => JSON.stringify(u)).join(', ')});
onmessage = function(e){
  var m = e.data || {};
  try{
    if(m.cmd === 'load'){ A = { sha: m.sha, E: sbOnsetEnv(m.mono, m.fs), mono: m.mono, fs: m.fs, durationSec: m.durationSec, feat: m.feat }; postMessage({ id: m.id, loaded: true }); return; }
    if(m.cmd === 'run'){ if(!A || A.sha !== m.sha){ postMessage({ id: m.id, err: 'the recording is not loaded' }); return; } postMessage({ id: m.id, res: tqcuSolve(A, m.job) }); return; }
  }catch(err){ postMessage({ id: m.id, err: String((err && err.message) || err) }); }
};`;
}
/* The page's Worker: started once per page, the recording sent to it once (a copy of the mono samples), one job at a
   time; a job asked while one runs waits, and a newer one takes its place in line (the older ends 'stop'). */
function tqcuWorkerFor(me){
  if(tqcuW && tqcuW.page === me) return tqcuW;
  tqcuWorkerEnd();
  let url = null, w = null;
  try{ url = URL.createObjectURL(new Blob([tqcuWorkerCode()], { type: 'text/javascript' })); w = new Worker(url); }
  catch(e){ if(url){ try{ URL.revokeObjectURL(url); }catch(err){} } throw { noWorker: true }; }
  const W = { w, url, page: me, sha: null, seq: 0, wait: new Map(), loaded: false, busy: false, next: null };
  w.onmessage = ev => { const m = ev.data || {}, f = W.wait.get(m.id); if(f){ W.wait.delete(m.id); f(m); } };
  w.onerror = ev => { try{ ev.preventDefault(); }catch(e){} const fs = [...W.wait.values()]; W.wait.clear(); fs.forEach(f => f({ dead: true, err: String((ev && ev.message) || 'the engine could not load') })); if(tqcuW === W) tqcuWorkerEnd(); };
  tqcuW = W;
  return W;
}
function tqcuWorkerEnd(){
  const W = tqcuW;
  tqcuW = null;
  if(!W) return;
  try{ W.w.terminate(); }catch(e){}
  try{ URL.revokeObjectURL(W.url); }catch(e){}
  const fs = [...W.wait.values()]; W.wait.clear(); fs.forEach(f => f({ stopped: true }));
  if(W.next){ const n = W.next; W.next = null; n.reject('stop'); }
}
function tqcuWorkerAsk(W, msg, transfer){
  return new Promise(res => { const id = ++W.seq; W.wait.set(id, res); W.w.postMessage(Object.assign({ id }, msg), transfer || []); });
}
async function tqcuWorkerRun(me, mem, job){
  const W = tqcuWorkerFor(me);
  if(W.busy){
    /* one waits in line: the newest */
    if(W.next) W.next.reject('stop');
    await new Promise((resolve, reject) => { W.next = { resolve, reject }; });
  }
  W.busy = true;
  try{
    if(W.sha !== mem.sha){
      const mono = mem.mono.slice();
      const m = await tqcuWorkerAsk(W, { cmd: 'load', sha: mem.sha, mono, fs: mem.fs, durationSec: mem.durationSec, feat: mem.feat }, [mono.buffer]);
      if(m.stopped) throw 'stop';
      if(m.dead && !W.loaded) throw { noWorker: true };
      if(m.err) throw { why: 'the practice card engine stopped (' + m.err + ')' };
      W.sha = mem.sha; W.loaded = true;
    }
    const m = await tqcuWorkerAsk(W, { cmd: 'run', sha: mem.sha, job });
    if(m.stopped) throw 'stop';
    if(m.err) throw { why: 'the practice card engine stopped (' + m.err + ')' };
    return m.res;
  }finally{
    W.busy = false;
    if(W.next){ const n = W.next; W.next = null; n.resolve(); }
  }
}
/* Everything the page started for the card, stopped: the timer, the run (cardGen: its result unused), the Worker, the
   sound. Coming back to the view (tqsMounted → tqcuMounted) runs again what is due. */
function tqcuStop(s){
  if(!s) return;
  clearTimeout(s.cardTimer); s.cardTimer = 0;
  s.cardGen++;
  if(s.card && s.card.state === 'run') s.card = null;
  if(tqcuW && tqcuW.page === s) tqcuWorkerEnd();
  tqcuStopSound();
}

/* ── The block on the page ── */
function tqcuHtml(){
  if(!tqcuShown()) return '<div class="tqs-mark tqc" data-tqc hidden></div>';
  return `<div class="tqs-mark tqc" data-tqc>${tqcuInner()}</div>`;
}
function tqcuInner(){
  const off = sbBusy || tqs.pdfReading ? ' disabled' : '', on = !!tqs.cardOn;
  let h = `<label class="tqs-markrow"><input type="checkbox" data-tqc-box${on ? ' checked' : ''}${off}> Practice card</label>`
    + `<div class="sb-hint tqc-sub">For class songs: beat, bars, parts, Full and Power chords, a metronome and speeds. Off: a chord sheet with the recording.</div>`;
  if(!on) return h;
  const n = tqcuNow(), r = n.res;
  const line = n.state === 'due' || n.state === 'run' ? 'Practice card: working out the beat and the bars from the recording…' + (n.state === 'run' && tqs.card.pct ? ` ${tqs.card.pct}%` : '')
    : n.state === 'fail' ? `Practice card: it could not be made (${n.why}).`
    : r && r.ask === 'tap' || r && r.ask === 'meter' ? 'Practice card: one answer from you first (below).'
    : r && r.ask === 'chart' ? 'Practice card: the chart and the recording do not line up (below).'
    : r && r.draft ? 'Practice card: ' + r.summary
    : 'Practice card: it could not be made from this chart and recording.';
  h += `<div class="tqs-note tqc-line" data-tqc-line role="status">${escHtml(line)}${tqcuNoWorker && (n.state === 'run' || n.state === 'due') ? ' (in this page: the page may pause while it works)' : ''}</div>`;
  if(n.state === 'done' && r){
    if(r.ask === 'tap') h += tqcuTapHtml(r, off);
    else if(r.ask === 'meter') h += tqcuMeterHtml(r, off);
    else if(r.ask === 'chart' || !r.draft) h += tqcuChartHtml(r, off);
    if(r.draft && !r.ask && r.unsure) h += tqcuUnsureHtml(r.unsure, off);
  }
  if(n.state === 'fail' || (n.state === 'done' && !(r && (r.ask === 'chart' || !r.draft))))
    h += `<div class="sb-hint tqc-fix"><button type="button" class="sb-linkbtn" data-sb-act="tqc-fix"${off}>Fix by hand</button>: opens this song in the Song builder's 7 steps, for a beat or bars set by hand. Once you save a change in the steps, it opens in the steps from then on.</div>`;
  return h;
}
function tqcuTapHtml(r, off){
  const p = tqcuPlay && tqcuPlay.mode === 'tap' ? tqcuPlay : null, n = p ? p.taps.length : 0;
  const hint = (r.tempoWhy || []).find(w => /beats a minute: both fit/.test(w));
  return `<div class="tqc-ask" data-tqc-ask="tap"><div class="tqc-q"><b>Tap along with the beat (8 taps).</b> ${escHtml(hint ? 'The recording fits ' + hint.replace(/: both fit$/, '') + '; your taps say which.' : 'The beat could not be told from the recording alone.')} The first press starts the recording.</div>`
    + `<div class="sb-row tqc-taprow"><button type="button" class="sb-tap" data-sb-act="tqc-tap"${off}>TAP<small>space bar works too</small></button>`
    + `<div><div class="sb-dots" aria-hidden="true">${Array.from({ length: TQCU_TAPS }, (_, i) => `<i${i < n ? '' : ' class="dim"'}></i>`).join('')}</div>`
    + `<div class="sb-hint" data-tqc-tapline>${escHtml(tqcuTapLine())}</div></div></div></div>`;
}
function tqcuTapLine(){
  const p = tqcuPlay && tqcuPlay.mode === 'tap' ? tqcuPlay : null;
  if(!p) return 'Press TAP: the recording starts; then tap with the beat.';
  if(p.note) return p.note;
  return p.taps.length ? `${p.taps.length} of ${TQCU_TAPS} taps… keep going` : 'Now tap with the beat.';
}
function tqcuMeterHtml(r, off){
  return `<div class="tqc-ask" data-tqc-ask="meter"><div class="tqc-q"><b>How many beats in a bar?</b> The recording does not say for sure.</div><div class="sb-row">`
    + [['3/4', '3 beats'], ['4/4', '4 beats'], ['6/8', '6/8 in two']].map(([m, l]) => `<button type="button" class="sb-btn small" data-sb-act="tqc-meter" data-sb-v="${m}"${off}>${l}</button>`).join('')
    + `</div></div>`;
}
/* The engine's reasons (tqcBars's why, and tqcBeat's when it found no beat), the pins line left out (stage A decision 2). */
function tqcuChartWhy(r){
  const plain = x => String(x).replace(/^the chart does not fit the recording well \(confidence [^)]*\)$/, 'its chords do not match what the recording plays')
    .replace(/^the chart covers (\d+) bars of the recording's (\d+)$/, 'it covers $1 bars of the recording\'s $2');
  const w = (r.chartWhy && r.chartWhy.length ? r.chartWhy : r.tempoWhy || []).filter(x => !/pins to stay on the beat/.test(x)).map(plain);
  const s = w.length ? w.join('; ') : 'the chart and the recording do not line up';
  return s + '.';
}
function tqcuChartHtml(r, off){
  return `<div class="sb-flag tqc-ask" data-tqc-ask="chart"><span class="fi">!</span><div class="sb-flag-body"><b>The chart does not fit the recording well enough for a practice card.</b> Why: <span data-tqc-chartwhy>${escHtml(tqcuChartWhy(r))}</span>`
    + `<div class="sb-row"><button type="button" class="sb-btn small" data-sb-act="tqc-sheet"${off}>Publish it as a chord sheet</button><button type="button" class="sb-btn small" data-sb-act="tqc-fix"${off}>Fix by hand</button></div></div></div>`;
}
function tqcuUnsureHtml(u, off){
  const playing = tqcuPlay && tqcuPlay.mode === 'listen';
  return `<div class="tqc-unsure" data-tqc-unsure><span>${escHtml(u.from === u.to ? `Check bar ${u.from} by ear.` : `Check bars ${u.from}–${u.to} by ear.`)} The recording does not show the beat clearly there.</span> `
    + (playing ? `<button type="button" class="sb-btn small" data-sb-act="tqc-listen-stop">■ Stop</button>` : `<button type="button" class="sb-btn small" data-sb-act="tqc-listen"${off}>▶ Listen there</button>`) + `</div>`;
}
/* In place (a full paint would lose the caret in the chart box): the block drawn again only when it changed. */
let tqcuDrawn = '';
function tqcuRefresh(){
  if(!tqs || typeof document === 'undefined') return;
  const box = document.querySelector('[data-tqc]');
  if(!box) return;
  const shown = tqcuShown(), html = shown ? tqcuInner() : '';
  box.hidden = !shown;
  if(html !== tqcuDrawn || box.innerHTML === '' && html){ tqcuDrawn = html; box.innerHTML = html; }
}
/* After every paint of the page (tqsMounted): the keys, and a run that is due. */
function tqcuMounted(){
  tqcuDrawn = '';
  tqcuBindKeys();
  tqcuSoon();
}

/* ── Buttons (tqsAct routes data-sb-act="tqc-…" here) and the switch (tqsChange) ── */
function tqcuAct(act, b){
  if(!tqs) return false;
  if(act === 'tqc-tap'){ tqcuTapPress(); return true; }
  if(act === 'tqc-meter'){ const m = b && b.dataset && b.dataset.sbV; if(['3/4', '4/4', '6/8'].includes(m)) tqcuAnswer({ meter: m }); return true; }
  if(act === 'tqc-sheet'){ tqcuSet(false); return true; }
  if(act === 'tqc-fix'){ tqcuFix(); return true; }
  if(act === 'tqc-listen'){ tqcuListen(); return true; }
  if(act === 'tqc-listen-stop'){ tqcuStopSound(); tqcuRefresh(); return true; }
  return false;
}
function tqcuSet(on){
  if(!tqs) return;
  tqcuStopSound();
  tqs.cardOn = !!on; tqs.done = '';
  if(on && tqs.card && tqs.card.state === 'fail') tqs.card = null;   // on again after a failed read: read it again
  teacherSbPaint();
  if(on) tqcuSoon(0);
}
/* His answer: kept with the others for this recording, and the engine run again at once. */
function tqcuAnswer(a){
  if(!tqs || sbBusy) return;
  tqcuStopSound();
  tqs.cardAns = Object.assign({}, tqs.cardAns, a);
  tqs.done = '';
  tqsRefresh();
  tqcuSoon(0);
}

/* ── Sound: the taps and "Listen there" (one at a time; stopped on every way out) ── */
let tqcuPlay = null;      // { mode: 'tap' | 'listen', audio, raf, clicks, lastClick, beat, taps, note, page }
function tqcuUrl(){
  const rec = tqs && tqs.rec, bytes = rec && (rec.bytes || rec.readBytes);
  if(!bytes) return null;
  if(!rec.url) rec.url = URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }));
  return rec.url;
}
function tqcuStart(mode, from, beat){
  tqcuStopSound();
  const url = tqcuUrl();
  if(!url) return false;
  const a = new Audio(url), me = tqs;
  const p = { mode, audio: a, raf: 0, clicks: [], lastClick: -1, beat, taps: [], note: '', page: me };
  tqcuPlay = p;
  a.addEventListener('loadedmetadata', () => { try{ a.currentTime = Math.max(0, from); }catch(e){} a.play().catch(() => {}); }, { once: true });
  a.addEventListener('ended', () => { if(tqcuPlay === p){ tqcuStopSound(); tqcuRefresh(); } });
  const loop = () => {
    if(tqcuPlay !== p) return;
    if(teacherView !== 'songbuilder' || tqs !== me){ tqcuStopSound(); return; }   // left by a way that skipped the stoppers
    if(p.beat) tqcuClicks(p);
    p.raf = requestAnimationFrame(loop);
  };
  p.raf = requestAnimationFrame(loop);
  return true;
}
/* The builder's click (pcClick, as the Beat step's Listen with clicks: sbScheduleClicks) on every counted beat of the
   card's grid (every eighth in 6/8), each scheduled once it is under 100 ms away. */
function tqcuClicks(p){
  const a = p.audio, beat = p.beat;
  if(a.paused || typeof getAudioCtx !== 'function' || typeof pcClick !== 'function') return;
  const ctx = getAudioCtx(), m = SB_METER[beat.meter] || SB_METER['4/4'], per = m.bpb * m.sub, now = a.currentTime;
  const bar = Math.max(1, Math.floor(1 + (now - beat.anchor) / sbBarSec(beat)) - 1);
  for(let b = bar; b < bar + 3; b++){
    const s = sbBarTime(beat, b), e = sbBarTime(beat, b + 1);
    for(let k = 0; k < per; k++){
      const t = s + (e - s) * k / per, n = b * per + k;
      if(t < now - 0.01 || n <= p.lastClick) continue;
      const ahead = t - now;
      if(ahead > 0.1) return;
      const lat = (typeof snipLatency === 'function' ? snipLatency() : 0) - (ctx.outputLatency || ctx.baseLatency || 0);
      p.clicks.push(pcClick(ctx.currentTime + Math.max(0, ahead + lat), false, typeof PLAYALONG_CLICK_GAIN === 'number' ? PLAYALONG_CLICK_GAIN : 1));
      if(p.clicks.length > 32) p.clicks.splice(0, p.clicks.length - 32);
      p.lastClick = n;
    }
  }
}
function tqcuStopSound(){
  const p = tqcuPlay;
  tqcuPlay = null;
  if(!p) return;
  if(p.raf){ try{ cancelAnimationFrame(p.raf); }catch(e){} p.raf = 0; }
  if(p.audio){ try{ p.audio.pause(); p.audio.removeAttribute('src'); p.audio.load(); }catch(e){} p.audio = null; }
  (p.clicks || []).forEach(o => { try{ o.stop(); }catch(e){} });
  p.clicks = [];
}
/* TAP: the first press starts the recording (a second before the card's bar 1 when there is one); each press after it is a
   tap; at TQCU_TAPS taps the builder's fit takes, the sound stops and the engine runs again with them. */
function tqcuTapPress(){
  const me = tqs, n = tqcuNow();
  if(!me || sbBusy || n.state !== 'done' || !n.res || n.res.ask !== 'tap') return;
  const p = tqcuPlay && tqcuPlay.mode === 'tap' && tqcuPlay.page === me ? tqcuPlay : null;
  if(!p || !p.audio || p.audio.paused && p.started){
    const d = n.res.draft;
    if(!tqcuStart('tap', d ? Math.max(0, d.beat.anchor - 1) : 0, null)){ tqcuSayTap('The recording is not in this tab yet: wait a moment and press TAP again.'); return; }
    tqcuPlay.started = true;
    tqcuRefresh();
    return;
  }
  p.taps.push(p.audio.currentTime);
  p.note = '';
  if(p.taps.length > TQCU_TAPS_MAX) p.taps.shift();
  const fit = p.taps.length >= TQCU_TAPS ? sbTapFit(p.taps) : null;
  if(fit && fit.bpm >= 30 && fit.bpm <= 260 && fit.spreadMs < 120){
    const taps = p.taps.slice();
    tqcuStopSound();
    tqcuAnswer({ taps });
    return;
  }
  if(p.taps.length >= TQCU_TAPS_MAX){ p.taps = []; p.note = 'Those taps were not steady: start again, one tap on each beat.'; }
  tqcuSayTap();
}
function tqcuSayTap(note){
  if(note && tqcuPlay) tqcuPlay.note = note;
  if(typeof document === 'undefined') return;
  const line = document.querySelector('[data-tqc-tapline]');
  if(line) line.textContent = note && !tqcuPlay ? note : tqcuTapLine();
  const n = tqcuPlay && tqcuPlay.mode === 'tap' ? tqcuPlay.taps.length : 0;
  document.querySelectorAll('[data-tqc] .sb-dots i').forEach((el, i) => el.classList.toggle('dim', i >= n));
}
/* "Listen there": the recording from TQCU_LISTEN_LEAD s before the first unsure bar, with the click on the card's grid. */
function tqcuListen(){
  const n = tqcuNow(), r = n.res;
  if(!tqs || n.state !== 'done' || !r || !r.draft || !r.unsure) return;
  const beat = r.draft.beat;
  if(!tqcuStart('listen', Math.max(0, sbBarTime(beat, r.unsure.from) - TQCU_LISTEN_LEAD), beat)){
    sbNote = 'The recording is not in this tab: it is read again when the card is worked out (turn the switch off and on).'; teacherSbPaint(); return;
  }
  tqcuRefresh();
}
/* Space bar = TAP while the tap question shows and no text box or button has the focus (the Beat step's rule). */
let tqcuKeysBound = false;
function tqcuBindKeys(){
  if(tqcuKeysBound || typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;
  tqcuKeysBound = true;
  document.addEventListener('keydown', tqcuKeyDown);
}
function tqcuKeyDown(e){
  if(teacherView !== 'songbuilder' || !tqs || e.key !== ' ' || e.repeat) return;
  const t = e.target, tag = t && t.tagName;
  if(tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable) || tag === 'BUTTON') return;
  if(!document.querySelector('[data-tqc] [data-sb-act="tqc-tap"]')) return;
  e.preventDefault();
  tqcuTapPress();
}

/* ── Fix by hand: the draft written, then the Song builder's steps on it ── */
/* The draft the steps open: the one Publish would write, the engine's own when a question is open, else the chart and
   the recording alone (the builder reads the chart at its Chart step, and the Beat step starts from nothing). */
function tqcuHandover(){
  const n = tqcuNow(), r = n.res;
  if(r && r.draft) return tqcuFull(r.draft);
  const d = tqcuFull({ chart: null, beat: null, level: { versions: 'full', start: null, range: null } });
  d.step = 3;
  d.chart = { text: tqsTextOf(tqs.text) };
  return d;
}
async function tqcuFix(){
  const me = tqs;
  if(!me || sbBusy || !me.rec) return;
  const id = me.id, rec = me.rec, n = tqcuNow(), chartAsk = !!(n.res && (n.res.ask === 'chart' || !n.res.draft));
  const why = sbTitleWhy(String(me.title || '').trim(), String(me.artist || '').trim());
  if(why){ sbNote = 'Not opened in the 7 steps: ' + why; teacherSbPaint(); return; }
  tqcuStopSound(); tqsPvStop(false);
  const H = tqcuHandover(), stored = sbDrafts && sbDrafts.get(id);
  const same = !!(stored && me.cardBase != null && sbBaseOf(stored) === me.cardBase && sbBaseOf(H) === me.cardBase);
  const gen = sbViewGen, stopped = () => sbStopped(gen) || tqs !== me;
  if(!same){
    sbBusy = 'publish'; sbOpGen++; sbNote = ''; sbProgress = 'Saving the draft for the 7 steps…'; teacherSbPaint();
    const say = line => { sbProgress = line; const el = document.querySelector('[data-sb-status]'); if(el && !stopped()){ el.hidden = false; el.textContent = line; } };
    const w = { stopped, wrote: false, k: -1, n: 0, progress: say };
    let ok = false;
    try{
      await ensureDb();
      if(stopped()) throw 'stop';
      const a = H.audio;
      if(!rec.stored){
        if(!rec.bytes) throw { why: 'the recording is not in this tab any more. Pick the mp3 again' };
        const entry = { file: a.id + '.mp3', bytes: a.bytes, sha256: a.sha256 };
        const hs = await db.collection('songFiles').doc(a.id).get(), head = hs.exists ? hs.data() || {} : null;
        if(!teacherSfHeadMatches(head, entry)){
          if(head && head.sha256 && head.sha256 !== a.sha256 && (await teacherBsAudioUsers(a.id)).length) throw { why: `the database already holds another file named ${a.id} that a published song plays. Send the mp3 to Claude` };
          me.mine.add(a.id); say('Uploading the recording…');
          await teacherSfPutFile(a.id, entry, rec.bytes, a.durationSec, w);
        }
        if(stopped()) throw 'stop';
        rec.stored = true; me.mine.add(a.id);
      }
      const dref = db.collection('songDrafts').doc(id), out = Object.assign({}, sbDraftDoc(H), { auto: tqcuAutoOf() });
      await db.runTransaction(async tx => {
        const hs = await tx.get(db.collection('songFiles').doc(a.id));
        if(!teacherSfHeadMatches(hs.exists ? hs.data() || {} : null, { bytes: a.bytes, sha256: a.sha256 })) throw { why: 'the recording in the database is missing or unfinished. Press Fix by hand again' };
        await sbDraftCheck(tx, id, me.cardBase);
        tx.set(dref, Object.assign({}, out, { savedAt: firebase.firestore.FieldValue.serverTimestamp() }));
      });
      if(!sbDrafts) sbDrafts = new Map();
      sbDrafts.set(id, Object.assign(JSON.parse(JSON.stringify(out)), { savedAt: Date.now(), base: sbBaseOf(out) }));
      me.cardBase = sbBaseOf(out);
      ok = true;
    }catch(e){
      if(e === 'stop') sbNote = 'Stopped: you left the page. The draft was not saved.';
      else if(e && e.moved){ me.moved = true; sbNote = 'Not opened in the 7 steps: this song was changed in another tab. Nothing was written.'; }
      else if(e && e.why) sbNote = 'Not opened in the 7 steps: ' + e.why + '.';
      else sbNote = 'Not opened in the 7 steps: ' + (typeof teacherSfWhy === 'function' ? teacherSfWhy(e) : String((e && (e.code || e.message)) || e)) + '.';
    }finally{
      sbBusy = ''; sbProgress = ''; sbOpGen++;
    }
    if(!ok || stopped()){ if(!sbStopped(gen)) teacherSbPaint(); return; }
  }
  /* The page's work is the draft now: the recording it names is the draft's (never deleted with the page). */
  me.mine.delete(H.audio.id);
  const mem = me.cardMem && me.cardMem.sha === H.audio.sha256 ? me.cardMem : null;
  tqsDrop();
  if(sbPublished && sbPublished.has(id) && typeof sbEditing !== 'undefined') sbEditing.add(id);
  sbSel = id; sbNew = null;
  sbMemFor(id);
  /* the levelled copy this page decoded, handed to the steps (the Beat step need not read it back: no download) */
  if(mem && mem.bytes) sbMem.level = { bytes: mem.bytes, sha256: H.audio.sha256, chans: [mem.mono], fs: mem.fs, mono: mem.mono, durationSec: H.audio.durationSec, url: null, E: null };
  sbStepOn = chartAsk ? 4 : 3;
  const d = sbDraft();
  while(sbStepOn > 1 && !sbStepReady(d, sbStepOn)) sbStepOn--;
  sbNote = 'The song is open in the Song builder\'s 7 steps. Students keep what is published until you publish here. Once you save a change in the steps, the song opens in the steps from then on (not on the New song page).';
  teacherSbPaint();
}
