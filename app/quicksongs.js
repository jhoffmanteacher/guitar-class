/* ══ QUICK SONGS — a chord sheet typed as text (chords over lyrics), with its recording beside it when it has one ══
   A quick song is a song on the Songs page ("More Play Along songs") that is only its chart: the chord sheet a
   teacher copies from the web, chord names on their own lines over the words, and, when there is one, the record
   to play along with. No bars, no beat grid, no practice card. It is a BUILT SONG doc (app/builtsongs.js: the same
   builtSongs/{id} store, the same builtSongsMeta/list, the same sync, device copy, Hidden and deep link) whose
   `song` has another shape:

     song   { kind: 'sheet', text, times? }
       kind    'sheet'. builtSongCheck / builtSongExpand hand a doc with it to quickSongCheck / quickSongExpand
               FIRST THING. A cached page older than this refuses it as unknown chart fields (meter is missing):
               that song is left out there, alone, and nothing throws (tools/quick-songs-sim.mjs, group old, runs
               the old validator on each).
       text    1 to QS_MAX_TEXT characters, read line by line with the rules of app/sheet-text.js (TEXT SHEETS):
                 '# Title'        a title line (drawn big, without its '# ')
                 '[Verse 1]'      a header line (QS_HEAD_RE = PC_SHEET_HEAD_RE), drawn bold
                 'G   C    D'     a CHORD LINE: every word on it is a chord name (QS_CHORD_RE = PC_SHEET_CHORD_RE),
                                  drawn bold
                 anything else    words; an empty line is a gap
               No control character but a new line and a tab (QS_CTRL_RE: also the line and paragraph separators
               and the marks that turn text right to left). At least one chord line. The console expands tabs
               before it saves (stage 2); a tab that is left counts as four spaces, as app/sheet-text.js counts it.
       times   optional, only with a real recording: one second of the recording per chord name on the chord
               lines, in reading order (where that chord starts), each from 0 to the recording's length, never
               going back. Nothing writes it yet (stage 3 computes it in the console by listening).

     audio  either a real recording (a songFiles entry, checked as a built song's: levelled, at most 10 cents off
            A = 440) or THE NO-RECORDING MARK, exactly QS_NO_REC: { id: 'no-recording', bytes: 1, sha256: 64
            zeros, durationSec: 1, centsOff: 0 }. firestore.rules needs a five-field audio on every built song, so a
            song with no recording carries this. On a kind 'sheet' doc it means "no audio": never loaded, never
            handed to songFilesSetBuilt, never in the clash tests, never deleted, never shown. builtSongCheck refuses
            any other doc whose audio id is 'no-recording'.

   THE ACTIVITY (quickSongExpand): an extra song on the Songs page, never on In-Class Activities:
     { id, view: 'quick', library: true, optional: true, title, title_es, intro, intro_es,
       quick: { text, audio: 'private:<audio id>' | null, durationSec, times: [...] | null }, steps: [] }
   No `card` (caIsCard is false, so no practice-card code reaches it) and no SNIPPET_TRACKS entry. `view: 'quick'`
   rather than a `view: 'card'` with `card.quick`: every practice-card path (pcLayout, caCardBodyHtml, full screen,
   the tick keys, the console's Song builder) tests view 'card' or `a.card`, and each would have met a card with no
   track. The places that draw a library activity branch to qsViewHtml: caCardBodyBlockHtml (app/activities.js) and
   the console's activity preview (renderTeacherActivityDetail, teacher-activities-2.js).

   THE VIEW (qsViewHtml): the sheet as text in a monospace face, every character escaped, a long line scrolling
   sideways inside the sheet (never wrapping: that would move chords off their words). A chord name the site has a
   diagram for (CHORD_DIAGRAMS) opens the site's chord pop-up (app/chordlinks.js: the hover preview, a click opens
   the diagram panel); any other (Cmaj7 has one; Bm7b5/A has none) is plain bold.
   With a recording, a bar that stays on screen while the sheet scrolls: Play / Pause, Back 10 s, the place in the
   song (a slider and the time) and the four one-file speeds (PC_ONE_FILE_RATES, pitch held, slowestApplyRate),
   opening on Normal. The private file loads the way a card's does (songFileNeedsLoad, songFileWaitThen: "Loading
   the song… 40%", the song-help pop-up on a failure).
   With `times`: the chord being HEARD is marked (THE LEAD's rule, app/cards.js: the decoder's place less the
   speakers' delay); the sheet keeps that line in view unless the student scrolled by hand in the last QS_HAND_MS;
   a tap on a chord name plays from that chord (its pop-up then says so). Without `times` nothing is marked.
   It saves nothing and writes nothing (opening it counts in songOpens through songsLibraryOpen, as any extra song).

   ONE SOUND AT A TIME: qsPlay never starts while the mic is live (window.coachMicLive) and calls stopAllDemoAudio()
   first; qsStop() is in stopCardAudio() (so stopAllDemoAudio, a closing card, "All activities"), playSequence(),
   renderClassActivities(), the hidden-tab handler (app/activities-list.js) and caStopRoundsIn (a card or fold
   closing); its frame loop stops it when the view leaves the page or the song leaves the list. A Pause is a stop
   that keeps the place (data-at).

   tools/quick-songs-sim.mjs runs this file in Node on tools/built-songs-sim.mjs's pages (the check, the expansion,
   the merge, the Songs page, the view and its player on a fake clock; checks.mjs 1em); tools/quick-song-shots.mjs
   draws it in headless Chrome at 1366x657 and clicks every control. */

const QS_KIND = 'sheet';
const QS_MAX_TEXT = 40000;                     // = SHEET_EDIT_MAX (app/sheet-text.js): one sheet's text
const QS_NO_REC = Object.freeze({ id: 'no-recording', bytes: 1, sha256: '0'.repeat(64), durationSec: 1, centsOff: 0 });
/* The line rules of app/sheet-text.js. Copies, because app/cards-sheet.js (PC_SHEET_CHORD_RE, PC_SHEET_HEAD_RE)
   loads after this part and tools/built-song-check.mjs runs this file without it; checks.mjs (1em) pins each copy
   to its original, and tools/quick-songs-sim.mjs proves qsLines gives sheetTextLines' kinds. */
const QS_CHORD_RE = /^[A-G](#|b)?(maj|min|m|dim|aug|sus|add|\+|°|ø|[0-9])*(\/[A-G](#|b)?)?$/;
const QS_HEAD_RE = /^\[[^\[\]]{1,40}\]$/;
const QS_CTRL_RE = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u061c\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069]/;
/* Characters that draw nothing on their own (soft hyphen, zero-width space and joiners, word joiner, invisible operators,
   byte-order mark): a title of only these looks blank on the Songs page (review 2, R2-9). Taken out only to test for
   that; a title that has them beside real letters (an emoji family joined by U+200D) keeps them. */
const QS_INVISIBLE_RE = /[\u00ad\u200b-\u200d\u2060-\u2064\ufeff]/g;
const QS_BACK_SEC = 10;                        // Back 10 s, in seconds of the recording
const QS_HAND_MS = 4000;                       // a scroll by hand this recent: the sheet does not follow
const QS_START_RATE = 1;                       // every quick song opens on Normal (checks.mjs 1em pins it)
const QS_END_SEC = 0.25;                       // a Play this close to the end starts from the top

/* ── The lines ── */
/* app/sheet-text.js's sheetTextClean for a text that passed QS_CTRL_RE (its new-line marks are refused there). */
function qsClean(text){
  return String(text).replace(/[\u200b-\u200d\u2060\ufeff]/g, '').replace(/\t/g, '    ')
    .replace(/[\u00a0\u1680\u180e\u2000-\u200a\u202f\u205f\u3000]/g, ' ');
}
function qsIsChords(s){
  const w = String(s).trim().split(/\s+/).filter(Boolean);
  return w.length > 0 && w.every(x => QS_CHORD_RE.test(x));
}
/* [{ kind: 'title'|'head'|'chords'|'words'|'gap', s }], s as drawn: sheetTextLines' rules. */
function qsLines(text){
  return qsClean(text).split('\n').map(raw => {
    const s = raw.replace(/\s+$/, '');
    if(!s.trim()) return { kind: 'gap', s: '' };
    if(/^#\s/.test(s)) return { kind: 'title', s: s.replace(/^#\s+/, '') };
    if(QS_HEAD_RE.test(s.trim())) return { kind: 'head', s };
    if(qsIsChords(s)) return { kind: 'chords', s };
    return { kind: 'words', s };
  });
}
/* Every chord name on the chord lines, in reading order (what `times` counts). */
function qsChordTokens(lines){
  const out = [];
  lines.forEach(l => { if(l.kind === 'chords') l.s.trim().split(/\s+/).forEach(w => out.push(w)); });
  return out;
}
/* The Songs page: each chord name once, in the order it first appears; the words lines (for its language vote). */
function qsChordNames(text){ return [...new Set(qsChordTokens(qsLines(text)))]; }
function qsWordsLines(text){ return qsLines(text).filter(l => l.kind === 'words').map(l => l.s); }

/* ── The no-recording mark ── */
function qsIsNoRec(a){
  return bsIsObj(a) && Object.keys(a).length === 5 && Object.keys(QS_NO_REC).every(k => bsOwn(a, k) && a[k] === QS_NO_REC[k]);
}
/* A doc this file reads (builtSongCheck / builtSongExpand dispatch on it). */
function qsIsQuickDoc(doc){ return bsIsObj(doc) && bsIsObj(doc.song) && doc.song.kind === QS_KIND; }
/* A quick song doc that carries the no-recording mark: its audio is no file (bsKeep, the console). */
function qsDocNoRec(doc){ return qsIsQuickDoc(doc) && qsIsNoRec(doc.audio); }

/* A real recording: builtSongCheck's own audio rules, word for word (tools/quick-songs-sim.mjs runs both on the
   same bad descriptors and compares the reasons). */
function qsAudioWhy(a){
  const why = [];
  const ex = bsKeysOnly(a, ['id', 'bytes', 'sha256', 'durationSec', 'centsOff', 'gainDb', 'sourceSha256']);
  if(ex.length) why.push(`audio has unknown field(s): ${ex.slice(0, 4).join(', ')}`);
  if(typeof a.id !== 'string' || !BS_AUDIO_ID_RE.test(a.id)) why.push('audio.id is not a song-file id (lower-case letters, digits and dashes, up to 80)');
  if(!bsInt(a.bytes) || a.bytes <= 0 || a.bytes > BS_MAX_BYTES) why.push('audio.bytes is not a whole number from 1 to 36,000,000');
  if(typeof a.sha256 !== 'string' || !BS_SHA_RE.test(a.sha256)) why.push('audio.sha256 is not 64 lower-case hex letters');
  if(!bsNum(a.durationSec) || a.durationSec <= 0 || a.durationSec > BS_MAX_SEC) why.push('audio.durationSec is not a length above 0 and at most 1800 seconds');
  if(!bsNum(a.centsOff) || Math.abs(a.centsOff) > BS_MAX_CENTS) why.push(`audio.centsOff is ${JSON.stringify(a.centsOff)}: a record more than 10 cents off A = 440 is not published (send the file to Claude)`);
  if('gainDb' in a && (!bsNum(a.gainDb) || a.gainDb < -40 || a.gainDb > 40)) why.push('audio.gainDb is not a number from -40 to 40');
  if('sourceSha256' in a && (typeof a.sourceSha256 !== 'string' || !BS_SHA_RE.test(a.sourceSha256))) why.push('audio.sourceSha256 is not 64 lower-case hex letters');
  return why;
}

/* ── The validator: every reason a quick song doc is refused ([] = fine). Pure: no DOM, no store. Reached through
   builtSongCheck (the console before Import and Publish, every page before a merge, tools/built-song-check.mjs). ── */
function quickSongCheck(id, doc){
  const why = [];
  const no = m => { why.push(m); return why; };
  if(typeof id !== 'string' || !BS_ID_RE.test(id)) no(`the id ${JSON.stringify(String(id)).slice(0, 40)} is not 'sb-' and 8 to 24 lower-case letters or digits`);
  if(!bsIsObj(doc)) return no('the song is not an object');
  const extra = bsKeysOnly(doc, ['v', 'title', 'artist', 'audio', 'song', 'savedAt']);
  if(extra.length) no(`unknown field(s): ${extra.slice(0, 4).join(', ')}`);
  if(doc.v !== BS_FORMAT) return no(`format version ${JSON.stringify(doc.v)} is not one this site reads (${BS_FORMAT})`);
  /* QS_CTRL_RE as well as bsText's own test (R1-5): a mark that turns text right to left would reverse the site's own words
     beside the title and the artist ("— Chords and lyrics"), as it would the sheet's. */
  if(!bsText(doc.title, 1, 120) || QS_CTRL_RE.test(doc.title) || !doc.title.replace(QS_INVISIBLE_RE, '').trim()) no('the title is not 1 to 120 characters of plain text');
  else if(doc.title.indexOf(BS_SEP) >= 0) no('the title contains " — " (a long dash between spaces): the Songs page cuts names there');
  if(typeof doc.artist !== 'string' || doc.artist.length > 120 || BS_CTRL_RE.test(doc.artist) || QS_CTRL_RE.test(doc.artist)) no('the artist is not 0 to 120 characters of plain text');
  else if(doc.artist.indexOf(BS_SEP) >= 0) no('the artist contains " — " (a long dash between spaces)');
  const a = doc.audio;
  let rec = false;
  if(!bsIsObj(a)) no('audio is missing (a quick song with no recording carries the no-recording mark)');
  else if(a.id === QS_NO_REC.id){ if(!qsIsNoRec(a)) no("audio is the no-recording mark but not exactly { id: 'no-recording', bytes: 1, sha256: 64 zeros, durationSec: 1, centsOff: 0 }"); }
  else { rec = true; qsAudioWhy(a).forEach(m => no(m)); }
  const s = doc.song;
  if(!bsIsObj(s)) return no('song (the chord sheet) is missing');
  const sx = bsKeysOnly(s, ['kind', 'text', 'times']);
  if(sx.length) no(`the quick song has unknown field(s): ${sx.slice(0, 4).join(', ')} (a quick song is { kind, text, times })`);
  if(s.kind !== QS_KIND) no(`song.kind is ${JSON.stringify(String(s.kind)).slice(0, 20)}, not 'sheet'`);
  if(typeof s.text !== 'string' || !s.text.length || s.text.length > QS_MAX_TEXT) return no('song.text is not 1 to 40,000 characters');
  const bad = QS_CTRL_RE.exec(s.text);
  if(bad){
    const line = s.text.slice(0, bad.index).split('\n').length;
    return no(`song.text has a control character (U+${bad[0].charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}) on line ${line}: only new lines and tabs are allowed`);
  }
  const lines = qsLines(s.text);
  if(!lines.some(l => l.kind === 'chords')) return no('song.text has no chord line (a line where every word is a chord name, such as "G   C   D")');
  if(s.times !== undefined){
    const names = qsChordTokens(lines), tm = s.times;
    if(!rec) no('song.times is only for a song with a recording');
    else if(!Array.isArray(tm)) no('song.times is not a list of seconds');
    else if(tm.length !== names.length) no(`song.times has ${tm.length} time${tm.length === 1 ? '' : 's'}, but the text has ${names.length} chord name${names.length === 1 ? '' : 's'}`);
    else for(let i = 0; i < tm.length; i++){
      if(!bsNum(tm[i]) || tm[i] < 0 || tm[i] > a.durationSec){ no(`song.times[${i}] is not a second from 0 to the recording's length (${a.durationSec} s)`); break; }
      if(i && tm[i] < tm[i - 1]){ no(`song.times[${i}] is earlier than the one before it: times go in reading order`); break; }
    }
  }
  if(why.length) return why;
  /* The expansion, checked as the activity it becomes: one line of directions, an extra song only. */
  const act = quickSongExpand(id, doc).activity;
  ['intro', 'intro_es'].forEach(k => { if(typeof act[k] !== 'string' || act[k].length > BS_CAP) no(`the song's ${k} is not one line (at most ${BS_CAP} characters)`); });
  if(act.library !== true || act.optional !== true || act.view !== 'quick' || act.card || act.journey || act.teacherOnly || act.kind === 'check')
    no('the activity it makes is not an optional extra song (library, optional, view quick, no card, journey, teacherOnly or check)');
  return why;
}

/* ── The expansion: a checked doc → one Songs-page activity, and the recording's song-file entry (or none). Every
   string a student reads comes from i18n.js (both languages) except the title, the artist and the sheet, which are
   the teacher's and the same in both. ── */
function quickSongExpand(id, doc){
  const s = doc.song, rec = !qsIsNoRec(doc.audio);
  const tail = doc.artist && doc.artist.trim() ? ' - ' + doc.artist.trim() : '';
  const name = '"' + doc.title.trim() + '"' + tail;
  const intro = rec ? 'qs.intro' : 'qs.introNoRec';
  const act = {
    id, view: 'quick', library: true, optional: true,
    title: name + BS_SEP + bsLang('qs.titleEnd', 'en'), title_es: name + BS_SEP + bsLang('qs.titleEnd', 'es'),
    intro: bsLang(intro, 'en'), intro_es: bsLang(intro, 'es'),
    quick: { text: s.text, audio: rec ? SONG_FILE_PREFIX + doc.audio.id : null, durationSec: rec ? doc.audio.durationSec : 0,
      times: rec && Array.isArray(s.times) ? s.times.slice() : null },
    steps: [],
  };
  const audio = rec ? { file: doc.audio.id + '.mp3', bytes: doc.audio.bytes, sha256: doc.audio.sha256, durationSec: doc.audio.durationSec } : null;
  return { activity: act, track: null, audio, sheet: null };
}
function qsIsQuick(a){ return !!a && a.view === 'quick' && bsIsObj(a.quick) && typeof a.quick.text === 'string'; }
/* What a drawn view was drawn from (R1-3): the sheet, the recording, its length and the times, as one short string on
   the view (data-sig). A sync that changes the doc while the song is open hands the page a NEW activity under the same
   id: the view's controls then refuse the new one (qsActivity), and the view is drawn again from it (qsRedraw), so the
   old sheet never meets the new times. */
function qsSig(q){
  const s = JSON.stringify([q.text, q.audio, q.durationSec, q.times]);
  let h = 0x811c9dc5;
  for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return s.length.toString(36) + '-' + h.toString(36);
}

/* ── The view ── */
function qsClock(sec){
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
function qsHasDiagram(name){ return typeof CHORD_DIAGRAMS !== 'undefined' && Object.prototype.hasOwnProperty.call(CHORD_DIAGRAMS, name); }
/* One chord name. `i` >= 0: a timed sheet's i-th chord (a tap plays from it). Only a CHORD_DIAGRAMS name reaches
   data-chord, the pop-up's input. */
function qsChordHtml(name, i){
  const diag = qsHasDiagram(name);
  const chord = diag ? ` data-chord="${escAttr(name)}"` : '';
  if(i >= 0) return `<button type="button" class="qs-ch qs-seek${diag ? ' qs-diag' : ''}" data-i="${i}"${chord}${diag ? ' onmouseenter="qsChordHover(this)" onmouseleave="hideChordPopup()"' : ` title="${escAttr(t('qs.tapToPlay'))}"`} onclick="qsChordTap(event,this)">${escHtml(name)}</button>`;
  if(diag) return `<button type="button" class="qs-ch qs-diag"${chord} onmouseenter="onChordLinkHover.call(this)" onmouseleave="hideChordPopup()" onclick="onChordLinkClick.call(this,event)">${escHtml(name)}</button>`;
  return `<b class="qs-ch">${escHtml(name)}</b>`;
}
function qsSheetHtml(text, timed){
  let k = 0;
  return qsLines(text).map(l => {
    if(l.kind === 'gap') return '<div class="qs-line qs-gap"> </div>';
    if(l.kind !== 'chords') return `<div class="qs-line qs-${l.kind}">${escHtml(l.s)}</div>`;
    const html = l.s.split(/(\s+)/).map(p => !p ? '' : /^\s+$/.test(p) ? escHtml(p) : qsChordHtml(p, timed ? k++ : -1)).join('');
    return `<div class="qs-line qs-chords">${html}</div>`;
  }).join('');
}
function qsPlayBtnHtml(playing){
  return (playing ? '&#x275A;&#x275A; ' : '&#x25B6; ') + `<span class="qs-play-label">${escHtml(t(playing ? 'qs.pause' : 'ca.cardPlay'))}</span>`;
}
function qsRates(){ return typeof PC_ONE_FILE_RATES !== 'undefined' ? PC_ONE_FILE_RATES : [0.65, 0.85, 0.9, 1]; }
const QS_RATE_KEYS = ['ca.cardSlowest', 'ca.cardSlower', 'ca.cardSlow', 'ca.cardNormal'];
function qsBarHtml(q){
  const dur = q.durationSec;
  const speeds = qsRates().map((r, i) => `<button type="button" class="qs-speed${r === QS_START_RATE ? ' on' : ''}" data-rate="${r}" aria-pressed="${r === QS_START_RATE}" onclick="qsSetRate(this)">${escHtml(t(QS_RATE_KEYS[i]))}</button>`).join('');
  return `<div class="qs-bar">`
    + `<button type="button" class="qs-play" onclick="qsToggle(this)">${qsPlayBtnHtml(false)}</button>`
    + `<button type="button" class="qs-back" onclick="qsBack(this)" aria-label="${escAttr(t('qs.backAria'))}">&#x21BA; ${escHtml(t('qs.back'))}</button>`
    + `<span class="qs-place"><input type="range" class="qs-pos" min="0" max="${escAttr(String(dur))}" step="0.1" value="0" aria-label="${escAttr(t('qs.posAria'))}" aria-valuetext="${escAttr(t('qs.timeOf', { at: qsClock(0), dur: qsClock(dur) }))}" oninput="qsSeek(this)" onchange="qsSeekDone(this)">`
    + `<span class="qs-time">${qsClock(0)} / ${qsClock(dur)}</span></span>`
    + `<span class="qs-speeds" role="group" aria-label="${escAttr(t('ca.cardSpeedLabel'))}">${speeds}</span>`
    + `<div class="sf-line" role="status"></div>`
    + `</div>`;
}
/* The view a quick song opens in: the student's (caCardBodyBlockHtml) and the console's preview. */
function qsViewHtml(a){
  if(!qsIsQuick(a)) return '';
  const q = a.quick;
  const rec = typeof q.audio === 'string' && !!q.audio && bsNum(q.durationSec) && q.durationSec > 0;
  const timed = rec && Array.isArray(q.times);
  return `<div class="qs" data-id="${escAttr(a.id)}" data-rate="${QS_START_RATE}" data-sig="${escAttr(qsSig(q))}" data-dur="${escAttr(String(rec ? q.durationSec : 0))}" data-at="0"${timed ? ' data-timed="1"' : ''}>`
    + (rec ? qsBarHtml(q) : '')
    + `<div class="qs-sheet" tabindex="0" role="region" aria-label="${escAttr(t('qs.titleEnd'))}">${qsSheetHtml(q.text, timed)}</div>`
    + `</div>`;
}

/* ── The player ── */
let qsState = null;      // { root, id, audio, times, raf, cur, floor, floorAt, userAt, selfUntil, n, ended, off } or null
function qsActivityById(id){ return (window.CLASS_ACTIVITIES || []).find(x => x && x.id === id && qsIsQuick(x)) || null; }
/* The activity this view was drawn from: null when the song is gone, or when a sync changed it since (R1-3). */
function qsActivity(root){
  const a = root && root.dataset ? qsActivityById(root.dataset.id) : null;
  return a && qsSig(a.quick) === root.dataset.sig ? a : null;
}
/* The view drawn again from the song's activity now (R1-3): a sync changed it while it was open. Its sound stops first,
   as any repaint of the list stops it. true when it was drawn again. */
function qsRedraw(root){
  if(!root || !root.isConnected || !root.dataset) return false;
  const a = qsActivityById(root.dataset.id);
  if(!a || qsSig(a.quick) === root.dataset.sig) return false;
  if(qsState && qsState.root === root) qsStop();
  else if(typeof songFileWaitingFor === 'function' && songFileWaitingFor(root)) songFileCancelWait();
  root.insertAdjacentHTML('afterend', qsViewHtml(a));
  root.remove();
  return true;
}
function qsRootOf(el){ return el && el.closest ? el.closest('.qs') : null; }
function qsRate(root){
  const r = Number(root && root.dataset.rate);
  return qsRates().includes(r) ? r : QS_START_RATE;
}
/* The last chord whose time has come at `sec` (-1 = before the first). */
function qsIndexAt(times, sec){
  let lo = 0, hi = times.length - 1, out = -1;
  while(lo <= hi){ const m = (lo + hi) >> 1; if(times[m] <= sec){ out = m; lo = m + 1; } else hi = m - 1; }
  return out;
}
function qsPaint(root, playing){
  if(!root || !root.isConnected) return;
  const btn = root.querySelector('.qs-play');
  if(btn){ btn.innerHTML = qsPlayBtnHtml(playing); btn.classList.toggle('playing', playing); }
  if(playing) root.dataset.playing = '1'; else delete root.dataset.playing;
}
/* The slider and the time at `sec`; on a timed sheet that is not playing, the chord there is marked. */
function qsShowAt(root, sec, mark){
  if(!root || !root.isConnected) return;
  const a = qsActivity(root);
  const dur = Number(root.dataset.dur) || 0;            // the view's own length: right even when a sync changed the song
  const pos = root.querySelector('.qs-pos'), time = root.querySelector('.qs-time');
  if(pos && !pos.dataset.drag){ pos.value = String(sec); pos.setAttribute('aria-valuetext', t('qs.timeOf', { at: qsClock(sec), dur: qsClock(dur) })); }
  if(time) time.textContent = qsClock(sec) + ' / ' + qsClock(dur);
  if(mark && a && Array.isArray(a.quick.times)) qsMark(root, qsIndexAt(a.quick.times, sec), null);
}
function qsMark(root, i, st){
  const old = root.querySelector('.qs-now');
  const el = i >= 0 ? root.querySelector(`.qs-seek[data-i="${i}"]`) : null;
  if(old === el) return;
  if(old) old.classList.remove('qs-now');
  if(!el) return;
  el.classList.add('qs-now');
  if(st) qsFollow(st, el);
}
function qsWaitUi(root){ return { wait: () => qsPaint(root, true), done: () => qsPaint(root, false) }; }
/* A scroll the student made (a wheel, a finger, a key, the scroll bar) holds the follow for QS_HAND_MS; the
   follow's own scroll does not count (selfUntil). */
function qsListen(st){
  const hand = () => { st.userAt = Date.now(); };
  const scr = () => { if(Date.now() > st.selfUntil) st.userAt = Date.now(); };
  document.addEventListener('wheel', hand, { capture: true, passive: true });
  document.addEventListener('touchmove', hand, { capture: true, passive: true });
  document.addEventListener('scroll', scr, true);
  st.off = () => {
    document.removeEventListener('wheel', hand, true);
    document.removeEventListener('touchmove', hand, true);
    document.removeEventListener('scroll', scr, true);
  };
}
/* Play from `at` (seconds of the recording; left out = where it last stopped). `mark`: the chord a tap played
   from, marked at once (the heard place is a little behind the decoder for a moment). */
function qsPlay(root, at, mark){
  if(!root || window.coachMicLive) return;      // same guard as pcStart: never play into a live mic
  const a = qsActivity(root);
  if(!a){ qsRedraw(root); return; }              // the song changed under the view (R1-3): drawn again, nothing plays
  const q = a.quick;
  if(typeof q.audio !== 'string' || !q.audio || !(q.durationSec > 0)) return;
  if(typeof stopAllDemoAudio === 'function') stopAllDemoAudio();   // includes qsStop() (stopCardAudio)
  let from = typeof at === 'number' ? at : Number(root.dataset.at) || 0;
  if(!(from >= 0) || from >= q.durationSec - QS_END_SEC) from = 0;      // at the end: from the top
  /* A private song not on this page yet: "Loading the song… 40%", then this press again (SONG FILES). The place is put
     on the view first and the press made again from the view (R1-1): a slider move or Back 10 s while it loads moves
     data-at (qsSeekTo), and the song starts there. A chord tap's mark holds only while the place is still that chord's. */
  if(songFileNeedsLoad(q.audio)){
    root.dataset.at = String(from);
    songFileWaitThen(root, q.audio, () => qsPlay(root, undefined, Number(root.dataset.at) === from ? mark : undefined), qsWaitUi(root));
    return;
  }
  const audio = new Audio();
  audio.preload = 'auto';
  audio.src = songFileSrc(q.audio);
  slowestApplyRate(audio, qsRate(root));
  const st = { root, id: a.id, audio, times: Array.isArray(q.times) ? q.times : null, raf: 0, cur: -2,
               floor: typeof mark === 'number' ? mark : -1, floorAt: from, userAt: 0, selfUntil: 0, n: 0, ended: false, off: null };
  qsState = st;
  root.dataset.at = String(from);
  qsPaint(root, true);
  qsListen(st);
  audio.addEventListener('error', () => {
    if(qsState !== st) return;
    qsStop();
    if(typeof songLoadFailed === 'function') songLoadFailed();   // the toast or the song help pop-up (app/songhelp.js)
  }, { once: true });
  audio.addEventListener('ended', () => { if(qsState !== st) return; st.ended = true; qsStop(); });
  const begin = () => {
    if(qsState !== st) return;
    try { audio.currentTime = from; } catch(e) {}
    const p = audio.play();
    if(p && p.catch) p.catch(e => { if(qsState === st && e && e.name === 'NotAllowedError') qsStop(); });
    st.raf = requestAnimationFrame(() => qsFrame(st));
  };
  if(audio.readyState >= 1) begin();
  else audio.addEventListener('loadedmetadata', begin, { once: true });
}
function qsFrame(st){
  if(qsState !== st) return;
  /* The backstop: a redraw pulled the view out, or the song left the list (a merge), by a way nothing stopped. */
  if(!st.root.isConnected || (++st.n % 30 === 0 && !qsActivityById(st.id))){ qsStop(); return; }
  /* The song changed under the view (a sync, R1-3): stopped and drawn again from the new song. Until then the frame
     marks by the times it started with, on the sheet they belong to. */
  if(st.n % 30 === 0 && !qsActivity(st.root)){ qsRedraw(st.root); return; }
  let ct = 0;
  try { ct = st.audio.currentTime || 0; } catch(e) {}
  if(st.n % 6 === 0) qsShowAt(st.root, ct, false);
  if(st.times){
    const heard = ct + ((typeof pcLead === 'function' ? pcLead() : 0) - snipLatency()) * qsRate(st.root);
    let i = qsIndexAt(st.times, heard);
    if(st.floor >= 0){
      if(ct >= st.floorAt - 0.05 && ct < st.floorAt + 0.6) i = Math.max(i, st.floor);
      else st.floor = -1;
    }
    if(i !== st.cur){ st.cur = i; qsMark(st.root, i, st); }
  }
  st.raf = requestAnimationFrame(() => qsFrame(st));
}
/* THE FOLLOW: the marked chord's line (and the words under it) kept in view, about a third of the way down,
   unless the student scrolled by hand in the last QS_HAND_MS. Sideways too, inside the sheet. The scroll box is
   found as pcFollowPlan finds it (app/cards.js): the .main pane, or the document; full screen's zoom measured. */
function qsFollow(st, el){
  if(Date.now() - st.userAt < QS_HAND_MS) return;
  const line = el.closest('.qs-line');
  if(!line) return;
  let box = st.root.parentElement;
  while(box && box !== document.body){
    const oy = getComputedStyle(box).overflowY;
    if((oy === 'auto' || oy === 'scroll') && box.scrollHeight > box.clientHeight) break;
    box = box.parentElement;
  }
  if(!box || box === document.body) box = document.scrollingElement || document.documentElement;
  const isDoc = box === document.scrollingElement || box === document.documentElement;
  let top = isDoc ? 0 : box.getBoundingClientRect().top;
  const bottom = isDoc ? window.innerHeight : box.getBoundingClientRect().bottom;
  ['.header', '.ca-screen .page-topbar'].forEach(sel => {
    const h = document.querySelector(sel);
    if(!h || !h.offsetHeight || !/sticky|fixed/.test(getComputedStyle(h).position)) return;
    const r = h.getBoundingClientRect();
    if(r.top <= top + 1 && r.bottom > top) top = r.bottom;
  });
  const bar = st.root.querySelector('.qs-bar');
  if(bar && bar.offsetHeight){
    const r = bar.getBoundingClientRect();
    top = Math.max(top, r.bottom);
  }
  const next = line.nextElementSibling && line.nextElementSibling.classList.contains('qs-words') ? line.nextElementSibling : null;
  const lr = line.getBoundingClientRect(), lowest = next ? next.getBoundingClientRect().bottom : lr.bottom;
  const room = bottom - top;
  let moved = false;
  if(room > 40 && (lr.top < top + 4 || lowest > bottom - 4)){
    const delta = lr.top - (top + room / 3);
    const zoom = isDoc ? 1 : pcBoxZoom(box);   // app/cards.js: its rect over its own (fractional) layout height
    st.selfUntil = Date.now() + 1000;
    box.scrollBy({ top: delta / (zoom > 0 ? zoom : 1), behavior: typeof scrollBehavior === 'function' ? scrollBehavior() : 'auto' });
    moved = true;
  }
  const sheet = st.root.querySelector('.qs-sheet');
  if(sheet && sheet.scrollWidth > sheet.clientWidth){
    const sr = sheet.getBoundingClientRect(), er = el.getBoundingClientRect();
    if(er.left < sr.left + 4 || er.right > sr.right - 4){
      st.selfUntil = Date.now() + 1000;
      sheet.scrollLeft += er.left - (sr.left + sr.width / 3);
      moved = true;
    }
  }
  return moved;
}
/* Stop: the element is let go; the place is kept on the view (data-at) for the next Play (0 after the end). */
function qsStop(){
  songFileCancelWait();                // a quick song waiting for its file never starts by itself after a stop
  if(!qsState) return;
  const st = qsState;
  qsState = null;                      // first, so the frame loop's guard bails
  if(st.raf) cancelAnimationFrame(st.raf);
  if(st.off) st.off();
  let at = 0;
  try { at = st.ended ? 0 : (st.audio.currentTime || 0); } catch(e) {}
  try { st.audio.pause(); st.audio.removeAttribute('src'); st.audio.load(); } catch(e) {}
  const root = st.root;
  if(root && root.isConnected){
    root.dataset.at = String(Math.round(at * 100) / 100);
    qsPaint(root, false);
    qsShowAt(root, at, true);
  }
}
/* A card or fold closing over the view (caStopRoundsIn, app/activities-2.js): only a song playing inside it. */
function qsStopIn(el){
  if(qsState && el && typeof el.contains === 'function' && el.contains(qsState.root)) qsStop();
}
/* ── The controls ── */
function qsToggle(btn){
  const root = qsRootOf(btn);
  if(!root || qsRedraw(root)) return;
  if(qsState && qsState.root === root){ qsStop(); return; }
  if(songFileWaitingFor(root)){ songFileCancelWait(); return; }   // Pause while the song is still loading: no start later
  qsPlay(root);
}
function qsSeekTo(root, sec, mark){
  const st = qsState && qsState.root === root ? qsState : null;
  const dur = Number(root.dataset.dur) || 0;
  const at = Math.max(0, Math.min(dur, Number(sec) || 0));
  if(st){
    try { st.audio.currentTime = at; } catch(e) {}
    st.floor = typeof mark === 'number' ? mark : -1;
    st.floorAt = at;
    st.cur = -2;                       // marked again on the next frame, and followed
    st.userAt = 0;                     // a seek is a request to see the song there
    qsShowAt(root, at, false);
    return;
  }
  root.dataset.at = String(at);
  qsShowAt(root, at, true);
}
function qsBack(btn){
  const root = qsRootOf(btn);
  if(!root || qsRedraw(root)) return;
  let now = Number(root.dataset.at) || 0;
  if(qsState && qsState.root === root){ try { now = qsState.audio.currentTime || 0; } catch(e) {} }
  qsSeekTo(root, now - QS_BACK_SEC);
}
/* The slider: while a finger or the mouse holds it (input, then change on release), the frame loop leaves its
   value alone, so the knob does not jump back under the student's hand. */
function qsSeek(input){
  const root = qsRootOf(input);
  if(!root || qsRedraw(root)) return;
  input.dataset.drag = '1';
  qsSeekTo(root, Number(input.value));
}
function qsSeekDone(input){
  if(input) delete input.dataset.drag;
  const root = qsRootOf(input);
  if(root) qsShowAt(root, qsState && qsState.root === root ? (qsState.audio.currentTime || 0) : Number(root.dataset.at) || 0, !(qsState && qsState.root === root));
}
function qsSetRate(btn){
  const root = qsRootOf(btn);
  const r = Number(btn && btn.dataset.rate);
  if(!root || !qsRates().includes(r)) return;
  root.dataset.rate = String(r);
  root.querySelectorAll('.qs-speed').forEach(b => { const on = Number(b.dataset.rate) === r; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  if(qsState && qsState.root === root) slowestApplyRate(qsState.audio, r);
}
/* A tap on a chord name of a timed sheet: the song from that chord (playing or not). */
function qsChordTap(ev, btn){
  if(ev){ ev.preventDefault(); ev.stopPropagation(); }
  if(typeof hideChordPopup === 'function') hideChordPopup();
  const root = qsRootOf(btn);
  if(!root || qsRedraw(root)) return;
  const a = qsActivity(root);
  const times = a && a.quick.times, i = Number(btn && btn.dataset.i);
  if(!Array.isArray(times) || !bsInt(i) || i < 0 || i >= times.length) return;
  /* A chord timed in the recording's last moments (times may equal its length) starts at the last place a Play keeps
     (R1-2), never back at 0:00. */
  const at = Math.min(times[i], Math.max(0, a.quick.durationSec - QS_END_SEC - 0.05));
  if(qsState && qsState.root === root){ qsSeekTo(root, at, i); return; }
  qsPlay(root, at, i);
}
/* The chord pop-up on a timed sheet: app/chordlinks.js's own pop-up, but its last line says what a tap does here. */
function qsChordHover(btn){
  const chord = btn && btn.dataset.chord;
  if(!chord || !qsHasDiagram(chord) || typeof ensureChordPopup !== 'function' || typeof localChordSvg !== 'function') return;
  const svg = localChordSvg(chord);
  if(!svg) return;
  const popup = ensureChordPopup();
  popup.classList.remove('wide');
  popup.innerHTML = `<div class="chord-popup-name">${escHtml(chord)}</div><div class="chord-popup-svg">${svg}</div><div class="chord-popup-hint">${escHtml(t('qs.tapToPlay'))}</div>`;
  popup.classList.add('visible');
  if(typeof positionChordPopup === 'function') positionChordPopup(popup, btn);
}
