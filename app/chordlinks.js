/* ════════════════════════════════════════════════════════════════════
   app/chordlinks.js — words in the lesson text that open something, and the
   small page helpers that sat after them: the "show the tab" fold
   (toggleTabChoice); chord, string and note names turned into links with a
   hover preview (findStringMatches, findNoteMatches, wrapChordLinksIn,
   wrapAllChordLinks, the chord pop-up); the module dropdown, completion and
   trophy (moduleCompletion, populateModuleDropdown, renderProgressStrip);
   the report-a-problem link and modal (buildReportHref, buildIssueModalHtml);
   scrollBehavior(). It loads right after app/quicksongs.js, which follows
   app/builtsongs.js (which must follow app/snippets.js directly): nothing in
   those three names anything here at load (app/quicksongs.js uses the chord
   pop-up and scrollBehavior() only when a student acts), and every later
   part still loads after it.
   ════════════════════════════════════════════════════════════════════ */

function toggleTabChoice(btn){
  const expanded = btn.classList.toggle('expanded');
  const content = btn.nextElementSibling;
  if (content && content.classList.contains('tab-choice-content')){
    content.classList.toggle('expanded', expanded);
  }
}

/* String reference patterns:
   - "low E" / "high E" (case-insensitive on low/high, captures both as one unit)
   - A letter or list of letters followed by "string"/"strings", e.g.
     "E string", "E and A strings", "E, A, and D strings"
   Letters E/A/D/G/B are case-sensitive (uppercase) to match how
   teachers write them in the modules. */
const STR_SEP = '(?:\\s*(?:,|&|\\band\\b|\\bor\\b)\\s*)+';
const STRING_PHRASE_RE_SRC = '\\b[EADGB](?:' + STR_SEP + '[EADGB])*(?:\\s+|-)strings?\\b';
const LOWHIGH_E_RE_SRC = '\\b(low|high)\\s+E\\b';
/* Standard tuning notation "E A D G B e" — six string names in order with
   lowercase e for the high E. Separators can be spaces, commas, or "·". */
const TUNING_SEP = '[\\s·,]+';
const TUNING_RE_SRC = '\\bE' + TUNING_SEP + 'A' + TUNING_SEP + 'D' + TUNING_SEP + 'G' + TUNING_SEP + 'B' + TUNING_SEP + 'e\\b';
const TUNING_LETTER_KIND = { E:'lowE', A:'A', D:'D', G:'G', B:'B', e:'highE' };

function findStringMatches(text){
  const matches = [];
  let m;

  const re1 = new RegExp(LOWHIGH_E_RE_SRC, 'gi');
  while ((m = re1.exec(text)) !== null) {
    const kind = m[1].toLowerCase() === 'low' ? 'lowE' : 'highE';
    matches.push({ start: m.index, end: m.index + m[0].length, kind });
  }

  const re2 = new RegExp(STRING_PHRASE_RE_SRC, 'gi');
  while ((m = re2.exec(text)) !== null) {
    const phraseStart = m.index;
    const phrase = m[0];
    const letterRe = /[EADGB]/g; // case-sensitive — only uppercase
    let lm;
    while ((lm = letterRe.exec(phrase)) !== null) {
      const letter = lm[0];
      const absStart = phraseStart + lm.index;
      /* Skip if already covered by a "low E" / "high E" phrase */
      if (matches.some(x => x.start <= absStart && absStart < x.end)) continue;
      const kind = letter === 'E' ? 'lowE' : letter; // ambiguous "E string" defaults to low E
      matches.push({ start: absStart, end: absStart + 1, kind });
    }
  }

  const re3 = new RegExp(TUNING_RE_SRC, 'g');
  while ((m = re3.exec(text)) !== null) {
    const phraseStart = m.index;
    const phrase = m[0];
    const letterRe = /[EADGBe]/g;
    let lm;
    while ((lm = letterRe.exec(phrase)) !== null) {
      const absStart = phraseStart + lm.index;
      if (matches.some(x => x.start <= absStart && absStart < x.end)) continue;
      matches.push({ start: absStart, end: absStart + 1, kind: TUNING_LETTER_KIND[lm[0]] });
    }
  }

  matches.sort((a,b) => a.start - b.start);
  const dedup = [];
  let lastEnd = -1;
  matches.forEach(x => {
    if (x.start >= lastEnd) { dedup.push(x); lastEnd = x.end; }
  });
  return dedup;
}

/* Longest names first so the alternation matches them before the 1-char names */
const CHORD_NAMES = ['F#m','C#m','Em','Am','Dm','Bm','B7','A5','E5','G5','D5','C5','C','G','D','A','E','F'];
const CHORD_RE = new RegExp('(^|[^A-Za-z0-9#])(' + CHORD_NAMES.join('|') + ')(?![A-Za-z0-9#])(?![ -][Ss]hape)(?![ -][Mm]inor)(?![ -][Pp]entatonic)(?![ -][Ss]cale)(?![ -][Mm]ajor[ -](?:pentatonic|scale))', 'g');
// lowercase chord name → canonical CHORD_NAMES spelling, for matching typed search queries like "g c d"
const CHORD_NAME_LOOKUP = new Map(CHORD_NAMES.map(c => [c.toLowerCase(), c]));
const CHORD_SKIP_TAGS = new Set(['A','BUTTON','SCRIPT','STYLE','TEXTAREA','INPUT','LABEL','SELECT']);
const CHORD_SKIP_CLASSES = ['skill-badge','chord-link','string-link','note-link','rp-trigger','chord-box-label','chord-diagrams','step-resp-mc-opt','tab','nolink'];

/* Natural-note fret positions on each string (frets 0–12). Used to
   auto-map sequences like "E · F · G · A · B · C · D · E" to single-note
   popups, with each letter landing on its actual fret on the contextual
   string. Positions are listed low→high so a walking sequence picks the
   next available fret above the previous one. */
const STRING_NOTE_FRETS = {
  lowE:  { E:[0,12], F:[1], G:[3], A:[5], B:[7], C:[8], D:[10] },
  A:     { A:[0,12], B:[2], C:[3], D:[5], E:[7], F:[8], G:[10] },
  D:     { D:[0,12], E:[2], F:[3], G:[5], A:[7], B:[9], C:[10] },
  G:     { G:[0,12], A:[2], B:[4], C:[5], D:[7], E:[9], F:[10] },
  B:     { B:[0,12], C:[1], D:[3], E:[5], F:[6], G:[8], A:[10] },
  highE: { E:[0,12], F:[1], G:[3], A:[5], B:[7], C:[8], D:[10] }
};

/* Sequence of 3+ standalone natural-note letters joined by " · " (middle dot).
   The lookarounds keep "G · Down-up" or chord names like "Am" from matching.
   The leading boundary is a CAPTURED character rather than a lookbehind
   (group 1, exactly as CHORD_RE does it): regex lookbehind is a parse error
   in Safari before 16.4, and a parse error in this file takes the whole app
   down on an older iPhone — including the error banner meant to explain it.
   Callers skip past m[1] and read the sequence from m[2]. */
const NOTE_SEQ_RE = /(^|[^A-Za-z0-9])([A-G](?:\s*[·•]\s*[A-G](?![A-Za-z0-9])){2,})/g;
function findNoteSequenceMatches(text, stringMatches){
  const out = [];
  const re = new RegExp(NOTE_SEQ_RE.source, 'g');
  let m;
  while ((m = re.exec(text)) !== null) {
    const seq = m[2];
    const seqStart = m.index + m[1].length;
    const ctx = stringMatches
      .filter(s => s.end <= seqStart)
      .sort((a, b) => b.end - a.end)[0];
    if (!ctx) continue;
    const fretMap = STRING_NOTE_FRETS[ctx.kind];
    if (!fretMap) continue;
    let lastFret = -1;
    const letterRe = /[A-G]/g;
    let lm;
    while ((lm = letterRe.exec(seq)) !== null) {
      const letter = lm[0];
      const positions = fretMap[letter];
      if (!positions) continue;
      const fret = positions.find(p => p > lastFret);
      if (fret === undefined) continue;
      out.push({
        start: seqStart + lm.index,
        end:   seqStart + lm.index + 1,
        kind:  ctx.kind,
        fret,
        note:  letter
      });
      lastFret = fret;
    }
  }
  return out;
}

/* Single-note references: "1st fret (F)", "5th fret (A)", "open (E)" etc.
   The letter inside parens is the NOTE — not a chord. We use the most
   recent string reference earlier in the same text as the string context. */
const NOTE_CTX_RE = /\b(?:(\d+)(?:st|nd|rd|th)?\s+fret|(open))\s*\(\s*([A-G][#b]?)\s*\)/gi;
function findNoteMatches(text, stringMatches){
  const out = [];
  const re = new RegExp(NOTE_CTX_RE.source, 'gi');
  let m;
  while ((m = re.exec(text)) !== null) {
    const fret = m[2] ? 0 : parseInt(m[1], 10);
    const note = m[3];
    /* Wrap just the note letter inside the parens, not the whole "Nth fret" phrase */
    const innerStart = m.index + m[0].indexOf(note, m[0].lastIndexOf('('));
    const innerEnd = innerStart + note.length;
    /* Find most recent string reference ending before this match */
    const ctx = stringMatches
      .filter(s => s.end <= m.index)
      .sort((a, b) => b.end - a.end)[0];
    if (!ctx) {
      /* No string context — still record so chord-detection skips this letter,
         but mark kind=null so we render plain text rather than the wrong chord. */
      out.push({ start: innerStart, end: innerEnd, kind: null, fret, note });
    } else {
      out.push({ start: innerStart, end: innerEnd, kind: ctx.kind, fret, note });
    }
  }
  return out;
}

/* Distinguish the grammatical article "A" ("A guitar…", "A hard strum…")
   from the chord/note A. The indefinite article only capitalises at the
   START of a sentence and is always followed by a lowercase word, whereas
   musical "A" refs sit mid-sentence ("switch to A in time", "F · G · A
   roots", "the A blues scale", "→A"). We keep "A major" linked since that's
   a real chord. */
function isIndefiniteArticleA(text, start, end){
  const after = text.slice(end).match(/^\s+([a-z]+)/);
  if (!after) return false;                 // followed by punctuation/capital/arrow → chord
  if (/^maj(or)?$/.test(after[1])) return false;  // "A major" is a chord, keep it
  const before = text.slice(0, start).replace(/\s+$/, '');
  return before === '' || /[.!?:;]$/.test(before);  // only at a sentence boundary
}

/* A strum pattern written in letters ("D · D U · U D U", "D-DU-UDU"): D is a down-strum there, not the D chord
   (2026-12-30; Module 4 Set 2's folk strum linked every D to the chord). A run of D / U letters joined by spaces, dots or
   hyphens counts only when it holds a U: "D · D" alone could be two bars of D, so its links stay. Like CHORD_RE, the
   leading boundary is a captured character (no lookbehind). checks.mjs 1by runs this over every set. */
const STRUM_LETTERS_RE = /(^|[^A-Za-z0-9#])([DU]+(?:[\s·•–-]+[DU]+)*)(?![A-Za-z0-9#])/g;
function findStrumLetterRuns(text){
  const out = [];
  const re = new RegExp(STRUM_LETTERS_RE.source, 'g');
  let m;
  while ((m = re.exec(text)) !== null) {
    const start = m.index + m[1].length;
    if (m[2].includes('U')) out.push({ start, end: start + m[2].length });
  }
  return out;
}

/* Power-chord names open no pop-up where the lesson teaches the TWO-finger
   shape. The chord library draws power chords with
   three fingers (guitar-diagrams.js), but Module 3 Set 1 and Module 9's
   power-chord re-test teach the two-finger shape and draw it in their own
   chord boxes, so a pop-up would contradict the step beside it. A whole set,
   or one skill: every step that checks it (data-skills holds the skill
   numbers, `-sN`) and its checklist row. Only the power-chord names lose the
   link — string and note links stay. checks.mjs 1by renders these. */
const POWER_CHORD_NO_POPUP = { sets: ['m3w1'], skills: ['m9w0-s4'] };
const POWER_CHORD_NAME_RE = /^[A-G][#b]?5$/;
function powerChordLinksOff(rootEl){
  if (!rootEl || !rootEl.closest) return false;
  const panel = rootEl.closest('.week-panel');
  const setId = panel && panel.dataset ? panel.dataset.id : '';
  if (!setId) return false;
  if (POWER_CHORD_NO_POPUP.sets.includes(setId)) return true;
  const step = rootEl.closest('.step[data-skills]');
  if (step && String(step.dataset.skills).split(',').some(n => POWER_CHORD_NO_POPUP.skills.includes(`${setId}-s${n.trim()}`))) return true;
  const row = rootEl.closest('.skill-row[data-sid]');
  return !!(row && POWER_CHORD_NO_POPUP.skills.includes(row.dataset.sid));
}

function wrapChordLinksIn(rootEl){
  if (!rootEl) return;
  /* Module 7 (barre chords): each step already shows accurate inline chord
     diagrams, and the shared chord library renders OPEN shapes that don't match
     the barre lesson — so skip all auto-link pop-ups inside Module 7 panels. */
  if (rootEl.closest && rootEl.closest('.week-panel[data-module="7"]')) return;
  const noPowerLinks = powerChordLinksOff(rootEl);
  const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, {
    acceptNode(node){
      if (!node.nodeValue || !/[A-G]/.test(node.nodeValue)) return NodeFilter.FILTER_REJECT;
      let p = node.parentNode;
      while (p && p !== rootEl) {
        if (CHORD_SKIP_TAGS.has(p.tagName)) return NodeFilter.FILTER_REJECT;
        if (p.classList && CHORD_SKIP_CLASSES.some(c => p.classList.contains(c))) return NodeFilter.FILTER_REJECT;
        p = p.parentNode;
      }
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  const textNodes = [];
  let n;
  while ((n = walker.nextNode())) textNodes.push(n);

  textNodes.forEach(node => {
    const text = node.nodeValue;

    /* String references first — they take priority over chord matches */
    const stringMatches = findStringMatches(text);

    /* Note references — "1st fret (F)", "open (E)" with string context */
    const noteMatches = findNoteMatches(text, stringMatches);

    /* Bare note sequences — "E · F · G · A · B · C · D · E" with string context */
    const noteSeqMatches = findNoteSequenceMatches(text, stringMatches);
    noteSeqMatches.forEach(x => noteMatches.push(x));

    /* Chord matches — skip any that overlap a string or note match, or a D that means a down-strum */
    const strumRuns = findStrumLetterRuns(text);
    const chordMatches = [];
    const re = new RegExp(CHORD_RE.source, 'g');
    let m;
    while ((m = re.exec(text)) !== null) {
      const prefix = m[1], chord = m[2];
      const start = m.index + prefix.length;
      const end = start + chord.length;
      if (stringMatches.some(s => s.start < end && start < s.end)) continue;
      if (noteMatches.some(s => s.start < end && start < s.end)) continue;
      if (chord === 'D' && strumRuns.some(s => s.start < end && start < s.end)) continue;
      if (chord === 'A' && isIndefiniteArticleA(text, start, end)) continue;
      if (noPowerLinks && POWER_CHORD_NAME_RE.test(chord)) continue;   // plain text — see POWER_CHORD_NO_POPUP
      chordMatches.push({ start, end, chord });
    }

    if (!stringMatches.length && !chordMatches.length && !noteMatches.length) return;

    const all = [
      ...stringMatches.map(x => ({ start:x.start, end:x.end, type:'string', kind:x.kind })),
      ...noteMatches.filter(x => x.kind).map(x => ({ start:x.start, end:x.end, type:'note', kind:x.kind, fret:x.fret, note:x.note })),
      ...chordMatches.map(x => ({ start:x.start, end:x.end, type:'chord',  chord:x.chord }))
    ].sort((a,b) => a.start - b.start);

    const frag = document.createDocumentFragment();
    let cursor = 0;
    all.forEach(item => {
      if (item.start > cursor) frag.appendChild(document.createTextNode(text.slice(cursor, item.start)));
      const span = document.createElement('span');
      if (item.type === 'string') {
        span.className = 'string-link';
        span.dataset.string = item.kind;
        span.textContent = text.slice(item.start, item.end);
        span.addEventListener('click', onStringLinkClick);
        span.addEventListener('mouseenter', onStringLinkHover);
        span.addEventListener('mouseleave', hideChordPopup);
      } else if (item.type === 'note') {
        span.className = 'note-link';
        span.dataset.string = item.kind;
        span.dataset.fret = String(item.fret);
        span.dataset.note = item.note;
        span.textContent = text.slice(item.start, item.end);
        span.addEventListener('click', onNoteLinkClick);
        span.addEventListener('mouseenter', onNoteLinkHover);
        span.addEventListener('mouseleave', hideChordPopup);
      } else {
        span.className = 'chord-link';
        span.dataset.chord = item.chord;
        span.textContent = item.chord;
        span.addEventListener('click', onChordLinkClick);
        span.addEventListener('mouseenter', onChordLinkHover);
        span.addEventListener('mouseleave', hideChordPopup);
      }
      frag.appendChild(span);
      cursor = item.end;
    });
    if (cursor < text.length) frag.appendChild(document.createTextNode(text.slice(cursor)));
    node.parentNode.replaceChild(frag, node);
  });
}

function onChordLinkClick(e){
  e.preventDefault(); e.stopPropagation();
  const chord = this.dataset.chord;
  if (!chord) return;
  hideChordPopup();
  /* For chord type, the 2nd arg carries the chord NAME (loadPanel renders it locally) */
  loadPanel('chord', chord, chord, t('popup.chordDiagram'));
}

/* Floating hover preview — one shared popup element reused for every link */
let chordPopupEl = null;
function ensureChordPopup(){
  if (chordPopupEl) return chordPopupEl;
  chordPopupEl = document.createElement('div');
  chordPopupEl.className = 'chord-popup';
  document.body.appendChild(chordPopupEl);
  return chordPopupEl;
}
function positionChordPopup(popup, linkEl){
  const rect = linkEl.getBoundingClientRect();
  const popW = popup.offsetWidth || 220;
  const popH = popup.offsetHeight || 220;
  let left = rect.left + window.scrollX + (rect.width / 2) - (popW / 2);
  let top  = rect.bottom + window.scrollY + 6;
  left = Math.max(8, Math.min(left, window.scrollX + window.innerWidth - popW - 8));
  /* Flip above the link if there isn't room below */
  if (rect.bottom + popH + 12 > window.innerHeight) {
    top = rect.top + window.scrollY - popH - 6;
  }
  popup.style.left = left + 'px';
  popup.style.top  = top  + 'px';
}
function onChordLinkHover(){
  const chord = this.dataset.chord;
  if (!chord) return;
  const popup = ensureChordPopup();
  const svg = localChordSvg(chord);
  if (!svg) return;
  popup.classList.remove('wide');
  popup.innerHTML = `<div class="chord-popup-name">${chord}</div><div class="chord-popup-svg">${svg}</div><div class="chord-popup-hint">${escHtml(t('popup.clickToOpen'))}</div>`;
  popup.classList.add('visible');
  positionChordPopup(popup, this);
}
function onStringLinkClick(e){
  e.preventDefault(); e.stopPropagation();
  const kind = this.dataset.string;
  if (!kind) return;
  hideChordPopup();
  const label = STRING_LABELS[kind] || kind;
  loadPanel('string', kind, label, t('popup.openString'));
}
function onStringLinkHover(){
  const kind = this.dataset.string;
  if (!kind) return;
  const popup = ensureChordPopup();
  const svg = localStringFretboardSvg(kind);
  if (!svg) return;
  const label = STRING_LABELS[kind] || kind;
  popup.classList.add('wide');
  popup.innerHTML = `<div class="chord-popup-name">${label}</div><div class="chord-popup-svg">${svg}</div><div class="chord-popup-hint">${escHtml(t('popup.clickToOpen'))}</div>`;
  popup.classList.add('visible');
  positionChordPopup(popup, this);
}
function onNoteLinkClick(e){
  e.preventDefault(); e.stopPropagation();
  const kind = this.dataset.string;
  const fret = Number(this.dataset.fret);
  const note = this.dataset.note;
  if (!kind || isNaN(fret) || !note) return;
  hideChordPopup();
  const label = noteFullLabel(note, fret, kind);
  /* Encode payload in the URL slot as "kind|fret|note" */
  loadPanel('note', `${kind}|${fret}|${note}`, label, t('popup.singleNote'));
}
function onNoteLinkHover(){
  const kind = this.dataset.string;
  const fret = Number(this.dataset.fret);
  const note = this.dataset.note;
  if (!kind || isNaN(fret) || !note) return;
  const popup = ensureChordPopup();
  const svg = localNoteSvg(kind, fret, note);
  if (!svg) return;
  const hint = noteFullLabel(note, fret, kind);
  popup.classList.add('wide');
  popup.innerHTML = `<div class="chord-popup-name">${note}</div><div class="chord-popup-svg">${svg}</div><div class="chord-popup-hint">${escHtml(hint)} · ${escHtml(t('popup.clickToOpen'))}</div>`;
  popup.classList.add('visible');
  positionChordPopup(popup, this);
}
function hideChordPopup(){
  if (chordPopupEl) chordPopupEl.classList.remove('visible');
}
/* Hide popup if user scrolls or resizes */
window.addEventListener('scroll', hideChordPopup, true);
window.addEventListener('resize', hideChordPopup);

function wrapAllChordLinks(){
  /* Step text + per-step hints (single line and bulleted) */
  document.querySelectorAll('.dp .step .st-text').forEach(wrapChordLinksIn);
  /* The got-it copy beside Mark done on a two-column step (Look 1, Part 4):
     its chord names are links like the text's own line it copies. */
  document.querySelectorAll('.dp .step .step-done-gotit').forEach(wrapChordLinksIn);
  document.querySelectorAll('.dp .step .sh').forEach(wrapChordLinksIn);
  document.querySelectorAll('.dp .step .sh-list li').forEach(wrapChordLinksIn);
  /* Step-response prompts (the question text above MC/short-answer inputs) */
  document.querySelectorAll('.dp .step .step-resp-prompt').forEach(wrapChordLinksIn);
  /* Objectives at the top of each set */
  document.querySelectorAll('.obj-card .obj-main, .obj-card .obj-sub, .obj-card .obj-set-sub, .obj-card .obj-skill-item, .set-about .obj-skill-item').forEach(wrapChordLinksIn);
  /* Song list — names and meta lines often mention chords ("uses G and C") */
  document.querySelectorAll('.song-row .sname, .song-row .smeta').forEach(wrapChordLinksIn);
  /* Skills checklist — skill labels and helper text */
  document.querySelectorAll('.skill-row .sk-label, .skill-row .sk-helper').forEach(wrapChordLinksIn);
  /* Mid-module review — self-rated skill text and "play it" prompt */
  document.querySelectorAll('.mr-skill-text, .mr-play-prompt').forEach(wrapChordLinksIn);
}

// Per-module completion from the student's own progress, derived from the
// manifest (skillCount + skillIdRe) so it needs NO module data file loaded.
// state: 'none' (untouched) · 'partial' (some got-it) · 'complete' (all got-it).
function moduleCompletion(m){
  const total = m.skillCount || 0;
  if(!total) return { done:0, total:0, state:'none' };
  const re = m._skillRe || (m._skillRe = new RegExp(m.skillIdRe));
  let done = 0;
  for(const k in progress){ if(progress[k]==='gotit' && re.test(k)) done++; }
  if(done > total) done = total;
  const state = done===0 ? 'none' : (done>=total ? 'complete' : 'partial');
  return { done, total, state };
}

function populateModuleDropdown(){
  // Built from the lightweight manifest so we don't need every module's data
  // file loaded just to list the modules. Each option carries the student's
  // done count; a ✓ appears only once every skill in the module is got-it.
  // Untouched modules show just their name (no 0/N) — matches the "clean until
  // started" treatment on the set pills and progress strip.
  const sel = document.getElementById('module-select');
  const keep = sel.value;
  sel.innerHTML='';
  MODULE_MANIFEST.forEach(m=>{
    const opt = document.createElement('option');
    opt.value = m.num;
    const { done, total, state } = moduleCompletion(m);
    /* State goes in FRONT of the name: the select is ~200px wide, so a ✓ or
       🔒 riding at the END of "Module 5 — Major / Minor / Blues Pentatonic
       Scales" would be cut off and invisible in the closed control. "3/9"
       stays a tail — it only ever matters once the list is open. */
    let head = '';
    let tail = '';
    if(isModuleGateLocked(m.num)) head = '🔒 ';
    else if(state==='complete') head = '✓ ';
    if(state==='partial') tail = ` · ${done}/${total}`;
    else if(state==='complete') tail = ` · ${total}/${total}`;
    opt.textContent = `${head}${t('nav.module')} ${m.num} — ${tf(m,'name')}${tail}`;
    sel.appendChild(opt);
  });
  if(keep) sel.value = keep;
}

let _moduleStripStates = {};   // num -> last seen state, to catch the just-completed moment
function celebrateModuleComplete(seg){
  flashClass(seg, 'celebrate', 1300);
  if(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = seg.getBoundingClientRect();
  ['\u{1F3B8}','\u{1F3B5}','\u2B50','\u{1F3B6}','\u{1F3B5}','\u2728'].forEach((ch, i)=>{
    const el = document.createElement('span');
    el.className = 'celebrate-particle';
    el.textContent = ch;
    el.style.left = (r.left + r.width/2 - 9 + (i - 2.5) * 14) + 'px';
    el.style.top = (r.top - 4) + 'px';
    el.style.animationDelay = (i * 60) + 'ms';
    document.body.appendChild(el);
    setTimeout(()=>el.remove(), 1900);
  });
}
/* The 8-segment module strip is gone (the Set pills live in its rail slot
   now), but this still drives the 🏆 module-complete badge — and throws the
   confetti from it the moment the current module flips to complete. */
function renderProgressStrip(){
  let currentInfo = null;
  const firstRender = Object.keys(_moduleStripStates).length === 0;
  MODULE_MANIFEST.forEach(m=>{
    const { done, total, state } = moduleCompletion(m);
    if(m.num===lastModuleNum) currentInfo = { done, total, state, num: m.num };
    // Celebrate the moment the CURRENT module flips to complete (never on first
    // paint — returning students shouldn't get confetti for last month's work).
    if(!firstRender && state==='complete' && _moduleStripStates[m.num] && _moduleStripStates[m.num] !== 'complete'
       && m.num===lastModuleNum){
      const goal = document.getElementById('rail-module-goal');
      if(goal) celebrateModuleComplete(goal);
    }
    _moduleStripStates[m.num] = state;
  });
  const goalEl = document.getElementById('rail-module-goal');
  if(goalEl){
    const earned = !!(currentInfo && currentInfo.state === 'complete');
    goalEl.classList.toggle('earned', earned);
    goalEl.title = earned
      ? t('nav.moduleComplete', { n: currentInfo.num })
      : t('nav.moduleGoalTitle');
  }
  // Rail module progress bar — same "clean until started" rule as the pills:
  // hidden until the first skill in the module is marked got-it.
  const prog = document.getElementById('rail-mod-prog');
  if(prog){
    const show = !!(currentInfo && currentInfo.total > 0 && currentInfo.done > 0);
    prog.hidden = !show;
    if(show){
      const fill = document.getElementById('rmp-fill');
      const lbl  = document.getElementById('rmp-lbl');
      if(fill) fill.style.width = Math.round(currentInfo.done / currentInfo.total * 100) + '%';
      if(lbl)  lbl.textContent = `${currentInfo.done}/${currentInfo.total}`;
      prog.setAttribute('aria-valuemax', String(currentInfo.total));
      prog.setAttribute('aria-valuenow', String(currentInfo.done));
      prog.setAttribute('aria-valuetext', t('nav.moduleProgValue', { done: currentInfo.done, total: currentInfo.total }));
    }
  }
}

// Footer "Report a problem" — build the mailto at click time so the body carries
// wherever the student currently is (module + set). Returns true so the <a>'s
// default action opens the student's mail client with it prefilled.
function currentReportContext(){
  const m = MODULE_MANIFEST.find(x=>x.num===lastModuleNum);
  let loc = m ? `${t('nav.module')} ${m.num} — ${tf(m,'name')}` : `${t('nav.module')} ${lastModuleNum||1}`;
  if(lastSetId && String(lastSetId).startsWith('mr')){
    loc += `, ${t('nav.moduleReview')}`;
  } else {
    const w = SETS.find(s=>s.id===lastSetId);
    if(w) loc += `, ${tSetLabel(w.label)}`;   // module name already carries the topic
  }
  return loc;
}
function buildReportHref(a){
  const subject = t('report.subject');
  const body = currentReportContext() + ':\n\n';
  a.href = 'mailto:jhoffman@seq.org?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
  return true;
}
// The rail's "Report a problem" link opens an in-site form that writes to Firestore
// (issueReports collection), but falls back to the mailto link above whenever
// a Firestore write isn't possible: Firebase failed to load, or the student is the dev-bypass user
// (whose uid Firestore rules reject, same convention as progress saves).
function handleReportClick(a){
  if(firebaseReady && currentUser && !isLookOnlyUser()){
    openIssueModal();
    return false;
  }
  return buildReportHref(a);
}
function buildIssueModalHtml(){
  return `<div class="daily5-head"><h3 style="font:inherit;margin:0">${t('btn.reportProblem')}</h3><button type="button" class="tp-close" onclick="closeIssueModal()" aria-label="${escAttr(t('issue.closeAria'))}">&#x2715;</button></div>
    <p class="coach-tip">${escHtml(t('issue.contextLabel',{loc:currentReportContext()}))}</p>
    <!-- 4000 is the ceiling firestore.rules puts on message.size(); without it
         a long paste is rejected on write and the student only sees the
         generic issue.failed. -->
    <textarea id="issue-text" class="reflection-ta" placeholder="${escAttr(t('issue.placeholder'))}" rows="5" maxlength="4000"></textarea>
    <div class="issue-status" id="issue-status" aria-live="polite"></div>
    <div class="issue-actions">
      <button type="button" class="panel-next-btn" id="issue-submit-btn" onclick="submitIssueReport()">${t('issue.submit')}</button>
    </div>`;
}
/* Smooth scrolling is motion, and the CSS `prefers-reduced-motion` blanket
   in styles.css cannot reach a scroll the code starts itself. Every
   scrollIntoView on the site goes through this, so "reduce motion" in the OS
   means an instant jump rather than a slide. (coach.js reads this too; the
   one call on the Journey pages inlines the same check, because those pages
   don't load app.js.) */
function scrollBehavior(){
  return (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'auto' : 'smooth';
}

