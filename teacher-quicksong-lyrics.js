/* ── Quick song: the words by listening (quick songs stage 4, 2026-12-10) ─────────────────────────────────────────
   Under the recording on the Quick song page (teacher-quicksong.js), when the page has one (made in this tab, or the
   song's stored copy): "Write the words by listening", a language (Auto first, then English, Spanish), a status line
   while it works, Cancel, and two plain lines (a first draft, expect wrong words; the recording stays on this
   computer, only the model is downloaded).
   THE WORK IS NOT HERE. The button opens lyrics.html (a console-only page at the site root with its OWN
   Content-Security-Policy: it may reach the Hugging Face hosts the model comes from, which index.html's policy, and so
   every student page, does not allow) in a new tab, named TQS_WORDS_TAB so a second press reuses it, and hands it the
   recording's bytes by postMessage (a transferable ArrayBuffer, a copy: this tab keeps its own), with the language.
   Whisper runs there, in a Worker; this page stays usable. Messages: lyrics/page.js's header lists them. This page
   takes a message only from the tab it opened (e.source) with this site's origin, and only with the id of its job.
   Why postMessage and not a BroadcastChannel: a channel reaches every tab of the site, so a second console tab would
   hear (and could answer) another's job; the window reference ties the two tabs together, and the bytes move without a
   copy.
   THE WORDS COME BACK as text, one sung phrase a line, a blank line at a long gap (lyrics/shape.js), with each line's
   start second, and the lines the words tab left out as made up (credits, lines in silence, loops; review 6, R6-2:
   listed under the result, "Left out as likely made up by the listening", so a real line can be typed back in; the
   list is the tab's, checked here: text, bounded, escaped). Into the chart box: an EMPTY box is filled; a box with text
   is NEVER overwritten without a question that says what would be replaced (in place of its N lines, under them, or
   nowhere). Each line's start second (and end, when the tab sends one) is kept
   in page state only (tqs.wordsAt: { lines, line: the box's line, from 0, where they begin, lang, chords }), never in the
   doc. 2026-12-10 (Jonathan): CUSS WORDS AND SLURS, English and Spanish (TQS_WORDS_CUSS: whole words, any case, with or
   without accents), are masked as *** before the words go anywhere, each line and its times kept; the words masked are
   listed with their times under the result, for Jonathan to check. And a box that has NO chord line once the words are
   in gets the chords guessed by listening over them (tqsWordsChords; teacher-quicksong-listen.js, tqlGuess and
   tqlChordsOverWords), so an mp3 alone makes a chart; the line says they are a guess, to be checked. Nothing here writes the class's data. Reading the stored copy back (songFileLoadBytes, when this tab has
   no copy of its own) counts one song download in songFilesUsage/<month>, as any play of it does (songFileCount, the
   first read in a page; review 6, R6-11); the console sim stubs songFileLoadBytes, so its "wrote nothing" covers
   this part's own code only.
   A TAB THAT GOES AWAY: closed (win.closed, looked for each TQS_WORDS_WAITS.watch), reloaded (a 'ready' with another
   page-load mark while it works) or quiet for TQS_WORDS_WAITS.quiet (no status or 'alive'): said in one line, "Press
   again" (review 6, R6-10).
   STOPS: leaving the page (tqsDrop, tqsLeave), picking another mp3 (tqsPickMp3) or removing the recording
   (tqsRecRemove) calls tqsWordsStop: the job's result is dropped and the words tab is told to stop (cancel). Its tab
   closed meanwhile: said, and the job ends. A pop-up blocked: said, with what to do.
   tools/quick-song-console-sim.mjs runs it (its block 16, tools/quick-song-lyrics-cases.mjs) with a made-up words tab;
   tools/quick-song-console-shots.mjs draws it in headless Chrome with a stand-in engine. Console text, English only. */
const TQS_WORDS_LANG_DEFAULT = 'auto';          // the language choice's start: Auto (checks.mjs 1gd pins it)
const TQS_WORDS_LANGS = [['auto', 'Auto'], ['en', 'English'], ['es', 'Spanish']];
const TQS_WORDS_TAB = 'gc-lyrics';
/* The lines the words tab left out, listed under the result: why each went (lyrics/shape.js's reasons), how many shown. */
const TQS_WORDS_WHY = { credit: 'a made-up credit', tag: 'a sound tag', silence: 'heard in silence', filler: 'a lone word where the music is not', loop: 'repeated faster than it could be sung', cut: 'cut short in the box: the same words over and over' };
const TQS_WORDS_LEFT_MAX = 200, TQS_WORDS_LEFT_SHOWN = 12;
/* How long the words tab may take to answer, how often it is asked, how often its being closed is looked for, and how
   long it may say nothing while it works (ms; it says 'alive' every LY_BEAT_MS, a background tab's timers can be held
   to one a minute). An object, so the console sim can shorten them. */
const TQS_WORDS_WAITS = { ready: 20000, hello: 250, watch: 1000, quiet: 150000 };
let tqsWordsBound = false;
/* Cuss words and slurs, masked in the words heard before they go in the box (Jonathan, 2026-12-10: "the word detector
   should automatically leave out cuss words and inappropriate language in english and spanish"). Each entry is ONE
   whole word with its endings, as a regular expression over the word in lower case with its accents taken off (ñ is
   kept: "coño" is masked, "cono", a cone, is not). Whole words only (tqsCussMask): "class", "assume", "Scunthorpe",
   "computadora", "disputa" and "pitón" are never touched. Left out on purpose, as everyday words in another sense:
   damn, dammit, damned (Jonathan, 2026-12-10: "damn is ok"), goddamn and god damn (2026-12-12: "god damn is fine"), hell, crap, dick, cock, tit, hoe, prick, chink, coon, cum; zorra, coger, concha, polla, pito, negro, gallo,
   huevo, perra, mamada, gonorrea. tools/quick-song-lyrics-cases.mjs runs every entry and the words that must stay. */
const TQS_WORDS_CUSS = [
  '(?:mother|motha|mutha|muther)?fu+c?k+(?:s|ed|er|ers|a|as|az|in|ing|ings|en|face|faces|head|heads|wit|wits|tard|tards|ery|boy|boys)?',
  '(?:bull|horse|dip|ape|bat|chicken)?shit(?:s|e|ty|tier|tiest|ted|ting|head|heads|hole|holes|face|faces|load|loads|less|show|shows|bag|bags|stain|stains|storm|storms|ter|ters)?',
  'bitch(?:es|y|ier|in|ing|ed|ass)?', 'son(?:of|ofa|ova)bitch(?:es)?',
  '(?:dumb|jack|smart|bad)?ass(?:es|hole|holes|wipe|wipes|hat|hats)?', 'arse(?:s|hole|holes)?',
  'cunts?', 'twats?', 'wank(?:er|ers|ing|ed)?', 'cocksuck(?:er|ers|ing)?', 'dickheads?', 'puss(?:y|ies)', 'bastards?',
  'piss(?:ed|es|ing)?', 'whores?', 'sluts?', 'slutty',
  'nigg(?:a|as|az|er|ers|ah|uh)', 'fag(?:s|got|gots|gy)?', 'dykes?', 'retard(?:s|ed)?', 'spics?', 'kikes?', 'wetbacks?',
  'beaners?', 'trann(?:y|ies)',
  'put(?:a|as|o|os|ita|itas|ito|itos|azo|azos|ada|adas|ear|eo|ero|eros)', '(?:hijue|hijoe|hijode|jue)putas?',
  'pendej(?:o|os|a|as|ada|adas|ete|etes|azo|ear|eando)',
  'ching(?:a|as|o|os|ar|ue|uen|ues|ado|ada|ados|adas|adera|aderas|on|ona|ones|onas|aste|ando|amos|ate|ao|azo|azos|uita|uitas)',
  'cabr(?:on|ona|ones|onas|onazo|onazos)', 'jod(?:er|ido|ida|idos|idas|ete|anse|an|a|as|e|es|o|iendo|amos)',
  'mierd(?:a|as|ita|itas|oso|osa|osos|osas)', 'coños?', 'verg(?:a|as|azo|azos|uiza)', 'cul(?:o|os|ero|eros|era|eras|eado)',
  'maric(?:on|ones|ona|onas|a|as)', 'carajos?', 'pinches?', 'gilipollas', 'cojon(?:es|udo|uda|udos|udas)?',
  'malparid(?:o|a|os|as)', 'mamahuevos?', 'jot(?:o|os)', 'sudacas?',
];
const TQS_WORDS_CUSS_RE = new RegExp('^(?:' + TQS_WORDS_CUSS.join('|') + ')$');
const TQS_WORDS_MASK = '***';

/* ── Drawn under the recording (tqsPageHtml) ── */
function tqsWordsHtml(){
  if(!tqs || !tqs.rec) return '';
  const w = tqs.words, busy = !!w && (w.state === 'open' || w.state === 'run');
  const off = sbBusy || tqs.pdfReading ? ' disabled' : '', lang = tqs.wordsLang || TQS_WORDS_LANG_DEFAULT;
  const opts = TQS_WORDS_LANGS.map(([v, n]) => `<option value="${v}"${v === lang ? ' selected' : ''}>${n}</option>`).join('');
  return `<div class="sb-field tqs-words" data-tqs-words data-state="${w ? escAttr(w.state) : 'none'}"><div class="sb-h">The words by listening <span class="tqs-opt">(optional)</span></div>`
    + `<div class="sb-row"><button type="button" class="sb-btn small" data-sb-act="tqs-words-go"${busy ? ' disabled' : off}>Write the words by listening</button>`
    + `<select class="sb-input small" data-tqs-wordslang aria-label="The song's language"${busy ? ' disabled' : off}>${opts}</select>`
    + (busy ? `<button type="button" class="sb-btn small" data-sb-act="tqs-words-cancel">Cancel</button>` : '') + `</div>`
    + `<div class="tqs-note" role="status" data-tqs-wordsline${w && w.line ? '' : ' hidden'}>${w && w.line ? escHtml(w.line) : ''}</div>`
    + (w && w.state === 'ask' ? tqsWordsAskHtml(w) : '')
    + (w && w.dropped && w.dropped.length && (w.state === 'ask' || w.state === 'done') ? tqsWordsLeftHtml(w.dropped) : '')
    + (w && w.masked && w.masked.length && (w.state === 'ask' || w.state === 'done') ? tqsWordsMaskedHtml(w.masked) : '')
    + `<div class="sb-hint">A first draft by listening: expect wrong words, and read it against the song. The chords still go on a line above the words.</div>`
    + `<div class="sb-hint">The recording stays on this computer; only the model is downloaded (about 1.6 GB, the first time). It works in a new tab.</div>`
    + `</div>`;
}
/* The question when the box has text: what would be replaced, said with its line count and first line. The box's text
   it was drawn over is kept (w.askedOn): an answer to a question the box has changed under is not acted on (review 6,
   R6-4: typing goes on while it shows, and "In place of the box's 2 lines" must never replace 5). */
function tqsWordsAskHtml(w){
  w.askedOn = String(tqs.text);
  const lines = String(tqs.text).replace(/\s+$/, '').split('\n'), first = (lines.find(l => l.trim()) || '').trim();
  const n = lines.length, m = w.result.lines.filter(l => l.text).length, s = k => k === 1 ? '' : 's';
  return `<div class="sb-flag" data-tqs-wordsask><span class="fi">?</span><div class="sb-flag-body"><b>${m} line${s(m)} of words heard. The chart box already has ${n} line${s(n)}</b> (it starts “${escHtml(first.length > 60 ? first.slice(0, 60) + '…' : first)}”). Where do the words go?`
    + `<div class="sb-row"><button type="button" class="sb-btn small" data-sb-act="tqs-words-replace">In place of the box's ${n} line${s(n)} (they are replaced)</button>`
    + `<button type="button" class="sb-btn small" data-sb-act="tqs-words-under">Under them</button>`
    + `<button type="button" class="sb-btn small" data-sb-act="tqs-words-keep">Nowhere: keep the box as it is</button></div></div></div>`;
}
/* The lines the words tab left out as made up, in a short plain list (the first TQS_WORDS_LEFT_SHOWN; the tab has all). */
function tqsWordsLeftHtml(list){
  const shown = list.slice(0, TQS_WORDS_LEFT_SHOWN), more = list.length - shown.length;
  const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  return `<div class="tqs-note" data-tqs-wordsleft>Left out as likely made up by the listening (type back any that is really sung):<ul>`
    + shown.map(d => `<li>${d.start != null ? clock(d.start) + ' ' : ''}“${escHtml(d.text)}” <span class="tqs-opt">(${escHtml(TQS_WORDS_WHY[d.why] || 'left out')})</span></li>`).join('')
    + `</ul>${more > 0 ? `And ${more} more: the words tab lists them all.` : ''}</div>`;
}
/* The words masked as cuss words or slurs (TQS_WORDS_CUSS), in the same short list: each with its time, so a word
   heard wrong can be typed back. */
function tqsWordsMaskedHtml(list){
  const shown = list.slice(0, TQS_WORDS_LEFT_SHOWN), more = list.length - shown.length;
  const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  return `<div class="tqs-note" data-tqs-wordsmasked>Shown as ${TQS_WORDS_MASK} in the box, as cuss words or slurs (type back any that was heard wrong):<ul>`
    + shown.map(d => `<li>${d.start != null ? clock(d.start) + ' ' : ''}“${escHtml(d.word)}”</li>`).join('')
    + `</ul>${more > 0 ? `And ${more} more.` : ''}</div>`;
}
/* Redraws the block alone (a full paint would lose the caret in the box being typed in). */
function tqsWordsShow(){
  const el = document.querySelector('[data-tqs-words]');
  if(el) el.outerHTML = tqsWordsHtml();
}
/* A status line from the words tab: the line alone. */
function tqsWordsLine(){
  const el = document.querySelector('[data-tqs-wordsline]'), w = tqs && tqs.words;
  if(!el || !w) return;
  el.hidden = !w.line; el.textContent = w.line || '';
}

/* ── Buttons (tqsAct routes 'tqs-words-*' here) and the language (tqsChange) ── */
function tqsWordsAct(act){
  if(act === 'tqs-words-go'){ tqsWordsGo(); return true; }
  const w = tqs && tqs.words;
  if(act === 'tqs-words-cancel'){ if(w && (w.state === 'open' || w.state === 'run')){ tqsWordsStop(tqs); tqs.words = { id: '', state: 'stopped', line: 'Stopped.' }; tqsWordsShow(); } return true; }
  if(!w || w.state !== 'ask') return true;
  if((act === 'tqs-words-replace' || act === 'tqs-words-under') && String(tqs.text) !== w.askedOn){
    w.line = 'The chart box changed since the question was asked: here it is again, for the box as it is now.';
    tqsWordsShow();
    return true;
  }
  if(act === 'tqs-words-replace') tqsWordsFill(tqs, w, 'replace');
  else if(act === 'tqs-words-under') tqsWordsFill(tqs, w, 'under');
  else if(act === 'tqs-words-keep'){ w.state = 'done'; w.line = 'The box is as it was. The words are still in the words tab, to copy.'; w.result = null; tqsWordsShow(); }
  return true;
}
function tqsWordsLang(v){ if(tqs) tqs.wordsLang = TQS_WORDS_LANGS.some(x => x[0] === v) ? v : TQS_WORDS_LANG_DEFAULT; }

/* ── The job ── */
function tqsWordsGo(){
  const me = tqs;
  if(!me || !me.rec || sbBusy || me.pdfReading) return;
  tqsWordsStop(me);
  const id = 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  let win = null;
  try { win = window.open('lyrics.html#console', TQS_WORDS_TAB); } catch(e){ win = null; }
  if(!win){
    me.words = { id, state: 'fail', line: 'The browser blocked the new tab. Allow pop-ups for this site (the icon at the right end of the address bar), then press again.' };
    tqsWordsShow();
    return;
  }
  const w = me.words = { id, state: 'open', win, line: 'Opening the words tab…', lang: me.wordsLang || TQS_WORDS_LANG_DEFAULT, name: me.rec.name || 'the recording', ready: false, bytes: null, timers: [] };
  tqsWordsBind();
  const live = () => tqs === me && me.words === w;
  const later = (fn, ms) => w.timers.push(setTimeout(() => { if(live()) fn(); }, ms));
  /* asked until it answers (a tab opened before is reused, and its page is already loaded); given up after a while */
  const hello = () => { if(w.ready) return; try { win.postMessage({ gc: 'lyrics', type: 'hello' }, location.origin); } catch(e){} later(hello, TQS_WORDS_WAITS.hello); };
  hello();
  later(() => { if(!w.ready) tqsWordsEnd(me, w, 'fail', 'The words tab did not answer. Press again.'); }, TQS_WORDS_WAITS.ready);
  /* review 6, R6-10: a tab closed, or gone quiet while it works (navigated away, crashed, its computer asleep), is said */
  const watch = () => {
    if(w.state !== 'open' && w.state !== 'run') return;
    if(win.closed){ tqsWordsEnd(me, w, 'stopped', 'The words tab was closed before it finished.'); return; }
    if(w.state === 'run' && Date.now() - w.heard > TQS_WORDS_WAITS.quiet){ tqsWordsEnd(me, w, 'fail', `The words tab has said nothing for ${tqsSecs(TQS_WORDS_WAITS.quiet)} (it was left, or the computer slept). Press again.`); return; }
    later(watch, TQS_WORDS_WAITS.watch);
  };
  later(watch, TQS_WORDS_WAITS.watch);
  tqsWordsBytes(me).then(bytes => {
    if(!live()) return;
    w.bytes = bytes;
    tqsWordsSend(me, w);
  }, e => { if(live()) tqsWordsEnd(me, w, 'fail', 'The recording could not be read back: ' + tqsListenWhy(e) + '. Press again.'); });
  tqsWordsShow();
}
/* The recording's bytes: the copy made in this tab, else the stored one read back (bounded, as the chords' reading). */
async function tqsWordsBytes(me){
  const rec = me.rec;
  if(rec.bytes) return rec.bytes;
  if(typeof songFileLoadBytes !== 'function') throw { why: 'the stored recording cannot be read here' };
  return tqsListenWithin(songFileLoadBytes(rec.audio.id), TQS_WAITS.read, `the stored recording took more than ${tqsSecs(TQS_WAITS.read)} to read`);
}
/* Both the tab ready and the bytes in hand: the job goes (a copy of the bytes, moved, not cloned). */
function tqsWordsSend(me, w){
  if(!w.ready || !w.bytes || w.state !== 'open') return;
  const buf = w.bytes.slice().buffer;
  w.bytes = null;
  try { w.win.postMessage({ gc: 'lyrics', type: 'job', id: w.id, lang: w.lang, name: String(w.name).slice(0, 200), bytes: buf }, location.origin, [buf]); }
  catch(e){ tqsWordsEnd(me, w, 'fail', 'The recording could not be handed to the words tab. Press again.'); return; }
  w.state = 'run'; w.line = 'The words tab has the recording…'; w.heard = Date.now();
  tqsWordsShow();
}
function tqsWordsEnd(me, w, state, line){
  w.timers.forEach(t => clearTimeout(t)); w.timers = [];
  w.state = state; w.line = line; w.bytes = null;
  if(tqs === me) tqsWordsShow();
}
/* The page let go, another recording, the recording removed, Cancel: the job stops and its result is dropped. */
function tqsWordsStop(s){
  const w = s && s.words;
  if(!w) return;
  if(w.timers) w.timers.forEach(t => clearTimeout(t));
  if(w.win && (w.state === 'open' || w.state === 'run')){ try { w.win.postMessage({ gc: 'lyrics', type: 'cancel', id: w.id }, location.origin); } catch(e){} }
  s.words = null;
}

/* ── Cuss words and slurs (TQS_WORDS_CUSS) ── */
/* A word as the list is written: lower case, its accents off but ñ kept. */
function tqsCussKey(w){ return String(w).toLowerCase().normalize('NFD').replace(/[\u0300-\u0302\u0304-\u036f]/g, '').normalize('NFC'); }
/* text → { text, words }: each whole word on the list (a run of letters, their marks and digits, so a word inside a
   longer one is never one) replaced by TQS_WORDS_MASK, the punctuation around it kept; words: what was masked. */
function tqsCussMask(text){
  const words = [];
  const out = String(text).replace(/[\p{L}\p{M}\p{N}]+/gu, w => { if(!TQS_WORDS_CUSS_RE.test(tqsCussKey(w))) return w; words.push(w); return TQS_WORDS_MASK; });
  return { text: out, words };
}

/* ── The words tab's messages ── */
function tqsWordsBind(){
  if(tqsWordsBound) return;
  tqsWordsBound = true;
  window.addEventListener('message', tqsWordsMessage);
}
function tqsWordsMessage(e){
  const me = tqs, w = me && me.words, m = e && e.data;
  if(!w || !w.win || e.source !== w.win || e.origin !== location.origin || !m || typeof m !== 'object' || m.gc !== 'lyrics') return;
  /* 'ready' carries the page load's own mark: the same mark again is one more answer to a hello; another mark while
     the tab works is the tab reloaded, its job gone (review 6, R6-10) */
  if(m.type === 'ready'){
    if(!w.ready && w.state === 'open'){ w.ready = true; w.page = m.page; tqsWordsSend(me, w); }
    else if(w.state === 'run' && m.page !== w.page) tqsWordsEnd(me, w, 'fail', 'The words tab was reloaded before it finished. Press again.');
    return;
  }
  if(m.id !== w.id || w.state !== 'run') return;
  w.heard = Date.now();
  if(m.type === 'alive') return;
  if(m.type === 'status'){ w.line = String(m.text || '').slice(0, 200); tqsWordsLine(); return; }
  if(m.type === 'error'){ tqsWordsEnd(me, w, 'fail', 'The words tab: ' + String(m.line || 'something went wrong.').slice(0, 400)); return; }
  if(m.type === 'stopped'){ tqsWordsEnd(me, w, 'stopped', 'Stopped in the words tab.'); return; }
  if(m.type !== 'done') return;
  const text = typeof m.text === 'string' ? m.text.replace(/\r\n?/g, '\n') : '';
  /* each line's start, and its end when the tab sends one (lyrics/shape.js: where its words are taken to reach) */
  const lines = Array.isArray(m.lines) ? m.lines.slice(0, 5000).map(l => {
    const o = { text: String(l && l.text || ''), start: l && typeof l.start === 'number' && isFinite(l.start) ? l.start : null };
    if(o.start != null && typeof l.end === 'number' && isFinite(l.end) && l.end > o.start) o.end = l.end;
    return o;
  }) : [];
  if(text.length > QS_MAX_TEXT || QS_CTRL_RE.test(text) || text !== lines.map(l => l.text).join('\n')){ tqsWordsEnd(me, w, 'fail', 'The words tab sent words this page cannot take. Copy them from that tab.'); return; }
  try { w.win.postMessage({ gc: 'lyrics', type: 'took', id: w.id }, location.origin); } catch(err){}
  w.dropped = (Array.isArray(m.dropped) ? m.dropped.slice(0, TQS_WORDS_LEFT_MAX) : []).map(d => ({
    text: String(d && d.text != null ? d.text : '').replace(/\s+/g, ' ').trim().slice(0, 200),
    start: d && typeof d.start === 'number' && isFinite(d.start) && d.start >= 0 ? d.start : null,
    why: d && Object.prototype.hasOwnProperty.call(TQS_WORDS_WHY, d.why) ? d.why : '' })).filter(d => d.text && !QS_CTRL_RE.test(d.text));
  /* cuss words and slurs masked, the lines and their times kept; the words masked listed for Jonathan to check */
  w.masked = [];
  lines.forEach(l => { if(!l.text) return; const c = tqsCussMask(l.text); if(c.words.length){ l.text = c.text; c.words.forEach(x => w.masked.push({ start: l.start, word: x.slice(0, 60) })); } });
  w.dropped.forEach(d => { d.text = tqsCussMask(d.text).text; });
  const n = lines.filter(l => l.text).length;
  w.result = { text: lines.map(l => l.text).join('\n'), lines, lang: m.lang === 'es' ? 'es' : 'en' };
  if(!n){ w.result = null; tqsWordsEnd(me, w, 'done', 'No words were heard (an instrumental, or the words too buried in the music). Nothing was put in the box.'); return; }
  w.askedOn = String(me.text);
  tqsWordsEnd(me, w, 'ask', '');
  if(!String(me.text).trim()) tqsWordsFill(me, w, 'replace');
}
/* The words into the chart box: in place of what is there, or under it. A box that then has no chord line gets the
   chords guessed by listening over the words (tqsWordsChords). */
function tqsWordsFill(me, w, how){
  const r = w.result, was = String(me.text).replace(/\s+$/, ''), under = how === 'under' && was.trim();
  me.text = under ? was + '\n\n' + r.text : r.text;
  me.wordsAt = { lines: r.lines, line: under ? was.split('\n').length + 1 : 0, lang: r.lang };
  me.touched = true; me.done = ''; me.textNote = '';
  const n = r.lines.filter(l => l.text).length, chords = !!me.rec && !tqsHasChordLine(me.text);
  w.state = 'done'; w.result = null;
  w.said = `${n} line${n === 1 ? '' : 's'} of words put in the chart box${under ? ', under what was there' : ''} (heard in ${r.lang === 'es' ? 'Spanish' : 'English'})`;
  w.line = w.said + (chords ? '. Guessing the chords by listening, to put over them…' : '. Put the chord lines over them.') + tqsWordsMaskedSay(w);
  if(chords) tqsWordsChords(me, w, r, under ? was : null);
  if(tqs !== me) return;
  tqsWordsBox(me);
  tqsWordsShow();
  tqsRefresh();
}
function tqsWordsMaskedSay(w){
  const k = w.masked ? w.masked.length : 0;
  return k ? ` ${k} word${k === 1 ? '' : 's'} shown as ${TQS_WORDS_MASK}, as cuss words or slurs (listed below).` : '';
}
/* The box's text drawn again from the page's (the caret goes to the end; no full paint). */
function tqsWordsBox(me){
  const box = document.querySelector('[data-tqs-field="text"]');
  if(box) box.value = me.text;
  const note = document.querySelector('[data-tqs-textnote]'); if(note) note.remove();
  const d = document.querySelector('[data-tqs-done]'); if(d) d.remove();
}
/* The chords guessed by listening (teacher-quicksong-listen.js: tqsGuessGet, tqlChordsOverWords) put over the words
   just filled in, only while the box is exactly as the fill left it (a key typed meanwhile: nothing is replaced, and
   the line says so). was: the box's text above the words ("Under them"), or null. */
async function tqsWordsChords(me, w, r, was){
  const filled = me.text;
  let list = null, why = '';
  try{ list = await tqsGuessGet(me); }catch(e){ if(e === 'stop') return; why = tqsListenWhy(e); }
  if(tqs !== me || me.words !== w) return;
  const end = tqsWordsMaskedSay(w);
  if(why){ w.line = `${w.said}. The chords could not be guessed (${why}): put the chord lines over them.` + end; tqsWordsShow(); return; }
  if(me.text !== filled){ w.line = `${w.said}. The box was changed before the chords were guessed, so none were put over the words: use "Guess the chords by listening", or write them in.` + end; tqsWordsShow(); return; }
  const over = tqlChordsOverWords(r.lines, list);
  if(!list.length || !tqsHasChordLine(over)){ w.line = `${w.said}. No chords were heard to put over them: put the chord lines over them.` + end; tqsWordsShow(); return; }
  me.text = was != null ? was + '\n\n' + over : over;
  me.wordsAt.chords = true;
  w.line = `${w.said}, with the chords guessed by listening over them. The chords are a first guess (major and minor only): check each one against the song.` + end;
  tqsWordsBox(me);
  tqsWordsShow();
  tqsRefresh();
}
