/* ── The words by listening: the pure part (lyrics.html, 2026-12-10) ──────────────────────────────────────────────
   lyrics.html listens to a song's recording with Whisper (lyrics/engine.js, in a Worker) and gets back what it heard
   as pieces: { start, end, text }, seconds into the recording, one phrase each (end null when the model did not close
   it). This file turns those pieces into the words a chart needs, and does nothing else: arrays in, text out. No DOM,
   no clock, no site globals, no network; tools/lyrics-shape-sim.mjs runs this file as it is in Node (checks.mjs 1gd
   pins its case count), lyrics/page.js runs it in the page.

   1. THE RECORDING'S QUIET STRETCHES (lyFrames, lySilence, lyTrim): the 16 kHz mono sound in LY_FRAME_SEC frames,
      each frame's loudness in dB; a frame LY_SILENT_DB under the song's loud frames (its 90th percentile) is silent.
      The page sends the engine only the stretch from the first to the last frame that is not silent (LY_EDGE_PAD_SEC
      either side), so the model never hears the silent lead-in or tail, where Whisper is known to make up words.
   2. THE PIECES (lyShape):
      - cleaned (lyClean): control and text-direction characters out (the chart refuses them), ♪ and sound tags out
        ("[Music]", "(música)", "*applause*"), a speaker dash or a "#" at the start out (the chart reads "# " as a
        title), spaces collapsed, a trailing period or comma out (a song sheet has none); a line whose every word is a
        chord name ("A", "E") gets its first letter small, or the chart would read it as a chord line (lyNotChords);
      - dropped, each with its reason (this page and the Quick song page list them so a real line can be put back). A
        real line dropped costs more than a made-up line kept (he must notice an absence, where a kept one is one
        delete), so each rule asks for strong evidence (review 6, R6-2):
          credit   a line Whisper makes up from the video subtitles it learned from, in the words those credits use:
                   "Thanks for watching", "Please subscribe", "Subtitles by the Amara.org community", "Subtítulos
                   realizados por la comunidad de Amara.org", "Gracias por ver", "Todos los derechos reservados", an
                   http or www address, a line that is little more than a web address, a copyright line (lyJunk;
                   research: openai/whisper discussion 679, arXiv 2501.11378, the scraibe list of subtitle credits); a
                   sung line that only shares a word ("I subscribe to your love", "These lyrics by the fire") is kept;
          tag      nothing left once the sound tags are out ("[Music]", "♪");
          silence  heard where the recording is silent (most of the piece in silent frames, a frame past the
                   recording's end counted as silent);
          filler   "Thank you", "you", "bye", "gracias"… alone as the FIRST or LAST line AND where the music is not:
                   half the piece or more in silent frames, or starting as the music ends (the classic made-up
                   ending); a lone "Gracias" sung over the music is kept;
          loop     the same line again sooner than it could be sung (LY_LOOP_SEC, or LY_LOOP_WORD_SEC a word for a
                   longer line): the decoder repeating itself. A chorus line sung again and again at a singing pace is
                   kept, however many times;
          cut      a line kept but cut short: inside it, the same words over and over are cut to LY_MAX_REPEAT (a
                   phrase of two or more words) or LY_MAX_WORD (one word) copies; the whole line as heard is listed;
      - split into lines (one sung phrase a line): a piece with two sentences in it is two lines; a piece longer than
        LY_LINE_MAX_WORDS words is cut at its commas, else into even parts. A line cut from a piece gets a start second
        worked out from where its first letter sits in the piece;
      - a blank line where LY_GAP_SEC or more passes between the end of one line and the start of the next (the end
        of a piece much longer than its words could take is not trusted: start + LY_SUNG_SEC a word + LY_SUNG_PAD).
      No chord lines and no headings are ever made: the result is words only.
   3. THE RESULT: { text, lines: [{ text, start, end }] (a blank line: { text: '', start: null }), dropped: [{ text,
      start, why }] }. Each line's start second, and the second its words are taken to reach (end: the piece's end, or
      the next line's start, at most LY_SUNG_SEC a word and LY_SUNG_PAD after the start; 2026-12-10, for the chords the
      Quick song page guesses over the words), goes back to the Quick song page, kept there in page state only.
   Also here: lyErrorKind (what an error was, from its words), lyWindows (how many 30-second windows the engine hears,
   for its percent), lyLangOf (the language choice
   as the engine names it), and for Auto, lyLangWindows (where the engine asks "English or Spanish?") and lyLangPick
   (the answer). */
const LY_RATE = 16000;              // Whisper hears 16 kHz mono
const LY_FRAME_SEC = 0.5;           // loudness frames
const LY_SILENT_DB = 40;            // this far under the song's loud frames (90th percentile) is silence
const LY_EDGE_PAD_SEC = 0.5;        // kept either side of the sound when the silent lead-in and tail are cut
const LY_WIN_SEC = 30, LY_STRIDE_SEC = 5;   // the engine's windows: 30 s, overlapping 5 s each side
const LY_GAP_SEC = 3;               // this long between two sung lines: a blank line
const LY_SUNG_SEC = 0.6, LY_SUNG_PAD = 2;   // the most a piece's words are taken to last (a longer piece's end is not trusted)
const LY_LOOP_SEC = 1, LY_LOOP_WORD_SEC = 0.15;   // the same line again sooner than this (or this a word): a loop
const LY_FILLER_QUIET = 0.5;        // a lone "Thank you" first or last is dropped when this much of it is in silent frames
const LY_MAX_REPEAT = 4, LY_MAX_WORD = 8;   // inside a line, the same phrase / one word repeated at most this often
const LY_LINE_MAX_WORDS = 14;       // a longer piece is cut into lines
const LY_LANGS = { auto: null, en: 'english', es: 'spanish' };
const LY_MAX_SEC = 600, LY_MAX_BYTES = 60e6;    // the page hears songs up to 10 minutes, files up to 60 MB

/* ── 1. The recording's quiet stretches ── */
function lyMono(chans){
  const n = chans[0].length, out = new Float32Array(n), k = chans.length;
  for(const c of chans) for(let i = 0; i < n; i++) out[i] += c[i] / k;
  return out;
}
/* dB of each LY_FRAME_SEC frame (-120 for digital silence). */
function lyFrames(mono, fs){
  const len = Math.max(1, Math.round(LY_FRAME_SEC * fs)), n = Math.ceil(mono.length / len), db = new Float32Array(n);
  for(let f = 0; f < n; f++){
    let s = 0;
    const a = f * len, b = Math.min(mono.length, a + len);
    for(let i = a; i < b; i++) s += mono[i] * mono[i];
    const ms = s / Math.max(1, b - a);
    db[f] = ms > 1e-12 ? 10 * Math.log10(ms) : -120;
  }
  return db;
}
/* { ref: the loud frames' level, silent: 1 per silent frame }. A recording with no sound at all is silent throughout. */
function lySilence(db){
  const sorted = Array.from(db).sort((x, y) => x - y);
  const ref = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.9))] : -120;
  const silent = new Uint8Array(db.length);
  for(let i = 0; i < db.length; i++) silent[i] = ref <= -100 || db[i] < ref - LY_SILENT_DB ? 1 : 0;
  return { ref, silent };
}
/* The stretch to hear, in seconds: { from, to }, or null when every frame is silent. */
function lyTrim(silent, durSec){
  let a = -1, b = -1;
  for(let i = 0; i < silent.length; i++) if(!silent[i]){ if(a < 0) a = i; b = i; }
  if(a < 0) return null;
  const from = Math.max(0, a * LY_FRAME_SEC - LY_EDGE_PAD_SEC), to = Math.min(durSec, (b + 1) * LY_FRAME_SEC + LY_EDGE_PAD_SEC);
  return { from: Math.round(from * 100) / 100, to: Math.round(to * 100) / 100 };
}
/* How many windows the engine hears in `sec` seconds (the pipeline's own walk: 30 s windows, each the last 20 s on). */
function lyWindows(sec){
  const jump = LY_WIN_SEC - 2 * LY_STRIDE_SEC;
  return sec <= LY_WIN_SEC ? 1 : 1 + Math.ceil((sec - LY_WIN_SEC) / jump);
}
/* The language choice ('auto', 'en', 'es') as the engine names it; anything else is Auto. */
function lyLangOf(choice){ return Object.prototype.hasOwnProperty.call(LY_LANGS, choice) ? LY_LANGS[choice] : null; }
/* Auto: where the engine asks the model "English or Spanish?" (the library has no language detection of its own and
   would take every song for English): up to LY_LANG_LOOKS windows of LY_WIN_SEC spread over the stretch it hears, in
   seconds of that stretch, so an instrumental intro does not decide alone. */
const LY_LANG_LOOKS = 3;
function lyLangWindows(sec){
  if(!(sec > LY_WIN_SEC)) return [{ from: 0, to: Math.max(0, sec || 0) }];
  const out = [];
  for(let k = 1; k <= LY_LANG_LOOKS; k++){
    const mid = sec * k / (LY_LANG_LOOKS + 1), from = Math.min(sec - LY_WIN_SEC, Math.max(0, mid - LY_WIN_SEC / 2));
    out.push({ from: Math.round(from * 100) / 100, to: Math.round((from + LY_WIN_SEC) * 100) / 100 });
  }
  return out;
}
/* Each look's log odds of Spanish over English (the model's two scores, one each); their sum decides. */
function lyLangPick(odds){
  const sum = (odds || []).filter(x => isFinite(x)).reduce((a, x) => a + x, 0);
  return sum > 0 ? 'es' : 'en';
}

/* What went wrong, from an error's words (the engine's own kinds pass through): 'missing' (the model host says the file
   is not there: 404, or 401, which huggingface.co answers for a model that is gone), 'host' (the model host answered
   with another error), 'download' (the model did not arrive: the network, or a school filter's 403), 'memory' (the
   computer ran out), 'gpu' (the graphics chip stopped), else 'other'. transformers.js 4.3.2 words an HTTP error
   "Could not locate file: "<url>"." (404), "Unauthorized access to file" (401), "Forbidden access to file" (403),
   "<Bad gateway…> error occurred while trying to load file" or "Error (<code>) occurred while trying to load file". */
function lyErrorKind(kind, text){
  if(kind === 'nogpu' || kind === 'download' || kind === 'missing' || kind === 'host' || kind === 'memory' || kind === 'gpu' || kind === 'stopped') return kind;
  const t = String(text || '');
  if(/out of memory|\bOOM\b|allocation fail|failed to allocate|array buffer allocation|createBuffer.*(?:size|memory)|exceeds the max/i.test(t)) return 'memory';
  if(/device (?:was )?lost|GPUDevice|webgpu.*(?:lost|fail)|navigator\.gpu/i.test(t)) return 'gpu';
  if(/could not locate file|unauthorized access to file|\(status:? ?40[14]\)|status(?: code)?:? ?40[14]\b/i.test(t)) return 'missing';
  if(/forbidden access to file|failed to fetch|network|load failed|ERR_[A-Z_]+/i.test(t)) return 'download';
  if(/\berror(?: \(\d{3}\))? occurred while trying to load file|status(?: code)?:? ?(?:4|5)\d\d\b/i.test(t)) return 'host';
  if(/timed? ?out/i.test(t)) return 'download';
  return 'other';
}

/* ── 2. One piece's text ── */
const LY_CTRL_RE = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u00AD\u061C\u200B-\u200F\u2028\u2029\u202A-\u202E\u2060-\u2069\uFEFF]/g;
const LY_SOUND = 'music|musica|música|musique|musik|applause|aplausos|laughter|laughs|laughing|risas|instrumental|strumming|strums|strum|plucking|picking|solo|clapping|claps|breathing|sighs|chuckles|rasgueo|guitarras|batería|bateria|tambores|singing|sings|cantando|canta|humming|hums|whistling|silbido|silbidos|inaudible|noise|ruido|silence|silencio|static|beep|bell|drums|guitar|guitarra|piano|upbeat|soft|gentle|dramatic|sad|happy|intro|outro|playing|plays|continues|fades|fading|cheering|crowd|vocalizing|vocalizes|chorus|coro|bajo|bass|in|out|de|fondo|background|suave|alegre|triste|dramática|dramatica|tocando|sonando';
const LY_SOUND_RE = new RegExp('^(?:(?:' + LY_SOUND + ')[\\s,.!-]*)+$', 'i');
/* Words only: no control characters, no ♪, no sound tags, no speaker dash, single spaces, no closing period or comma. */
function lyClean(raw){
  let s = String(raw == null ? '' : raw).normalize('NFC').replace(/\t/g, ' ').replace(/\r?\n|\u2028|\u2029/g, ' ').replace(LY_CTRL_RE, '');
  s = s.replace(/[♪♫♬♩🎵🎶🎼]/gu, ' ');
  /* [anything] is a tag Whisper writes (and a line in square brackets would read as a chart heading) */
  s = s.replace(/\[[^\]]*\]/g, ' ');
  s = s.replace(/\(([^)]*)\)|\*([^*]*)\*/g, (m, a, b) => LY_SOUND_RE.test(String(a != null ? a : b).trim()) ? ' ' : m);
  s = s.replace(/\s+/g, ' ').trim().replace(/^(?:[-–—]|#+)\s*/, '').replace(/\s*[,;:]+$/, '').replace(/([^.])\.$/, '$1').trim();
  return s;
}
/* A line of words the chart would read as something else: every word a chord name ("A", "Am I" is words) is a CHORD
   LINE there, so its first letter is written small ("a"); QS_CHORD_RE in app/quicksongs.js, copied (this page loads
   no site file; tools/lyrics-shape-sim.mjs runs the chart's own line rules over every result). */
const LY_CHORD_RE = /^[A-G](#|b)?(maj|min|m|dim|aug|sus|add|\+|°|ø|[0-9])*(\/[A-G](#|b)?)?$/;
function lyNotChords(text){
  const w = text.split(' ').filter(Boolean);
  return w.length && w.every(x => LY_CHORD_RE.test(x)) ? text.charAt(0).toLowerCase() + text.slice(1) : text;
}
/* The same words as a key: no accents, no case, no punctuation. */
function lyKey(s){ return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ' ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
/* The credits' own words (on lyKey's text: no accents, no case, no punctuation). Each is a phrase a credit uses, not a
   lone word a song may sing ("subscribe", "lyrics by", "todos los derechos", "más información" alone are kept). */
const LY_CREDIT_RES = [
  /\b(?:thanks?|thank you)(?: (?:so|very) much)? for (?:watching|listening|viewing|your attention)\b/,
  /\b(?:please|and|to|don't forget to|dont forget to|remember to) subscribe\b/, /\bsubscribe (?:to|for) (?:my|our|the|this) (?:channel|videos?)\b/,
  /\blike (?:and|&) (?:share|comment)\b.*\b(?:subscribe|video|channel)\b/, /^like (?:and|&) (?:share|comment)$/, /\b(?:hit|smash) (?:the|that) (?:like|bell)\b/,
  /^(?:subtitles?|captions?|transcript(?:ion)?|transcribed|translated|translation|synced|lyrics) (?:by|from|made by|provided by)\b/,
  /\bamara ?org\b/, /\bsubt[ií]tul/, /\buntertitel/, /\bsous titr/,
  /\bgracias por (?:ver|mirar|escuchar|su atencion|tu atencion|vernos)\b/, /^suscri(?:be|bete|banse)\b/, /\bsuscri(?:be|bete|banse|birte|birse)\b.*\bcanal\b/,
  /\bdale (?:a )?like\b/, /\bno olvides\b.*\b(?:like|canal|suscrib)/, /\bmas informacion\b.*\b(?:visit[ae]|sitio|pagina|web|canal|enlace)\b/,
  /\bcopyright\b|\ball rights reserved\b|\btodos los derechos reservados\b/,
];
/* Why a cleaned line is a credit Whisper makes up ('' when it is not). A web address: an http or www one anywhere; a
   bare one ("amara.org") only in a line of at most LY_ADDR_WORDS words ("Meet me at yahoo.com tonight" is sung). */
const LY_ADDR_WORDS = 3;
function lyJunk(text){
  const raw = String(text);
  if(/https?:|www\.|©/i.test(raw)) return 'credit';
  if(/\b[a-z0-9-]+\.(?:com|net|org|tv|es|mx)\b/i.test(raw) && raw.split(' ').filter(Boolean).length <= LY_ADDR_WORDS) return 'credit';
  const k = lyKey(raw);
  return LY_CREDIT_RES.some(re => re.test(k)) ? 'credit' : '';
}
const LY_FILLER = new Set(['thank you', 'thank you very much', 'thank you so much', 'thanks', 'you', 'bye', 'bye bye', 'goodbye',
  'okay', 'ok', 'so', 'the end', 'gracias', 'muchas gracias', 'adios', 'chao', 'chau', 'hasta luego', 'fin']);
/* The same phrase over and over inside one line, cut to LY_MAX_REPEAT copies (LY_MAX_WORD for a single word). */
function lyDeloop(text){
  let w = text.split(' ');
  for(let n = 1; n <= 8; n++){
    const most = n === 1 ? LY_MAX_WORD : LY_MAX_REPEAT, out = [];
    let i = 0;
    while(i < w.length){
      let reps = 1;
      const key = w.slice(i, i + n).map(lyKey).join(' ');
      if(i + n <= w.length && key) while(i + (reps + 1) * n <= w.length && w.slice(i + reps * n, i + (reps + 1) * n).map(lyKey).join(' ') === key) reps++;
      if(reps > most){ out.push(...w.slice(i, i + most * n)); i += reps * n; }
      else { out.push(w[i]); i++; }
    }
    w = out;
  }
  return w.join(' ');
}

/* ── Lines: one sung phrase a line ── */
/* A piece's text cut into lines: at sentence ends (both sides 3 words or more), then a too-long line at the comma
   nearest its middle, else into even parts. → [{ text, at }] (at: where the line starts in the piece, 0..1). */
function lySplit(text){
  const total = Math.max(1, text.length);
  let parts = [{ s: text, off: 0 }];
  const words = s => s.split(' ').filter(Boolean).length;
  /* sentences */
  const sent = [];
  for(const p of parts){
    const re = /([.!?…]+["'»”]?)\s+(?=[¿¡"'«“]?[A-ZÁÉÍÓÚÑ0-9])/g;
    let last = 0, m;
    while((m = re.exec(p.s))){
      const cut = m.index + m[1].length, a = p.s.slice(last, cut).trim(), rest = p.s.slice(cut).trim();
      if(words(a) >= 3 && words(rest) >= 3){ sent.push({ s: a, off: p.off + last }); last = m.index + m[0].length; }
    }
    sent.push({ s: p.s.slice(last).trim(), off: p.off + last });
  }
  parts = sent.filter(p => p.s);
  /* too long */
  const out = [];
  const cutLong = p => {
    const ws = p.s.split(' ');
    if(ws.length <= LY_LINE_MAX_WORDS){ out.push(p); return; }
    let best = -1, bestD = Infinity;
    for(let i = 0; i < ws.length - 1; i++){
      if(/[,;:]$/.test(ws[i]) && i + 1 >= 3 && ws.length - i - 1 >= 3){ const d = Math.abs(i + 1 - ws.length / 2); if(d < bestD){ bestD = d; best = i; } }
    }
    const at = best >= 0 ? best + 1 : Math.ceil(ws.length / Math.ceil(ws.length / LY_LINE_MAX_WORDS));
    const a = ws.slice(0, at).join(' '), b = ws.slice(at).join(' ');
    cutLong({ s: a, off: p.off });
    cutLong({ s: b, off: p.off + a.length + 1 });
  };
  parts.forEach(cutLong);
  return out.map(p => ({ text: lyClean(p.s), at: Math.min(1, p.off / total) })).filter(p => p.text);
}

/* ── 3. The pieces → the words ── */
/* segments: [{ start, end, text }] in seconds of the whole recording (end may be null); opts: { silent, durSec }
   (silent: lySilence's frames; without it nothing is dropped for silence). */
function lyShape(segments, opts){
  const o = opts || {}, silent = o.silent || null, dur = Number(o.durSec) || 0;
  const segs = (Array.isArray(segments) ? segments : [])
    .map(g => ({ start: Number(g && g.start), end: g && g.end != null ? Number(g.end) : null, raw: String(g && g.text != null ? g.text : '') }))
    .filter(g => isFinite(g.start) && g.start >= 0)
    .sort((a, b) => a.start - b.start);
  segs.forEach((g, i) => {
    const next = segs[i + 1];
    if(g.end == null || !isFinite(g.end) || g.end <= g.start) g.end = next && next.start > g.start ? next.start : g.start + 2;
    if(dur && g.end > dur) g.end = Math.max(g.start, dur);
  });
  const dropped = [], keep = [];
  const drop = (g, why, text) => dropped.push({ text: text != null ? text : lyClean(g.raw) || g.raw.trim(), start: Math.round(g.start * 100) / 100, why });
  /* how much of a piece is in silent frames (0..1; null without the frames) */
  const quietPart = g => {
    if(!silent || !silent.length) return null;
    const a = Math.floor(g.start / LY_FRAME_SEC), b = Math.max(a + 1, Math.ceil(g.end / LY_FRAME_SEC));
    let n = 0, s = 0;
    /* a frame past the recording's end is silence: Whisper times words it makes up in the zero-padded last window there */
    for(let f = a; f < b; f++){ n++; s += f < silent.length ? silent[f] : 1; }
    return n > 0 ? s / n : null;
  };
  const quiet = g => { const q = quietPart(g); return q != null && q >= 0.8; };
  /* where the music is: the first and last frame that is not silent (seconds) */
  let musicFrom = null, musicTo = null;
  if(silent) for(let f = 0; f < silent.length; f++) if(!silent[f]){ if(musicFrom == null) musicFrom = f * LY_FRAME_SEC; musicTo = (f + 1) * LY_FRAME_SEC; }
  /* a lone "Thank you" is made up only where the music is not: half of it in silence, or starting as the music ends,
     or ending before it starts (without the frames, never) */
  const offMusic = (g, last) => {
    const q = quietPart(g);
    if(q == null || musicFrom == null) return false;
    return q >= LY_FILLER_QUIET || (last ? g.start >= musicTo - LY_FRAME_SEC : g.end <= musicFrom + LY_FRAME_SEC);
  };
  for(const g of segs){
    const text = lyClean(g.raw);
    if(!text){ if(g.raw.trim()) drop(g, 'tag'); continue; }
    const junk = lyJunk(text);
    if(junk){ drop(g, junk, text); continue; }
    if(quiet(g)){ drop(g, 'silence', text); continue; }
    const short = lyDeloop(text);
    if(short !== text) drop(g, 'cut', text);
    keep.push(Object.assign({}, g, { text: short }));
  }
  /* "Thank you" alone as the first or last line, where the music is not */
  while(keep.length && LY_FILLER.has(lyKey(keep[keep.length - 1].text)) && offMusic(keep[keep.length - 1], true)){ const g = keep.pop(); drop(g, 'filler', g.text); }
  while(keep.length && LY_FILLER.has(lyKey(keep[0].text)) && offMusic(keep[0], false)){ const g = keep.shift(); drop(g, 'filler', g.text); }
  /* lines, each with its start, and the end its words are taken to reach */
  const lines = [];
  for(const g of keep){
    const parts = lySplit(g.text), span = g.end - g.start;
    parts.forEach((p, i) => {
      const start = g.start + span * p.at, nextAt = i + 1 < parts.length ? g.start + span * parts[i + 1].at : g.end;
      const words = p.text.split(' ').length, sung = start + words * LY_SUNG_SEC + LY_SUNG_PAD;
      lines.push({ text: p.text, start, end: Math.min(nextAt, Math.max(sung, start)) });
    });
  }
  /* loops: the same line again sooner than it could be sung (a chorus sung again and again at a singing pace is kept) */
  const out = [];
  lines.forEach((l, i) => {
    /* the copy heard just before (kept or not): a chain of quick copies is one loop */
    const prev = lines[i - 1], same = prev && lyKey(prev.text) === lyKey(l.text);
    const soon = same && l.start - prev.start < Math.max(LY_LOOP_SEC, l.text.split(' ').length * LY_LOOP_WORD_SEC);
    if(soon) dropped.push({ text: l.text, start: Math.round(l.start * 100) / 100, why: 'loop' });
    else out.push(l);
  });
  /* blank lines at long gaps */
  const res = [];
  out.forEach((l, i) => {
    if(i && l.start - out[i - 1].end >= LY_GAP_SEC) res.push({ text: '', start: null });
    res.push({ text: lyNotChords(l.text), start: Math.round(l.start * 100) / 100, end: Math.round(l.end * 100) / 100 });
  });
  dropped.sort((a, b) => a.start - b.start);
  return { text: res.map(l => l.text).join('\n'), lines: res, dropped };
}
