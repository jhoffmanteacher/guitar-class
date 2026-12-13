/* ── The New song page (quick songs stage 2, 2026-12-09; named "New song" 2026-12-11) ─────────────────────────────
   A QUICK SONG (app/quicksongs.js) is a song on the Songs page that is only its chart: the chords over the words, as
   text, with its recording beside it when there is one. Since 2026-12-11 (the auto practice card, stage B) the same page
   has a "Practice card" switch that publishes the full built-song card instead (teacher-quicksong-cardui.js: the switch,
   the engine run, its questions, the card's Publish branch here, Fix by hand). This part is the page Jonathan makes one on, in ONE screen
   and no steps, inside the Song builder view (teacher-sb-core.js draws the list; this part draws the right side when
   the song picked is a quick song). Top to bottom:
     Title and Artist;
     the chart: a big paste box, and "Read a pdf" (the text of a pdf saved from Chordario or a web page, read with the
       Song builder's own reader, sbPdfTextOf in teacher-sb-pdf.js; a pdf that is a picture is said plainly); a pdf or
       an mp3 can also be DROPPED anywhere on the page (tqsDropFiles, 2026-12-10);
     the recording, optional: an mp3, measured and levelled exactly as the builder's Volume step does (sbCents, then
       sbLevel to "the cure", teacher-sb-dsp.js); a record more than 10 cents off A = 440 is refused with the
       builder's own words; "Remove recording";
     the words by listening, when there is a recording (stage 4, teacher-quicksong-lyrics.js): a button that opens
       lyrics.html in a new tab, hands it the recording, and puts the words it hears into the chart box (cuss words and
       slurs masked; with no chord line, the chords guessed by listening over them, 2026-12-10);
     the chords by listening, when there is a recording and the box has no chord line (teacher-quicksong-listen.js,
       2026-12-10): "Guess the chords by listening" writes the chords it hears, so an mp3 alone is enough;
     a LIVE PREVIEW: the student's own renderer (caCardBodyBlockHtml → qsViewHtml) drawn from the EXACT doc Publish
       would write (tqsDocOf), with the recording made in this tab (a blob URL) or the stored one;
     Publish.
   Entry points (2026-12-11): the Song builder's ONE "+ New song" (its list and its start screen; the 7 steps for a new
   song only behind the start screen's "Build by hand (7 steps)"); a quick song in that list (tagged "Chord sheet") and a
   practice card made here (tqcuAutoDraft) open here, never in the seven steps; a song request's "Make the song" button
   (teacher-songrequests.js) opens a new one with the title the students typed (a request has no artist).

   THE DOC (tqsDocOf) is { v, title, artist, audio, song: { kind: 'sheet', text, times? } }. The text is the box's,
   with CRLF and CR made LF, tabs made four spaces (as the sheet counts them), the spaces at each line's end trimmed
   and the empty lines at its end dropped; title and artist trimmed. A song with no recording carries QS_NO_REC (the
   constant itself, app/quicksongs.js). `times` (stage 3, 2026-12-10) is worked out by LISTENING to the recording
   (teacher-quicksong-listen.js: tqsListenTimes): only for the exact recording and chord names it was placed for, so a
   changed chart or recording never carries old times; a published song's times are kept while both are the same.
   The switch "Mark the chords as the song plays" (on by default) off, a poor match, or a chart that says it leaves
   chords out ("x2", "Repeat chorus", a part with no chord line: tqlSkips, review 3) publishes no times, and one line
   says so. Publish waits for a placement in flight, with ways out (review 3): the switch turned off publishes at once
   without times; after TQS_WAITS.publish it publishes without them and says so; a pdf read or an mp3 levelled
   meanwhile stops it with a line saying why.
   Publish is on only when quickSongCheck returns [] on that exact doc (and the list has room, the recording's id is
   not a site song file nor another song's with other bytes, the id is no coded activity, and the doc changed). Each
   reason is shown in plain words beside its field (tqsWhy).

   WRITES, in this order, and nothing else:
     1. the recording, when this tab levelled one that the store does not hold whole yet: songFiles/{id} and its
        pieces through the Song files writer (teacherSfPutFile), id = <song id>-<first 8 hex of its SHA-256>. BEFORE
        the transaction, so the song never names a file that is not stored;
     2. ONE transaction (teacher-sb-publish.js's shape): builtSongsMeta/list and builtSongs/{id} read (and the
        recording's head, which must be whole: a copy deleted meanwhile stops it, and the next Publish uploads the
        tab's levelled copy again); a new song must not be on the list
        or in the store yet, an edit must find the store holding the song exactly as this page opened it (another
        tab's change refuses, and nothing is written); then builtSongs/{id} (savedAt the server's time) and the list
        with songs[id] a new edit number (teacherBsNextVer, past the list's and this page's last one);
     3. AFTER it: a recording the song no longer names (replaced or removed), and one this tab uploaded and did not
        publish, deleted through sbDeleteAudio, which leaves any file a listed song plays.
   Reading a stored recording back for the preview counts a song download (songFilesUsage/{month}, app/songfiles.js).
   NO UNPUBLISH (review 2, R2-11, 2026-12-09): with no draft store it deleted the stored song while only this tab kept
   its text, so closing the tab lost the chart. The reversible way is Hidden on the song's row in the Songs view (the
   same hiddenActivities flag as any song); the page says so under its buttons.
   DELETE…: the typed title, the builder's own Delete… (sbDeleteSong: the list entry and the song in one transaction,
   then its recording); the page's only code path that deletes builtSongs/{id} (the sim proves it).
   The reserved no-recording id is never uploaded and never deleted (tqsDeleteRec refuses it; the sim proves it).
   Never progress/{uid} or config/class; songDrafts/{id} only with the Practice card switch (its Publish writes the
   draft in the same transaction; a card published again as a chord sheet deletes it there; teacher-quicksong-cardui.js
   has the rest). tools/quick-song-console-sim.mjs runs this part on the stub
   Firestore of tools/sb-world.mjs and checks the exact set of documents each action writes.

   NO DRAFT STORE: unsaved work lives in this tab. Leaving it (another song, "+ New song", another console view, a
   reload or closing the tab) with changes not published asks first (tqsLeaveOk; setTeacherView asks it, and a
   beforeunload listener the browser's own question). While Publish or Delete writes, the page cannot be
   left (it says so).
   SAFETY. Everything the teacher typed or a file gave is escaped where it is drawn; buttons carry data-* only
   (data-sb-act, routed by sbClick in teacher-sb-core.js to tqsAct). The console is English only. */
const TQS_PV_ID = 'qspreview';            // the preview's activity id while the page is on screen
const TQS_WRITES = ['publish', 'delete'];
let tqs = null;        // the page: { id, title, artist, text, rec, base, baseDoc, start, listed, pubVer, mine, ... }
let tqsPv = null;      // { key, node, act } the preview on screen
let tqsPvTimer = 0;
let tqsUnloadBound = false;

/* ── The page's state ── */
function tqsBlank(id){
  return { id, title: '', artist: '', text: '', rec: null, base: null, baseDoc: null, start: null, listed: false,
    pubVer: 0, mine: new Set(), done: '', recNote: '', recBad: false, textNote: '', pdfReading: false, moved: false, touched: false,
    /* the chord timing (teacher-quicksong-listen.js): the switch, the placement, its timer and generation, the features
       job, Publish waiting for a placement */
    markOn: TQS_MARK_DEFAULT, lis: null, lisGen: 0, lisTimer: 0, featJob: null, pubWait: false, lisWake: null,
    /* the chords guessed by listening (the button's state), and the line about the last files dropped on the page */
    guess: null, dropNote: '',
    /* the practice card (teacher-quicksong-cardui.js): the switch, his answers, the run, the stored draft reused, the
       stored draft's base (sbDraftCheck), the run's timer and generation, the decoded recording */
    cardOn: false, cardAns: {}, card: null, cardKept: null, cardBase: null, cardTimer: 0, cardGen: 0, cardMem: null, cardA: null };
}
/* A fresh 'sb-' id that no published song or builder draft has. */
function tqsNewId(){
  for(let i = 0; i < 20; i++){
    const id = sbNewId();
    if(!(sbPublished && sbPublished.has(id)) && !(sbDrafts && sbDrafts.has(id))) return id;
  }
  return sbNewId();
}
/* A published song's page, from its doc as read (savedAt already taken off by teacherSbLoad): a quick song, or a practice
   card this page made (`auto`: its draft, teacher-quicksong-cardui.js tqcuAutoDraft), opened with the switch on. */
function tqsFromPub(id, p, auto){
  const doc = JSON.parse(JSON.stringify(p.doc)), s = tqsBlank(id);
  s.title = String(doc.title || ''); s.artist = String(doc.artist || ''); s.text = String(doc.song && doc.song.text || '');
  s.rec = qsIsNoRec(doc.audio) ? null : { audio: Object.assign({}, doc.audio), stored: true, bytes: null, url: null, name: '' };
  s.baseDoc = doc; s.base = sbCanon(doc); s.listed = true; s.pubVer = Number(p.ver) || 0;
  s.markOn = tqsListenMarkOf(doc);
  /* a chord sheet whose card draft this page wrote (Fix by hand left without a save): Publish checks and replaces it, or
     deletes it with the sheet, as for a card. A draft saved in the 7 steps (no `auto`) is not the page's: left alone. */
  { const sd = !auto && typeof sbDrafts !== 'undefined' && sbDrafts ? sbDrafts.get(id) : null; if(sd && sd.auto) s.cardBase = sbBaseOf(sd); }
  if(auto){ s.text = ''; s.markOn = TQS_MARK_DEFAULT; tqcuFromDraft(s, auto); }
  return s;
}
function tqsSeal(s){ const was = tqs; tqs = s; s.start = tqsStateKey(); tqs = was; return s; }
/* What the page would publish, as one string: the doc, and whether it is the practice card (the switch on while the card
   is not worked out yet is a change too). */
/* A practice card's key adds its chart text: the text the draft keeps (auto.text) is the page's, even where the card the
   engine makes of a changed text comes out the same (a chord the recording does not play there). */
function tqsStateKey(){ return sbCanon(tqsDocOf()) + (typeof tqcuActive === 'function' && tqcuActive() ? '|card|' + sbHash(tqsTextOf(tqs.text)) : ''); }
/* Does the page own the song picked (sbDetailHtml asks)? A published quick song picked in the list gets its page here,
   made from the store as last read; a page with nothing changed follows the store when another tab changed the song,
   letting its own stored copies go (tqsDrop: one a failed Publish uploaded, then Remove recording took off the page). */
function tqsOwns(id){
  if(id == null) return false;
  const p = sbPublished ? sbPublished.get(id) : null, quick = !!(p && p.doc && teacherQsDoc(p.doc));
  /* steps opened on it (Fix by hand, Edit): the page lets it go, also when Fix by hand has already dropped the page
     (a song published as a chord sheet is still `quick`) */
  if(typeof sbEditing !== 'undefined' && sbEditing.has(id)){ if(tqs && tqs.id === id) tqsDrop(); return false; }
  /* a chord sheet whose draft was SAVED in the 7 steps (no `auto`: Fix by hand, then a save there) is the steps' work
     now: it opens in the steps, as tqcuFix's note says, never on the page, which would refuse its card Publish and
     Fix by hand (Jonathan, 2026-12-12: "fix the one rare thing with your rec"). A stale draft stays with the page. */
  if(quick && typeof sbEditing !== 'undefined' && sbDrafts){ const sd = sbDrafts.get(id); if(sd && !sd.auto && !sd.stale){ if(tqs && tqs.id === id) tqsDrop(); sbEditing.add(id); return false; } }
  const auto = !quick && typeof tqcuAutoDraft === 'function' ? tqcuAutoDraft(id) : null;
  if(tqs && tqs.id === id){
    if((quick || auto) && tqs.listed && !tqsDirty() && !sbBusy && sbCanon(p.doc) !== tqs.base){ tqsDrop(); tqs = tqsSeal(tqsFromPub(id, p, auto)); }
    return true;
  }
  if(!quick && !auto) return false;
  tqsDrop();
  tqs = tqsSeal(tqsFromPub(id, p, auto));
  return true;
}

/* ── The doc Publish writes ── */
/* The box's text as it is saved, and how many empty lines its start had (a reason's line number is the box's). */
function tqsTextOf(raw){
  const lines = String(raw == null ? '' : raw).replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n').map(l => l.replace(/\s+$/, ''));
  while(lines.length && !lines[lines.length - 1]) lines.pop();
  return lines.join('\n');
}
/* The doc. Its times: tqsListenTimes's, for this exact text and recording (none while a placement is due). With the
   Practice card switch on and its draft ready: the built song that draft makes (sbDocOf, teacher-sb-publish.js). */
function tqsDocOf(){
  if(typeof tqcuActive === 'function' && tqcuActive()){ const d = tqcuReadyDraft(), c = d ? sbDocOf(d) : null; if(c) return c; }
  const text = tqsTextOf(tqs.text), audio = tqs.rec ? Object.assign({}, tqs.rec.audio) : Object.assign({}, QS_NO_REC);
  const song = { kind: QS_KIND, text }, tm = tqsListenTimes(text, audio);
  if(tm.times) song.times = tm.times.slice();
  return { v: BS_FORMAT, title: String(tqs.title || '').trim(), artist: String(tqs.artist || '').trim(), audio, song };
}
function tqsDirty(){
  if(!tqs) return false;
  /* Against the doc sealed when the page was made (a song request's title included), so a page nothing was typed in is
     clean; the fields themselves only for a page that was never sealed. */
  if(tqs.start != null) return tqsStateKey() !== tqs.start;
  return !tqs.listed && !!(String(tqs.title).trim() || String(tqs.artist).trim() || String(tqs.text).trim() || tqs.rec);
}
/* Started at all (a field typed in, a chart, a file picked): the reasons show from then on, not on an empty page, nor on
   one whose only title came from a song request. */
function tqsStarted(){ return !!(tqs && (tqs.touched || tqs.listed || String(tqs.text).trim() || tqs.rec)); }

/* ── Every reason Publish is off, by field, in plain words ── */
function tqsPlain(m, doc){
  const n = x => Number(x).toLocaleString('en-US');
  if(/^the title is not/.test(m)) return ['title', !doc.title ? 'Type the song\'s title.' : doc.title.length > 120 ? `The title is ${n(doc.title.length)} characters; 120 at most.`
    : 'The title has a hidden character (a control or text-direction mark, which often comes with text copied from a web page): type the title again.'];
  if(/^the title contains/.test(m)) return ['title', 'The title cannot contain " — " (a long dash between spaces): the Songs page cuts names there.'];
  if(/^the artist is not/.test(m)) return ['artist', doc.artist.length > 120 ? `The artist is ${n(doc.artist.length)} characters; 120 at most.`
    : 'The artist has a hidden character (a control or text-direction mark, which often comes with text copied from a web page): type it again.'];
  if(/^the artist contains/.test(m)) return ['artist', 'The artist cannot contain " — " (a long dash between spaces).'];
  if(/^song\.text is not 1/.test(m)) return ['text', !doc.song.text ? 'Paste the chart: the chords over the words.' : `The chart is ${n(doc.song.text.length)} characters; ${n(QS_MAX_TEXT)} at most.`];
  const k = /^song\.text has a control character \((U\+[0-9A-F]+)\) on line (\d+)/.exec(m);
  if(k) return ['text', `Line ${k[2]} of the chart has a hidden character (${k[1]}) the sheet cannot show; it often comes with text copied from a web page. Type that line again.`];
  if(/^song\.text has no chord line/.test(m)) return ['text', 'No chord line yet: a chord line is a line with only chord names, like G  D  Em  C'];
  if(/^audio/.test(m)) return ['rec', 'The recording: ' + m + '. Pick the mp3 again.'];
  return ['general', m.charAt(0).toUpperCase() + m.slice(1) + '.'];
}
function tqsWhy(doc){
  const out = { title: [], artist: [], text: [], rec: [], general: [] };
  const put = (f, w) => { if(!out[f].includes(w)) out[f].push(w); };
  /* a practice card is checked as the built song it is (the function every student page runs) */
  const card = !!(doc.song && doc.song.kind !== QS_KIND);
  (card ? builtSongCheck(tqs.id, doc) : quickSongCheck(tqs.id, doc)).forEach(m => { const [f, w] = tqsPlain(m, doc); put(f, w); });
  const a = doc.audio, rec = !qsIsNoRec(a);
  if(rec && typeof SONG_FILES !== 'undefined' && Object.prototype.hasOwnProperty.call(SONG_FILES, a.id)) put('rec', `The recording's id ${a.id} is on the site's list of song files: pick the mp3 again.`);
  if(rec && sbPublished) for(const [oid, o] of sbPublished) if(oid !== tqs.id && o.doc && !teacherQsNoRec(o.doc) && o.doc.audio && o.doc.audio.id === a.id && o.doc.audio.sha256 !== a.sha256){ put('rec', `The recording's id ${a.id} is already ${oid}'s, with other bytes: pick the mp3 again.`); break; }
  if(Array.isArray(window.CLASS_ACTIVITIES) && window.CLASS_ACTIVITIES.some(x => x && x.id === tqs.id && !(typeof bsApplied !== 'undefined' && bsApplied.has(tqs.id)))) put('general', `The id ${tqs.id} is already a song in the site's code: start another song.`);
  if(!tqs.listed && sbPublished && !sbPublished.has(tqs.id) && sbPublished.size >= BS_MAX_SONGS) put('general', `The Songs page list already holds ${BS_MAX_SONGS} built songs, the most it can.`);
  return out;
}
function tqsWhyList(w){ return [].concat(w.title, w.artist, w.text, w.rec, w.general); }
/* Why the Publish button is off: '' when it is on. */
function tqsPubOff(doc, w){
  if(sbBusy) return 'Wait: ' + (sbBusy === 'level' ? 'the recording is being levelled.' : 'the page is saving.');
  if(tqs.pdfReading) return 'Wait: the pdf is being read.';
  if(tqs.pubWait) return 'Wait: the chords are being placed in time; then it publishes. Turn off "Mark the chords as the song plays" to publish now without them.';
  const all = tqsWhyList(w);
  if(!tqsStarted()) return 'Paste the chart to start.';
  const cw = typeof tqcuPubOff === 'function' ? tqcuPubOff() : '';
  if(cw) return cw;
  if(all.length) return all.length === 1 ? 'Fix the line marked above first.' : `Fix the ${all.length} lines marked above first.`;
  if(tqs.listed && !tqsDirty()) return 'Nothing has changed since the published song.';
  return '';
}

/* ── The page ── */
function tqsMetaText(){
  const p = sbPublished && sbPublished.get(tqs.id);
  const kind = tqs.listed && tqs.baseDoc && tqs.baseDoc.song && tqs.baseDoc.song.kind !== QS_KIND ? 'a practice card' : 'a chord sheet';
  if(tqs.listed) return `Song builder · New song · Published as ${kind} (${p ? teacherBsVerText(p.ver) : teacherBsVerText(tqs.pubVer)}) · on the Songs page`;
  return 'Song builder · New song · not published';
}
function tqsWhyHtml(list){ return list.map(x => escHtml(x)).join('<br>'); }
function tqsPageHtml(){
  const off = sbBusy || tqs.pdfReading ? ' disabled' : '', doc = tqsDocOf(), w = tqsWhy(doc), started = tqsStarted();
  const why = f => `<div class="tqs-why" data-tqs-why="${f}" role="status"${started && w[f].length ? '' : ' hidden'}>${started ? tqsWhyHtml(w[f]) : ''}</div>`;
  const acts = tqs.listed ? `<button type="button" class="tg-seg-btn ta-act-btn t-act-danger" data-sb-act="tqs-delete"${off}>Delete…</button>` : '';
  /* The reversible way off the Songs page, in the console's own words (teacher-songs.js: Visible / Hidden on its row). */
  const hide = tqs.listed ? `<div class="sb-hint tqs-hidehint" data-tqs-hidehint>To take it off students' Songs page for now, press Hidden on its row in the Songs view. Delete… removes it for good.</div>` : '';
  const rec = tqs.rec, a = rec && rec.audio;
  const recBox = rec ? `<div class="sb-file"><div class="sb-file-ic">${SB_FILE_ICON}</div><div class="sb-file-body"><div class="sb-file-name">${escHtml(rec.name || (rec.stored ? 'The song\'s recording' : 'song.mp3'))}</div>`
      + `<div class="sb-file-meta">${escHtml(sbLen(a.durationSec))} · ${escHtml(sbMb(a.bytes))}${a.gainDb != null ? ` · levelled ${escHtml((a.gainDb >= 0 ? '+' : '−') + Math.abs(Number(a.gainDb)).toFixed(1))} dB` : ''} · ${escHtml(sbCentsLine(a.centsOff))}`
      + `${rec.stored ? ' · stored behind the school sign-in' : ' · uploaded when you publish'}</div></div>`
      + `<button type="button" class="sb-btn small" data-sb-act="tqs-rec-remove"${off}>Remove recording</button></div>`
    : '<div class="sb-hint">No recording: students get the sheet alone. Add one any time.</div>';
  const pubOff = tqsPubOff(doc, w);
  const done = tqs.done ? `<div class="sb-flag sb-flag-ok" data-tqs-done><span class="fi">✓</span><div class="sb-flag-body"><b>${escHtml(tqs.done)}</b>`
      + `<div class="sb-row"><button type="button" class="sb-btn primary small" data-sb-act="tqs-another"${off}>+ Another song</button></div></div></div>` : '';
  const moved = tqs.moved ? `<div class="sb-flag red"><span class="fi">!</span><div class="sb-flag-body"><b>This song was changed, unpublished or deleted in another tab.</b> This page still shows your version; copy anything you need from it, then load what is saved now. <button type="button" class="sb-linkbtn" data-sb-act="tqs-reload"${off}>Load what is saved now</button></div></div>` : '';
  return `<div class="ta-dhead"><div class="ta-meta">${escHtml(tqsMetaText())}</div><div class="ta-title-row"><h2 class="ta-title"><span data-tqs-head>${escHtml(doc.title || 'New song')}</span> <span class="ta-title-id" data-tqs-headartist>${escHtml(doc.artist)}</span></h2>`
    + `<div class="ta-actions">${acts}</div></div>${hide}</div>`
    + sbStatusHtml() + done + moved
    + `<div class="tqs" data-tqs>`
    + `<p class="sb-note tqs-lead">The chart as text: the chords over the words, the way a song sheet looks, with its recording when you have one. One page, then Publish. For a class song, turn on Practice card once the recording is in.</p>`
    + `<div class="tqs-note" role="status" data-tqs-dropnote${tqs.dropNote ? '' : ' hidden'}>${escHtml(tqs.dropNote)}</div>`
    + `<div class="sb-fields tqs-names">`
    + `<div class="sb-field"><label for="tqs-title">Song title</label><input id="tqs-title" class="sb-input" data-tqs-field="title" maxlength="120" autocomplete="off" value="${escAttr(tqs.title)}"${off}>${why('title')}</div>`
    + `<div class="sb-field"><label for="tqs-artist">Artist <span class="tqs-opt">(optional)</span></label><input id="tqs-artist" class="sb-input" data-tqs-field="artist" maxlength="120" autocomplete="off" value="${escAttr(tqs.artist)}"${off}>${why('artist')}</div>`
    + `</div><div class="sb-hint">Students will see: <b data-tqs-see>${escHtml(tqsSeeText(doc))}</b> on Songs → More Play Along songs.</div>`
    + `<div class="sb-field tqs-chart"><label for="tqs-text">The chart</label>`
    + `<div class="sb-hint tqs-hint-top">Paste the chords over the words. A line with only chord names is a chord line; a line like [Chorus] is a heading.</div>`
    + `<textarea id="tqs-text" class="sb-pastebox tqs-paste" data-tqs-field="text" spellcheck="false" autocomplete="off" placeholder="${escAttr('[Verse 1]\nG             D\nWords under the chords, the way the sheet looks\nEm            C\nThe next line of words')}"${off}>${escHtml(tqs.text)}</textarea>`
    + `<div class="sb-row tqs-pdfrow"><label class="sb-btn small tqs-pdfbtn">Read a pdf…<input type="file" accept=".pdf,application/pdf" data-tqs-pdf${off}></label><span class="sb-hint">A pdf saved from Chordario or a web page: its text goes into the box. Or drop it on this page.</span></div>`
    + (tqs.textNote ? `<div class="tqs-note" role="status" data-tqs-textnote>${escHtml(tqs.textNote)}</div>` : '')
    + why('text') + `</div>`
    + `<div class="sb-field tqs-rec"><div class="sb-h">The recording <span class="tqs-opt">(optional)</span></div>${recBox}`
    + `<label class="sb-drop"><input type="file" accept=".mp3,audio/mpeg" data-tqs-mp3${off}><span><b>${rec ? 'Pick another mp3' : 'Pick the mp3'}</b> (up to 6 minutes), or drop it on this page</span></label>`
    + `<div class="sb-hint">Levelled to the site's volume ("the cure") and kept behind the school sign-in, never on the public site. A record more than 10 cents off A = 440 goes to Claude instead.</div>`
    + (tqs.recNote ? (tqs.recBad ? `<div class="sb-flag red tqs-recflag"><span class="fi">!</span><div class="sb-flag-body">${escHtml(tqs.recNote)}</div></div>` : `<div class="tqs-note" role="status">${escHtml(tqs.recNote)}</div>`) : '')
    + why('rec') + `</div>`
    + tqsWordsHtml()
    + tqsGuessHtml()
    + (typeof tqcuHtml === 'function' ? tqcuHtml() : '')
    + tqsMarkHtml(doc)
    + `<div class="sb-h tqs-pvh">Preview: what students see</div><div class="tqs-pv" data-tqs-pvslot>${tqsPvEmptyHtml(doc)}</div>`
    + why('general')
    + `<div class="tqs-pubrow"><button type="button" class="sb-btn primary big" data-sb-act="tqs-publish" data-tqs-pub${pubOff ? ' disabled' : ''}>${tqs.listed ? 'Publish the changes' : 'Publish'}</button>`
    + `<div class="tqs-pubwhy" data-tqs-pubwhy role="status">${escHtml(pubOff || (tqs.listed ? 'Students get the change at their next sign-in or tab return.' : 'It goes on the Songs page under More Play Along songs.'))}</div></div>`
    + `</div>`;
}
function tqsSeeText(doc){ const s = sbStudentsSee(doc.title, doc.artist); return doc.song && doc.song.kind !== QS_KIND ? s : s.replace(/ — Play Along$/, ' — Chords and lyrics'); }
function tqsPvEmptyHtml(doc){
  if(typeof tqcuActive === 'function' && tqcuActive() && !tqcuReadyDraft()) return '<p class="sb-hint tqs-pv-empty">The practice card shows here as students will get it, once it is worked out.</p>';
  return doc.song.text || (doc.song && doc.song.kind !== QS_KIND) ? '' : '<p class="sb-hint tqs-pv-empty">The sheet shows here as students see it, once the box has a chart.</p>';
}
/* After an edit: the reasons, the button, the title and the preview, in place (a full paint would lose the caret). */
function tqsRefresh(){
  if(!tqs) return;
  /* A chart or recording changed: its chords placed again once typing stops (whether or not the page is drawn). */
  tqsListenSoon();
  const page = document.querySelector('[data-tqs]');
  if(!page) return;
  const doc = tqsDocOf(), w = tqsWhy(doc), started = tqsStarted(), pubOff = tqsPubOff(doc, w);
  ['title', 'artist', 'text', 'rec', 'general'].forEach(f => {
    const el = page.querySelector(`[data-tqs-why="${f}"]`);
    if(!el) return;
    const show = started && w[f].length;
    el.hidden = !show; el.innerHTML = show ? tqsWhyHtml(w[f]) : '';
  });
  const btn = page.querySelector('[data-tqs-pub]'); if(btn) btn.disabled = !!pubOff;
  const pw = page.querySelector('[data-tqs-pubwhy]'); if(pw) pw.textContent = pubOff || (tqs.listed ? 'Students get the change at their next sign-in or tab return.' : 'It goes on the Songs page under More Play Along songs.');
  const see = page.querySelector('[data-tqs-see]'); if(see) see.textContent = tqsSeeText(doc);
  const h = document.querySelector('[data-tqs-head]'); if(h) h.textContent = doc.title || 'New song';
  const ha = document.querySelector('[data-tqs-headartist]'); if(ha) ha.textContent = doc.artist;
  tqsMarkRefresh();
  tqsGuessShow();
  if(typeof tqcuRefresh === 'function'){ tqcuRefresh(); tqcuSoon(); }
  tqsPvSoon();
}

/* ── The preview: the student's renderer on the exact doc ── */
function tqsPvBuild(){
  const doc = tqsDocOf();
  if(doc.song.kind !== QS_KIND) return tqsPvCardBuild(doc);
  if(typeof tqcuActive === 'function' && tqcuActive()) return null;   // the card is not worked out yet (tqsPvEmptyHtml says so)
  if(!doc.song.text) return null;
  const ex = quickSongExpand(tqs.id, doc), act = JSON.parse(JSON.stringify(ex.activity));
  act.id = TQS_PV_ID;
  /* The recording made in this tab plays from its bytes here (nothing is stored until Publish); a stored one is the
     song's own private file (one song download, the first time it plays). */
  if(act.quick.audio && tqs.rec && tqs.rec.bytes){
    if(!tqs.rec.url) tqs.rec.url = URL.createObjectURL(new Blob([tqs.rec.bytes], { type: 'audio/mpeg' }));
    act.quick.audio = tqs.rec.url;
  }
  return { act, key: sbHash(sbCanon(act)) + '|' + (typeof getLang === 'function' ? getLang() : '') };
}
/* The practice card (the switch on, its draft ready): the built song's expansion of the exact doc, its track under the
   preview's id, as the Song builder's Preview step makes it (sbPreviewMounted); the recording this tab holds plays from
   its bytes, a stored one from the song's own file. */
function tqsPvCardBuild(doc){
  const ex = builtSongExpand(tqs.id, doc), act = JSON.parse(JSON.stringify(ex.activity));
  act.id = TQS_PV_ID; act.card.track = TQS_PV_ID;
  const bytes = tqs.rec && (tqs.rec.bytes || tqs.rec.readBytes);
  if(bytes && !tqs.rec.url) tqs.rec.url = URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }));
  const track = Object.assign({}, ex.track, bytes ? { src: tqs.rec.url } : {});
  return { act, track, card: true, key: 'card|' + sbHash(sbCanon(act)) + '|' + sbHash(sbCanon(track)) + '|' + (typeof getLang === 'function' ? getLang() : '') };
}
function tqsPvHtml(act){
  if(act.card && act.view !== 'quick'){
    const body = typeof caCardBodyHtml === 'function' ? caCardBodyHtml(act, { preview: true }) : '';
    return `<div class="sb-pv-title">${escHtml(act.title)}</div><p class="sb-hint tqs-pv-cardhint">The practice card, as students will get it on the Songs page: ▶ plays the recording on the card's bars at its speeds.</p>${body}`;
  }
  const body = typeof caCardBodyBlockHtml === 'function' ? caCardBodyBlockHtml(act, false, false, false) : qsViewHtml(act);
  /* A stored recording plays only while this tab's merge lists the song (songFileEntry); after another tab took the
     song off and this tab synced, it would only say "not ready" (review 2, R2-8). */
  const fid = act.quick && typeof songFileId === 'function' ? songFileId(act.quick.audio) : null;
  const gone = fid && typeof songFileEntry === 'function' && !songFileEntry(fid)
    ? '<p class="sb-hint tqs-pv-norec" data-tqs-pvnorec>The stored recording cannot play here now: this tab\'s list of Songs page songs does not have this song (another tab took it off, or the list is still loading). Pick the mp3 again to hear it here.</p>' : '';
  return `<div class="sb-pv-title">${escHtml(act.title)}</div>${gone}${body}`;
}
function tqsPvMount(){
  clearTimeout(tqsPvTimer); tqsPvTimer = 0;
  const slot = tqs ? document.querySelector('[data-tqs-pvslot]') : null;
  if(!slot){ tqsPvStop(true); return; }
  const pv = tqsPvBuild();
  if(!pv){ tqsPvStop(true); slot.innerHTML = tqsPvEmptyHtml(tqsDocOf()); return; }
  if(tqsPv && tqsPv.key === pv.key && tqsPv.node){
    if(tqsPv.node.parentNode !== slot){ slot.innerHTML = ''; slot.appendChild(tqsPv.node); }   // a repaint: the same preview, still playing
    return;
  }
  tqsPvStop(true);
  if(!Array.isArray(window.CLASS_ACTIVITIES)) return;
  if(pv.card && typeof SNIPPET_TRACKS === 'undefined') return;
  window.CLASS_ACTIVITIES.push(pv.act);
  if(pv.card){ SNIPPET_TRACKS[TQS_PV_ID] = pv.track; if(typeof caChordModes !== 'undefined') delete caChordModes[TQS_PV_ID]; }
  const host = document.createElement('div');
  host.className = 'tqs-pv-host';
  host.innerHTML = tqsPvHtml(pv.act);
  if(pv.card) host.addEventListener('click', tqsPvCapture, true);
  slot.innerHTML = '';
  slot.appendChild(host);
  tqsPv = { key: pv.key, node: host, act: pv.act, card: !!pv.card };
}
function tqsPvSoon(){ clearTimeout(tqsPvTimer); tqsPvTimer = setTimeout(tqsPvMount, 300); }
/* Stops the preview's song (only when it is the preview that plays); drop = it leaves the page's list too. */
function tqsPvStop(drop){
  const pv = tqsPv;
  if(pv && pv.node){
    if(typeof qsState !== 'undefined' && qsState && qsState.root && pv.node.contains(qsState.root) && typeof qsStop === 'function') qsStop();
    if(typeof pcState !== 'undefined' && pcState && pcState.root && pv.node.contains(pcState.root) && typeof pcStop === 'function') pcStop();
    if(typeof songFileCancelWaitIn === 'function') songFileCancelWaitIn(pv.node);
  }
  if(!drop) return;
  clearTimeout(tqsPvTimer); tqsPvTimer = 0;
  tqsPv = null;
  const list = window.CLASS_ACTIVITIES;
  if(Array.isArray(list)) for(let i = list.length - 1; i >= 0; i--) if(list[i] && list[i].id === TQS_PV_ID) list.splice(i, 1);
  if(typeof SNIPPET_TRACKS !== 'undefined') delete SNIPPET_TRACKS[TQS_PV_ID];
  if(typeof caChordModes !== 'undefined') delete caChordModes[TQS_PV_ID];
}
/* The practice card's Full / Power switch, redrawn in this card only (sbPvCapture's way: caSetChordMode would save the
   choice and redraw a console view that is not this one). */
function tqsPvCapture(e){
  const pv = tqsPv, b = e.target && e.target.closest ? e.target.closest('.ca-chord-switch button') : null;
  if(!pv || !b || !pv.node.contains(b)) return;
  e.stopPropagation(); e.preventDefault();
  const want = [...b.parentNode.querySelectorAll('button')].indexOf(b) === 1 ? 'power' : 'full';
  if(caChordMode(pv.act) === want) return;
  tqsPvStop(false);
  caChordModes[TQS_PV_ID] = want;
  pv.node.innerHTML = tqsPvHtml(pv.act);
}

/* ── Mounting (renderTeacherSongBuilder) ── */
function tqsKeepFocus(){
  const el = typeof document !== 'undefined' ? document.activeElement : null;
  if(!el || typeof el.matches !== 'function' || !el.matches('[data-tqs-field]')) return null;
  return { f: el.dataset.tqsField, s: el.selectionStart, e: el.selectionEnd, top: el.scrollTop };
}
function tqsMounted(root, keep){
  const page = root && root.querySelector ? root.querySelector('[data-tqs]') : null;
  if(!page || !tqs){ tqsPvStop(true); return; }
  tqsBindUnload();
  tqsDropBind();
  tqsPvMount();
  tqsListenSoon();
  if(typeof tqcuMounted === 'function') tqcuMounted();
  if(keep){
    const el = root.querySelector(`[data-tqs-field="${keep.f}"]`);
    if(el && !el.disabled){ el.focus(); try{ el.setSelectionRange(keep.s, keep.e); }catch(e){} el.scrollTop = keep.top || 0; }
  }
}
function tqsBindUnload(){
  if(tqsUnloadBound) return;
  tqsUnloadBound = true;
  window.addEventListener('beforeunload', e => {
    if(!(tqs && (tqsDirty() || TQS_WRITES.includes(sbBusy)))) return;
    e.preventDefault(); e.returnValue = '';
  });
}

/* ── Leaving ── */
/* Asks before the page's work is thrown away; true = go on (the page is let go). `next`: the song about to open. */
function tqsLeaveOk(next){
  if(!tqs || (next != null && next === tqs.id)) return true;
  if(TQS_WRITES.includes(sbBusy)){ alert('Wait a moment: the song is being saved.'); return false; }
  if(tqsDirty()){
    const name = String(tqs.title || '').trim();
    const msg = tqs.listed ? `Leave "${name}"? Your changes are not published, and they will be lost. Students keep the published song.`
      : `Leave this song? It is not published, and it will be lost.`;
    if(!confirm(msg)) return false;
  }
  tqsDrop();
  return true;
}
/* The page let go: its preview, its in-tab recording, and every recording this tab stored that nothing names any more. */
function tqsDrop(){
  const s = tqs;
  tqsPvStop(true);
  if(!s) return;
  tqsListenStop(s);
  tqsWordsStop(s);
  if(typeof tqcuStop === 'function') tqcuStop(s);
  tqs = null;
  if(s.rec && s.rec.url){ try{ URL.revokeObjectURL(s.rec.url); }catch(e){} }
  const ids = [...s.mine];
  if(ids.length) (async () => { for(const id of ids) await tqsDeleteRec(id); })();
}
/* teacherSbLeave (the view left): the preview stops and leaves the list, and the listening work stops (tqsListenStop). */
function tqsLeave(){ tqsPvStop(true); tqsListenStop(tqs); tqsWordsStop(tqs); if(typeof tqcuStop === 'function') tqcuStop(tqs); }
/* A recording nothing names any more: deleted (sbDeleteAudio leaves one a listed song plays). Never the reserved id. */
async function tqsDeleteRec(id){
  if(typeof id !== 'string' || !id || id === QS_NO_REC.id) return;
  await sbDeleteAudio(id, null);
}

/* ── Buttons, fields, files (sbClick / sbInput / sbChange route here) ── */
function tqsAct(act, b){
  if(act === 'quick-new' || act === 'tqs-another'){ tqsStart(''); return true; }
  if(!tqs) return false;
  if(act === 'tqs-publish'){ tqsPublish(); return true; }
  if(act === 'tqs-delete'){ tqsDelete(); return true; }
  if(act === 'tqs-rec-remove'){ tqsRecRemove(); return true; }
  if(act === 'tqs-reload'){ tqsReload(); return true; }
  if(act.startsWith('tqs-words-')) return tqsWordsAct(act);
  if(act.startsWith('tqs-guess-')) return tqsGuessAct(act);
  if(act.startsWith('tqc-') && typeof tqcuAct === 'function') return tqcuAct(act, b);
  return false;
}
/* A new quick song (empty, or with a title: a song request's). */
function tqsStart(title){
  if(sbBusy){ sbNote = 'Wait until the Song builder finishes what it is doing.'; teacherSbPaint(); return false; }
  if(!tqsLeaveOk()) return false;
  sbSaveFlush(); sbStopSounds();
  if(typeof sbEditing !== 'undefined') sbEditing.clear();
  const s = tqsBlank(tqsNewId());
  s.title = String(title || '').trim().slice(0, 120);
  tqs = tqsSeal(s);
  sbSel = s.id; sbNote = ''; sbNew = null; sbStepOn = 1;
  sbMemFor(s.id);
  teacherSbPaint();
  return true;
}
/* From a song request (teacher-songrequests.js): the Song builder, a new quick song with the title the students typed. */
function tqsStartFromRequest(title){
  if(typeof setTeacherView !== 'function') return;
  if(teacherView !== 'songbuilder') setTeacherView('songbuilder');
  if(teacherView !== 'songbuilder') return;
  tqsStart(title);
}
function tqsInput(e){
  const t = e.target;
  if(!tqs || !t || typeof t.matches !== 'function' || !t.matches('[data-tqs-field]')) return false;
  const f = t.dataset.tqsField;
  if(f !== 'title' && f !== 'artist' && f !== 'text') return true;
  tqs[f] = t.value; tqs.touched = true;
  /* A line about the box's last pdf is about text that is being changed now. */
  if(f === 'text' && tqs.textNote){ tqs.textNote = ''; const n = document.querySelector('[data-tqs-textnote]'); if(n) n.remove(); }
  if(tqs.dropNote) tqsDropSay(tqs, '');
  if(tqs.done){ tqs.done = ''; const d = document.querySelector('[data-tqs-done]'); if(d) d.remove(); }
  tqsRefresh();
  return true;
}
function tqsChange(e){
  const t = e.target;
  if(!tqs || !t || typeof t.matches !== 'function') return false;
  if(t.matches('[data-tqs-mp3]')){ const f = t.files && t.files[0]; if(f) tqsPickMp3(f); return true; }
  if(t.matches('[data-tqs-pdf]')){ const f = t.files && t.files[0]; if(f) tqsReadPdf(f); return true; }
  if(t.matches('[data-tqs-markbox]')){ tqsMarkSet(!!t.checked); return true; }
  if(t.matches('[data-tqc-box]')){ if(typeof tqcuSet === 'function') tqcuSet(!!t.checked); return true; }
  if(t.matches('[data-tqs-wordslang]')){ tqsWordsLang(t.value); return true; }
  return t.matches('[data-tqs-field]');
}
function tqsRecRemove(){
  if(!tqs || sbBusy || !tqs.rec) return;
  tqsPvStop(true);
  if(tqs.rec.url){ try{ URL.revokeObjectURL(tqs.rec.url); }catch(e){} }
  if(typeof tqcuStop === 'function') tqcuStop(tqs);
  tqs.rec = null; tqs.done = '';
  tqs.recBad = false; tqs.cardAns = {}; tqs.cardMem = null; tqs.cardA = null;
  tqsWordsStop(tqs);
  tqs.guess = null;
  tqs.recNote = tqs.listed ? 'The recording is taken off this page. Publish takes it off the song, and then deletes it.' : 'The recording is taken off this page.';
  tqsListenWake(tqs);
  teacherSbPaint();
}
function tqsReload(){
  if(!tqs || sbBusy) return;
  if(tqsDirty() && !confirm('Load what is saved now? Your version on this page is thrown away.')) return;
  const id = tqs.id;
  tqsDrop();
  sbNote = ''; sbReadAt = 0;
  if(!(sbPublished && sbPublished.has(id))) sbSel = null;
  teacherSbLoad();
}

/* ── Read a pdf: its text into the box ── */
/* A Moises pdf's layout made into the sheet's own (2026-12-10, Jonathan's Las Noches test): a line that is only a
   part's name (VERSE, CHORUS, OUTRO, CORO …) becomes a "[Verse]" header; Moises's footer ("Chords generated with
   Moises.ai") and its title and "Key: …" lines at the top are dropped. Other pdfs: only the part names change.
   Returns { text, n, parts, footer, top } (n = lines changed or dropped; parts = part names made headers; footer,
   top = Moises's footer, its title and key lines, dropped), so the line says only what was done. */
const TQS_PART_RE = /^(intro|verse|pre-?chorus|chorus|bridge|solo|instrumental|interlude|outro|ending|coda|refrain|hook|verso|coro|estribillo|puente|final)(\s+\d{1,2})?:?$/i;
function tqsPdfTidy(text){
  let L = String(text).split('\n'), n = 0, parts = 0, footer = false, top = false;
  const moises = L.some(l => /^\s*chords generated with moises(?:\.ai)?\s*$/i.test(l));
  if(moises){
    const before = L.length;
    L = L.filter(l => !/^\s*chords generated with moises(?:\.ai)?\s*$/i.test(l));
    footer = true;
    const k = L.findIndex(l => /^\s*key:\s*\S/i.test(l));
    if(k >= 0 && k <= 2 && L.slice(0, k).every(l => !qsIsChords(l))){ L = L.slice(k + 1); top = true; }
    n += before - L.length;
  }
  L = L.map(l => { const m = TQS_PART_RE.exec(l.trim()); if(!m) return l; n++; parts++; const w = m[1].toLowerCase(); return '[' + w.charAt(0).toUpperCase() + w.slice(1) + (m[2] ? ' ' + m[2].trim() : '') + ']'; });
  return { text: L.join('\n').replace(/^\n+/, '').replace(/\n{3,}/g, '\n\n').replace(/\s+$/, ''), n, parts, footer, top };
}
async function tqsReadPdf(file){
  if(!tqs || sbBusy || tqs.pdfReading) return;
  const me = tqs, gen = sbViewGen, stale = () => sbStopped(gen) || tqs !== me;
  const name = String(file.name || 'file.pdf').slice(0, 120);
  if(!(file.size > 0) || file.size > SB_PDF_MAX_BYTES){ me.textNote = `${name} was not read: it is ${file.size > 0 ? sbMb(file.size) : 'empty'} (a pdf up to ${sbMb(SB_PDF_MAX_BYTES)}).`; teacherSbPaint(); return; }
  me.pdfReading = true; me.textNote = `Reading ${name}…`; tqsListenWake(me); teacherSbPaint();
  let doc = null;
  try{
    const bytes = new Uint8Array(await file.arrayBuffer());
    if(!sbPdfIsPdf(bytes)) throw { why: 'it is not a pdf' };
    const lib = await pcSheetLoadPdfjs();
    doc = await lib.getDocument({ data: bytes.slice() }).promise;
    const pages = doc.numPages, n = Math.min(pages, SB_PDF_MAX_PAGES);
    let text = '', textPages = 0;
    for(let k = 1; k <= n; k++){
      const t = sbPdfTextOf(await sbPdfPageItems(await doc.getPage(k)));
      if(stale()) return;
      if(t.replace(/\s/g, '').length >= SB_PDF_MIN_CHARS){ textPages++; text += (text ? '\n\n' : '') + t; }
    }
    if(stale()) return;
    if(!text){ me.textNote = `${name} has no text to read: it is a picture (a scan or a photo). Type the chart into the box, or send the pdf to Claude to turn it into text.`; return; }
    if(String(me.text).trim() && !confirm(`Put the text of ${name} in the box, in place of the chart there now?`)){ me.textNote = ''; return; }
    const tidy = tqsPdfTidy(text);
    me.text = tidy.text; me.done = '';
    const lines = tidy.text.split('\n').length;
    me.textNote = `${lines} line${lines === 1 ? '' : 's'} read from ${name}`
      + (tidy.n ? ` (${[tidy.parts ? 'part names put in [ ]' : '', tidy.top ? 'Moises\'s title, key and footer lines left out' : tidy.footer ? 'Moises\'s footer line left out' : ''].filter(Boolean).join(', ')})` : '')
      + (textPages < n ? `; ${n - textPages} of its pages ${n - textPages === 1 ? 'is a picture' : 'are pictures'} with no text` : '')
      + (pages > n ? `; only its first ${n} pages were read` : '')
      + '. Check that each chord sits over its word in the preview.';
  }catch(e){
    if(stale()) return;
    const why = e && e.why ? e.why : e && e.name === 'PasswordException' ? 'it is locked with a password' : 'it could not be opened (' + String((e && e.message) || e).slice(0, 80) + ')';
    me.textNote = `${name} was not read: ${why}.`;
  }finally{
    if(doc){ try{ doc.destroy(); }catch(err){} }
    me.pdfReading = false;
    if(tqs === me && !sbStopped(gen)) teacherSbPaint();
  }
}

/* ── The recording: measured and levelled as the Volume step does (sbRunLevel), kept in this tab until Publish ── */
async function tqsPickMp3(file){
  if(!tqs || sbBusy) return;
  const me = tqs, gen = sbViewGen, stopped = () => sbStopped(gen) || tqs !== me;
  me.recBad = true;
  if(!/\.mp3$/i.test(file.name || '') && file.type !== 'audio/mpeg'){ me.recNote = 'That is not an mp3. Pick an .mp3 file.'; teacherSbPaint(); return; }
  if(!(file.size > 0) || file.size > SB_MAX_SRC_BYTES){ me.recNote = `That file is ${file.size > 0 ? sbMb(file.size) : 'empty'}; a 6-minute mp3 is far smaller. Nothing was read.`; teacherSbPaint(); return; }
  tqsPvStop(false);
  tqsWordsStop(me);
  if(typeof tqcuStop === 'function') tqcuStop(me);
  me.guess = null;
  sbBusy = 'level'; sbOpGen++; me.recNote = ''; me.recBad = false; sbNote = ''; sbProgress = 'Reading the mp3…';
  tqsListenWake(me);
  teacherSbPaint();
  const say = line => { sbProgress = line; const el = document.querySelector('[data-sb-status]'); if(el && !stopped()){ el.hidden = false; el.textContent = line; } };
  try{
    const bytes = new Uint8Array(await file.arrayBuffer());
    const info = sbMp3Info(bytes);
    if(!info) throw { why: 'This file is not an mp3 the builder can read (no MPEG layer III frame at its start).' };
    if(!SB_RATES.includes(info.sampleRate)) throw { why: `This mp3 is ${info.sampleRate / 1000} kHz; the builder takes 32, 44.1 or 48 kHz. Send it to Claude.` };
    const fs = info.sampleRate, srcSha = sfHex(await crypto.subtle.digest('SHA-256', bytes));
    say('Decoding…');
    const chans = await sbDecode(bytes, fs);
    const srcSec = Math.round(chans[0].length / fs * 1000) / 1000;
    if(srcSec > SB_MAX_SEC) throw { why: `This song is ${sbLen(srcSec)} long; the builder takes songs up to 6:00. Send it to Claude.` };
    if(srcSec < 10) throw { why: 'This mp3 is under 10 seconds long.' };
    if(stopped()) throw 'stop';
    say('Measuring the record…');
    await new Promise(r => setTimeout(r, 30));
    const pitch = sbCents(sbMono(chans), fs);
    if(pitch.cents != null && Math.abs(pitch.cents) > SB_MAX_CENTS) throw { pitch: pitch.cents };
    const lv = await sbLevel(chans, fs, {
      encode: (ch, f) => sbEncode(ch, f, p => say(`Encoding at 192k… ${Math.floor(p * 100)}%`)),
      decode: (b, f) => sbDecode(b, f),
      progress: line => say(line),
      stopped,
    });
    if(stopped()) throw 'stop';
    const sha = sfHex(await crypto.subtle.digest('SHA-256', lv.bytes));
    const level = await sbDecode(lv.bytes, fs);
    if(stopped()) throw 'stop';
    const durationSec = Math.round(level[0].length / fs * 100) / 100;
    /* The chords' features, from the levelled copy students will hear (teacher-quicksong-listen.js); a failure here
       keeps the recording (the placement reads the bytes again later). */
    let feat = null;
    try{
      say('Listening to the recording for the chords…');
      feat = await tqsListenFeatRun(level, fs, p => say(`Listening to the recording for the chords… ${Math.floor(p * 100)}%`), () => !stopped());
      feat.sha = sha;
    }catch(e){ if(e === 'stop' || stopped()) throw 'stop'; feat = null; }
    const audio = { id: me.id + '-' + sha.slice(0, 8), bytes: lv.bytes.length, sha256: sha, durationSec,
      centsOff: pitch.cents == null ? 0 : Math.round(pitch.cents * 10) / 10, gainDb: Math.round(lv.gainDb * 100) / 100, sourceSha256: srcSha };
    if(me.rec && me.rec.url){ try{ URL.revokeObjectURL(me.rec.url); }catch(e){} }
    const same = me.rec && me.rec.audio.id === audio.id && me.rec.audio.sha256 === sha;
    /* what the Song builder's draft keeps of a recording (its Upload and Volume steps), for the practice card's draft */
    const src = { name: String(file.name || 'song.mp3').slice(0, 200), bytes: bytes.length, sha256: srcSha, durationSec: srcSec, sampleRate: fs, channels: chans.length, kbps: info.kbps };
    const vol = { before: Math.round(lv.before.I * 100) / 100, after: Math.round(lv.after.I * 100) / 100, samplePeak: Math.round(lv.after.sp * 100) / 100,
      truePeak: Math.round(lv.after.tp * 100) / 100, ceilingDb: Math.round(lv.ceilingDb * 100) / 100, encodes: lv.tries };
    me.rec = { audio, stored: !!(same && me.rec.stored), bytes: lv.bytes, url: null, name: String(file.name || 'song.mp3').slice(0, 200), feat,
      src, vol, pitch: { cents: pitch.cents == null ? null : Math.round(pitch.cents * 100) / 100, peaks: pitch.n == null ? null : pitch.n } };
    me.cardAns = {}; me.cardMem = null; me.cardA = null;
    /* A new recording: the switch back on, its chords placed as soon as the page is drawn. */
    me.markOn = TQS_MARK_DEFAULT; me.lis = null; me.done = '';
    me.recNote = `Levelled: ${audio.gainDb >= 0 ? '+' : ''}${audio.gainDb.toFixed(1)} dB, ${sbMb(audio.bytes)}, ${sbCentsLine(pitch.cents)}. ${me.rec.stored ? 'The same copy as the stored one.' : 'It is uploaded when you publish.'}`;
  }catch(e){
    if(tqs !== me) return;
    me.recBad = true;
    if(e === 'stop') me.recNote = 'Stopped: you left the page. No recording was added.';
    else if(e && e.pitch != null) me.recNote = `This record is ${sbCentsLine(e.pitch)}. A song more than 10 cents off cannot be published. Send the mp3 to Claude, who shifts it to A = 440 and sends it back.`;
    else if(e && e.why) me.recNote = e.why.replace(/([^.])$/, '$1.');
    else me.recNote = 'Could not read that file: ' + String((e && e.message) || e) + '.';
  }finally{
    sbBusy = ''; sbProgress = ''; sbOpGen++;
    if(!sbStopped(gen)) teacherSbPaint();
    if(tqs === me) tqsListenSoon(0);
  }
}

/* ── Files dropped on the page (Jonathan, 2026-12-10: "allow drag/drop on quick song") ──
   Anywhere on the window while this page is on screen: a pdf is read as the chart (tqsReadPdf), an mp3 is the
   recording (tqsPickMp3); both in one drop, the pdf first (it may ask before replacing the box), then the mp3. Any other
   file: a line naming it, saying what to drop. Only one pdf and one mp3 a drop (the others named). While the page is busy
   (an mp3 levelled, a pdf read, Publish or Delete writing) a drop does nothing but say to wait. The listeners are on the
   window in the CAPTURE phase and take a drag that carries files (teacherSfIsFileDrag) before anything else does: the
   browser never opens a dropped file in this tab, and a drop on the page's own file inputs is handled here once (their
   own drop is cancelled). A drag of text (inside the chart box) is left alone. While files are dragged over the window,
   the page is outlined (.tqs-dropping), until TQS_DROP_GLOW_MS after the last dragover. */
const TQS_DROP_GLOW_MS = 250;
let tqsDropBound = false, tqsDropGlowTimer = 0;
function tqsDropBind(){
  if(tqsDropBound || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
  tqsDropBound = true;
  window.addEventListener('dragenter', tqsFileDrag, true);
  window.addEventListener('dragover', tqsFileDrag, true);
  window.addEventListener('drop', tqsFileDrop, true);
}
/* The page on screen, and a drag of files: the page takes it. */
function tqsDropPage(e){
  if(!tqs || !teacherSfIsFileDrag(e) || typeof document === 'undefined') return null;
  return document.querySelector('[data-tqs]');
}
function tqsFileDrag(e){
  const page = tqsDropPage(e);
  if(!page) return;
  e.preventDefault();
  try{ e.dataTransfer.dropEffect = 'copy'; }catch(err){}
  tqsDropGlow(page, true);
}
function tqsFileDrop(e){
  const page = tqsDropPage(e);
  if(!page) return;
  e.preventDefault();
  e.stopPropagation();
  tqsDropGlow(page, false);
  tqsDropFiles(Array.from((e.dataTransfer && e.dataTransfer.files) || []));
}
function tqsDropGlow(page, on){
  clearTimeout(tqsDropGlowTimer); tqsDropGlowTimer = 0;
  if(page.classList) page.classList.toggle('tqs-dropping', on);
  if(on) tqsDropGlowTimer = setTimeout(() => { tqsDropGlowTimer = 0; const p = document.querySelector('[data-tqs]'); if(p && p.classList) p.classList.remove('tqs-dropping'); }, TQS_DROP_GLOW_MS);
}
/* The line about the last drop, in place (a full paint would lose the caret). */
function tqsDropSay(me, line){
  me.dropNote = line;
  if(tqs !== me || typeof document === 'undefined') return;
  const el = document.querySelector('[data-tqs-dropnote]');
  if(el){ el.hidden = !line; el.textContent = line; }
}
const tqsIsPdf = f => /\.pdf$/i.test(String(f && f.name || '')) || String(f && f.type || '') === 'application/pdf';
const tqsIsMp3 = f => /\.mp3$/i.test(String(f && f.name || '')) || String(f && f.type || '') === 'audio/mpeg';
/* Files dropped (an array of File, or anything with name, type, size and arrayBuffer): routed, then awaited. */
async function tqsDropFiles(list){
  const me = tqs, files = Array.from(list || []).filter(Boolean);
  if(!me || !files.length) return;
  const name = f => '"' + String(f && f.name || 'a file').slice(0, 120) + '"';
  const names = fs => fs.length > 3 ? fs.slice(0, 3).map(name).join(', ') + ` and ${fs.length - 3} more` : fs.map(name).join(fs.length === 2 ? ' and ' : ', ');
  if(sbBusy || me.pdfReading){
    const what = me.pdfReading ? 'the pdf is being read' : sbBusy === 'level' ? 'the recording is being levelled' : 'the page is saving';
    tqsDropSay(me, `Wait: ${what}. Nothing was taken from the drop; drop ${files.length === 1 ? 'it' : 'them'} again when it is done.`);
    return;
  }
  const pdfs = files.filter(tqsIsPdf), mp3s = files.filter(f => !tqsIsPdf(f) && tqsIsMp3(f)), other = files.filter(f => !tqsIsPdf(f) && !tqsIsMp3(f));
  const say = [];
  if(other.length) say.push(`${names(other)} ${other.length === 1 ? 'is' : 'are'} not a pdf or an mp3: drop a pdf (the chart) or an mp3 (the recording).`);
  if(pdfs.length > 1) say.push(`One pdf a drop: ${names(pdfs.slice(1))} ${pdfs.length === 2 ? 'was' : 'were'} not read.`);
  if(mp3s.length > 1) say.push(`One mp3 a drop: ${names(mp3s.slice(1))} ${mp3s.length === 2 ? 'was' : 'were'} not taken.`);
  tqsDropSay(me, say.join(' '));
  if(pdfs.length) await tqsReadPdf(pdfs[0]);
  if(mp3s.length && tqs === me && !sbBusy && !me.pdfReading) await tqsPickMp3(mp3s[0]);
}

/* ── Publish (the header lists the writes) ── */
async function tqsPublish(){
  if(!tqs || sbBusy || tqs.pdfReading || tqs.pubWait) return;
  const me = tqs;
  /* A placement due or in flight for this chart and recording: Publish waits for it, so the doc it writes carries the
     times worked out for exactly what it publishes (or none, said on the page). */
  let late = false;
  const cardMode = typeof tqcuActive === 'function' && tqcuActive();
  if(!cardMode && tqsListenPending()){
    me.pubWait = true; tqsRefresh();
    let end = '';
    try{ end = await tqsListenSettle(TQS_WAITS.publish); }finally{ me.pubWait = false; }
    if(tqs !== me || end === 'gone') return;
    tqsRefresh();
    /* review 3, R3-3: a press is never dropped without a word */
    if(sbBusy || me.pdfReading){ sbNote = `Not published: ${me.pdfReading ? 'a pdf started being read' : sbBusy === 'level' ? 'a new mp3 started being levelled' : 'the page started saving'} while Publish waited for the chords. Press Publish again when it is done.`; teacherSbPaint(); return; }
    if(end === 'rounds'){ sbNote = 'Not published yet: the chart changed while its chords were being placed. Press Publish again.'; teacherSbPaint(); return; }
    /* the time limit: what the page shows now, without times (tqsDocOf gives none while one is being placed) */
    late = end === 'time' && tqsListenPending();
  }
  if(typeof teacherBsBusy !== 'undefined' && teacherBsBusy){ sbNote = 'Not published: an import on the Import a song page is still running. Try again when it ends.'; teacherSbPaint(); return; }
  /* The practice card (teacher-quicksong-cardui.js): its draft ready and no question open, else nothing is written. */
  const cw = cardMode ? tqcuPubOff() : '';
  if(cw){ sbNote = 'Not published: ' + cw; teacherSbPaint(); return; }
  const card = cardMode ? tqcuReadyDraft() : null, auto = card ? tqcuAutoOf() : null, cardBase = me.cardBase;
  /* pubKey: the page's state as written, its clean mark after the writes (a chord placed or a box typed in while the
     writes run is a change still to publish) */
  const doc = tqsDocOf(), why = tqsWhyList(tqsWhy(doc)), pubKey = tqsStateKey();
  if(why.length){ sbNote = 'Not published: ' + why[0]; teacherSbPaint(); return; }
  if(me.listed && !tqsDirty()){ sbNote = 'Not published: nothing has changed since the published song.'; teacherSbPaint(); return; }
  /* Step 3 deletes a replaced or removed recording right after the transaction: a page still on the old version then
     has no sound (the Song builder's own words for it). */
  const was = me.baseDoc && me.baseDoc.audio && !qsIsNoRec(me.baseDoc.audio) ? me.baseDoc.audio.id : null;
  const open = was && was !== doc.audio.id ? 'keep the old version, or lose its sound, until they reload' : 'keep the old version until they reload';
  if(me.listed && !confirm(`Publish your changes to "${doc.title}"? Students get the new version at their next sign-in or tab return. Students who have the song open now ${open}.`)) return;
  const gen = sbViewGen, id = me.id, rec = me.rec, real = !qsIsNoRec(doc.audio);
  const stopped = () => sbStopped(gen) || tqs !== me;
  tqsPvStop(false); sbStopSounds();
  sbBusy = 'publish'; sbOpGen++; sbNote = ''; me.moved = false; me.done = ''; sbProgress = 'Saving the song…'; teacherSbPaint();
  const say = line => { sbProgress = line; const el = document.querySelector('[data-sb-status]'); if(el && !stopped()){ el.hidden = false; el.textContent = line; } };
  const w = { stopped, wrote: false, k: -1, n: 0, progress: say };
  let step = 'upload', ver = 0;
  try{
    await ensureDb();
    if(stopped()) throw 'stop';
    /* 1. The recording, before the song names it. Not again when the store holds this copy whole. */
    if(real && rec && !rec.stored){
      const a = doc.audio;
      if(a.id === QS_NO_REC.id || !rec.bytes) throw { why: 'the recording is not in this tab any more. Pick the mp3 again' };
      const entry = { file: a.id + '.mp3', bytes: a.bytes, sha256: a.sha256 };
      const hs = await db.collection('songFiles').doc(a.id).get(), head = hs.exists ? hs.data() || {} : null;
      const whole = teacherSfHeadMatches(head, entry);
      if(!whole && head && head.sha256 && head.sha256 !== a.sha256 && (await teacherBsAudioUsers(a.id)).length)
        throw { why: `the database already holds another file named ${a.id} that a published song plays. Send the mp3 to Claude` };
      if(!whole){ me.mine.add(a.id); say('Uploading the recording…'); await teacherSfPutFile(a.id, entry, rec.bytes, a.durationSec, w); }
      if(stopped()) throw 'stop';
      rec.stored = true; me.mine.add(a.id);
    }
    /* 2. The song and the list, together. */
    step = 'check';
    const ref = db.collection('builtSongsMeta').doc('list'), sref = db.collection('builtSongs').doc(id), dref = db.collection('songDrafts').doc(id);
    const draftOut = card ? Object.assign({}, sbDraftDoc(card), { auto }) : null;
    await db.runTransaction(async tx => {
      step = 'check';
      const snap = await tx.get(ref), ss = await tx.get(sref);
      /* the builder draft: the one this page opened with (none for a new card, or a chord sheet made a card), still */
      if(card || cardBase != null) await sbDraftCheck(tx, id, cardBase);
      if(real){
        const hs = await tx.get(db.collection('songFiles').doc(doc.audio.id));
        if(!teacherSfHeadMatches(hs.exists ? hs.data() || {} : null, { bytes: doc.audio.bytes, sha256: doc.audio.sha256 })) throw { gone: true };
      }
      const songs = bsListOf(snap.exists ? snap.data() : null), now = ss.exists ? Object.assign({}, ss.data() || {}) : null;
      if(now) delete now.savedAt;
      const onList = Object.prototype.hasOwnProperty.call(songs, id);
      if(me.listed ? !(onList && now && sbCanon(now) === me.base) : (onList || now)){ sbReadAt = 0; throw { moved: true }; }
      if(!onList && Object.keys(songs).length >= BS_MAX_SONGS) throw { why: `the Songs page list already holds ${BS_MAX_SONGS} built songs, the most it can` };
      step = 'song';
      ver = teacherBsNextVer(Math.max(songs[id] || 0, Number(me.pubVer) || 0));
      songs[id] = ver;
      tx.set(sref, Object.assign({}, doc, { savedAt: firebase.firestore.FieldValue.serverTimestamp() }));
      tx.set(ref, { songs, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
      /* a practice card: its builder draft in the same commit (sbPublish's way); a card published again as a chord sheet:
         its draft goes */
      if(card) tx.set(dref, Object.assign({}, draftOut, { savedAt: firebase.firestore.FieldValue.serverTimestamp() }));
      else if(cardBase != null) tx.delete(dref);
    });
    step = 'done';
    if(card){
      if(!sbDrafts) sbDrafts = new Map();
      const kept = JSON.parse(JSON.stringify(draftOut));
      sbDrafts.set(id, Object.assign(kept, { savedAt: Date.now(), base: sbBaseOf(draftOut) }));
      me.cardBase = sbBaseOf(draftOut);
      const n = tqcuNow();
      if(n.res) me.cardKept = { key: n.key, res: Object.assign({}, n.res, { draft: JSON.parse(JSON.stringify(draftOut)), kept: true }) };
    } else if(cardBase != null){ if(sbDrafts) sbDrafts.delete(id); me.cardBase = null; }
    const prev = me.baseDoc && me.baseDoc.audio && !qsIsNoRec(me.baseDoc.audio) ? me.baseDoc.audio.id : null;
    const again = me.listed;
    const pubDoc = JSON.parse(JSON.stringify(doc));
    if(!sbPublished) sbPublished = new Map();
    sbPublished.set(id, { title: doc.title, artist: doc.artist, ver, audioId: doc.audio.id, doc: pubDoc, at: Date.now() });
    me.listed = true; me.pubVer = ver; me.recNote = ''; me.recBad = false; me.textNote = ''; me.baseDoc = JSON.parse(JSON.stringify(doc)); me.base = sbCanon(doc);
    if(tqs === me) me.start = pubKey;
    /* 3. What the song no longer names: its old recording, and any this tab stored and did not publish. */
    const drop = new Set(me.mine);
    if(prev) drop.add(prev);
    drop.delete(doc.audio.id);
    me.mine.clear();
    for(const a of drop) await tqsDeleteRec(a);
    me.done = (again ? `Published the changes to "${doc.title}" (${teacherBsVerText(ver)})` : `Published "${doc.title}" (${teacherBsVerText(ver)})`)
      + (card ? ' as a practice card.' : cardBase != null ? ' as a chord sheet.' : '.')
      + ' It is on the Songs page under More Play Along songs; students get it at their next sign-in or tab return.'
      + (late ? ` The chords were not placed within ${tqsSecs(TQS_WAITS.publish)}, so it was published without them: once the line above says they are placed, publish the changes to add them.` : '');
    if(typeof builtSongsSync === 'function') builtSongsSync();
  }catch(e){
    const where = step === 'upload' ? (w.wrote ? ' The recording did NOT finish uploading; press Publish again.' : ' Nothing was written.') : ' Nothing was written: students have what they had before. Press Publish again.';
    if(e === 'stop') sbNote = 'Stopped: you left the page.' + where;
    else if(e && e.moved){ me.moved = true; sbNote = 'Not published: this song was changed, published, unpublished or deleted in another tab. Nothing was written.'; }
    else if(e && e.gone){
      /* The stored copy went before the transaction (Manage → Song files can delete one no listed song names yet). The
         levelled bytes still in this tab are uploaded again by the next Publish; without them the mp3 is picked again. */
      const again = !!(rec && rec.bytes && me.rec === rec);
      if(again) rec.stored = false;
      sbNote = 'Not published: the recording in the database is missing or unfinished. Nothing was written. ' + (again ? 'Press Publish again: it uploads the recording again.' : 'Pick the mp3 again.');
    }
    else if(e && e.shape) sbNote = 'Not published: ' + e.shape + '.';
    else if(e && e.why) sbNote = 'Not published: ' + e.why + '.' + (step === 'check' ? ' Nothing was written.' : where);
    else sbNote = 'Not published: ' + (typeof teacherSfWhy === 'function' ? teacherSfWhy(e) : String((e && (e.code || e.message)) || e)) + '.' + where;
  }finally{
    sbBusy = ''; sbProgress = ''; sbOpGen++;
    if(!sbStopped(gen)) teacherSbPaint();
  }
}

/* ── Delete…: the typed title ── */
async function tqsDelete(){
  if(!tqs || sbBusy) return;
  const me = tqs, id = me.id;
  /* A page never published has nothing stored to delete: leaving it lets it go. */
  if(!me.listed) return;
  /* The builder's own Delete… (the typed title, one transaction, then the recording), on the song as last read. */
  if(sbSel !== id || !(sbPublished && sbPublished.has(id))){ sbNote = 'Not deleted: this song is not on the Songs page list any more (Refresh the list).'; teacherSbPaint(); return; }
  tqsPvStop(false);
  await sbDeleteSong();
  if(!(sbPublished && sbPublished.has(id)) && tqs === me){ tqsDrop(); if(sbSel === id) sbSel = null; teacherSbPaint(); }
}
