/* ══ CARD VIEWS — one practice card, the song as chords, tab or lyrics ══
   A song's other ways of showing it are its views, not separate cards (Sweet Child's ca-45, its lyric sheet, was retired into ca-33's Lyrics view, 2026-12-13). A card with
   `card.otherViews` (class-activities.js, CARD note; checks.mjs 1er) gets a Chords / Tab / Lyrics switch in the row
   of the card's other switches. Everything else on the card stays as it is when the view changes: the track, the
   speed, Guitar, the Metronome, the section buttons, Loop this part, Build up speed, full screen, and the place in
   the song.
     THE VIEWS   A view's name says what it draws: `tab` note by note, `chords` the chord grid (CHORD GRID,
                 app/cards.js), `lyrics` the PDF sheet (LYRIC SHEET, app/cards-sheet.js). The card's own view is its kind today
                 (caCardViewOwn); `otherViews` lists the others with what each needs. A card with a lyrics view OPENS on it
                 (caCardViewDefault), any other card on its own view. A view is a
                 VIRTUAL CARD (caCardViewCard): the card with its display fields (VIEW_FIELDS) swapped for the
                 view's. Its sections are the card's own, section for section (label, fromBar, bars, reps; 1er), so
                 pcLayout gives the same window and pcLocate the same section, lap and beat at every moment.
     THE CHOICE  Kept for the page only (caCardViewModes, { id: view }): a press holds while the page is open (the
                 other switches redraw the card and keep it), and every page load opens the card on the view it opens
                 on (above). Jonathan, 2026-12-11: the Lyrics/Chords view should be "automatically selected"; until
                 then the choice was remembered per card on the device (localStorage.caCardViews, now ignored).
                 Never written to progress/{uid} or any store.
     THE NAMES   The switch reads Lyrics/Chords, then Tab (Jonathan, 2026-12-11: "it should say 'tab' not 'chords'.
                 the 'lyrics' should actually say 'Lyrics/Chords' and be on the left"). The chord grid is the "Tab";
                 on the four cards that also have a Tab view of every strum (ca-29, ca-30, ca-32, ca-33) the grid
                 is "Chord tab" so the two stay apart (caCardViewLabel).
     THE SWITCH  caView() (app/activities.js) lays the chosen view over the card, so every reader (the player, the
                 sheet, the console) sees it. A press does NOT redraw the page or stop the song (the other switches
                 do: they change the track or the notes). caSetCardView swaps three things in place from a fresh
                 caCardBodyHtml(): the switch, the directions line and the view (.pc-tab or .pc-sheet). The .pc
                 element stays, and with it the speed control, Guitar, the Metronome and the Loop / Build flags. A
                 playing card (pcState) gets the new layout and forgets what it last painted, so the next frame
                 lights the same beat in the new view; its audio elements are not touched (no reload, no seek). A
                 lyric sheet draws when its PDF is read (pcSheetScan), then marks where the song is. After a
                 press into Chords or Tab the card's top comes back on screen (caCardViewReveal).
     RECORDINGS  A card with the Jimi Hendrix /
                 Neil Young switch (recordingVersions, caView) has views too: each RECORDING has its own, because
                 each has its own sections. The card's otherViews are its own recording's (Jimi: Tab, Lyrics); a
                 version's card.otherViews are that recording's (Neil: Tab, his own power chords; no lyric sheet
                 follows his form), never inherited from the card. caCardViewHost is the card of the recording
                 shown, with its views; everything below reads it, so the switch offers only what that recording
                 has. A recording press keeps the stored view where the new recording has it, else the one
                 that recording opens on (caCardViewsFollowRecording). The two rows of buttons sit on one line, each with its visible name
                 (CSS .ca-switch-label), under the card's Chords row (ca-29: THE CHORDS ROW, app/activities.js). Never
                 with the key / bass versions, nor with a power map (1er).
     THE PARTS   A song can be played as more than one guitar PART (Jonathan, 2026-12-12, Just Like Heaven ca-90:
                 "a rhythm part and the lead part", "a switch to move between the two", "an advanced rhythm part as
                 well"). Each other part is a view too (CA_CARD_PART_VIEWS: `advanced`, `lead`), drawn as tab note by
                 note over the card's own sections, so a press keeps the song playing like any view. The card's own
                 view and its Lyrics view are the RHYTHM part. The switch then has two rows on one line, under the
                 card's Chords row: "Part" (Rhythm, Advanced rhythm, Lead) and, in Rhythm only, "Show the song as"
                 (Lyrics/Chords, Tab). The Rhythm button goes back to the rhythm view last shown on this page
                 (caCardRhythmModes), else the one the card opens on. A part is written as played, so caView takes it
                 from the card as written, never renamed by the Full / Power switch, and the Chords row is hidden
                 while a part shows (CSS .ca-part-switch[data-part]).
   Built songs (app/builtsongs.js) hold no tab. One with a chord sheet (song.sheet) gets
   otherViews.lyrics: its pdf in the private song-file store ('private:<id>'), read loose (sheetRead 'loose',
   pcSheetAlign in app/cards-sheet.js), one column unless the doc says two. Its own view is Chords; it opens on
   Lyrics. */
const CA_CARD_VIEW_NAMES = ['advanced', 'lead', 'lyrics', 'chords', 'tab'];   // the switch's order: the parts first, as their row comes first (THE PARTS); then Lyrics/Chords on the left (THE NAMES)
const CA_CARD_PART_VIEWS = ['advanced', 'lead'];   // the views that are another guitar part (THE PARTS)
function caCardViewIsPart(n){ return CA_CARD_PART_VIEWS.includes(n); }
// A view's button name (THE NAMES): the chord grid is the Tab, or the Chord tab beside a Tab of every strum; a part its own name.
function caCardViewLabel(list, n){
  return n === 'advanced' ? 'ca.viewAdvanced' : n === 'lead' ? 'ca.viewLead' : n === 'lyrics' ? 'ca.viewLyrics' : n === 'tab' ? 'ca.viewTab' : list.includes('tab') ? 'ca.viewChordTab' : 'ca.viewTab';
}
// The fields that say what a card DRAWS (not how it plays): a view replaces exactly these.
const CA_CARD_VIEW_FIELDS = ['caption', 'caption_es', 'sections', 'chordGrid', 'everyStrum', 'restWord', 'counts', 'sheet', 'sheetChords', 'sheetColumns', 'sheetNamedAgain', 'sheetRead'];
let caCardViewModes = {};   // THE CHOICE: this page only
let caCardRhythmModes = {};   // THE PARTS: the rhythm view last shown, { id: view }, for the Rhythm button (this page only)
function caCardViewOwn(card){ return card && card.sheet ? 'lyrics' : card && card.chordGrid ? 'chords' : 'tab'; }
// The card the views belong to: the recording shown, with that recording's own views (RECORDINGS), else the card.
function caCardViewHost(a){
  if(!a || !a.card) return null;
  const rec = typeof caRecordingMode === 'function' ? caRecordingMode(a) : null;
  const rv = rec && rec !== a.recording && a.recordingVersions ? a.recordingVersions[rec] : null;
  return rv ? { ...a.card, ...(rv.card || {}), otherViews: rv.card ? rv.card.otherViews : undefined } : a.card;
}
function caHasCardViews(a){
  const c = a && a.view === 'card' ? caCardViewHost(a) : null;
  return !!(c && c.otherViews && typeof c.otherViews === 'object' && Object.keys(c.otherViews).length);
}
// The views the switch offers, in its order: the card's own and every other view it lists.
function caCardViewList(a){
  if(!caHasCardViews(a)) return [];
  const host = caCardViewHost(a), own = caCardViewOwn(host);
  return CA_CARD_VIEW_NAMES.filter(n => n === own || Object.prototype.hasOwnProperty.call(host.otherViews, n));
}
// The view a card opens on: its lyric sheet when it has one, else its own. Its own too on a
// page that did not get app/cards-sheet.js, which cannot draw a sheet.
function caCardViewDefault(a){
  return caCardViewList(a).includes('lyrics') && typeof pcSheetHtml === 'function' ? 'lyrics' : caCardViewOwn(caCardViewHost(a));
}
// The view to draw: the stored choice when this card has it, else the one it opens on.
function caCardViewMode(a){
  const list = caCardViewList(a);
  if(!list.length) return null;
  const v = caCardViewModes[a.id];
  return list.includes(v) ? v : caCardViewDefault(a);
}
// The view caView() lays over the card, or null for the card's own (nothing to do).
function caCardViewPick(a){
  const v = caCardViewMode(a);
  return v && v !== caCardViewOwn(caCardViewHost(a)) ? v : null;
}
// The card as `name` draws it: its display fields dropped, the view's put in (chordGrid on for chords).
function caCardViewCard(card, name){
  const v = card.otherViews[name] || {};
  const out = {};
  Object.keys(card).forEach(k => { if(!CA_CARD_VIEW_FIELDS.includes(k)) out[k] = card[k]; });
  CA_CARD_VIEW_FIELDS.forEach(k => { if(k in v) out[k] = v[k]; });
  if(!out.sections) out.sections = card.sections;
  /* A view may carry its own direction line (the Lyrics view: how to read the sheet); else the card's. */
  ['directions', 'directions_es'].forEach(k => { if(k in v) out[k] = v[k]; });
  if(name === 'chords') out.chordGrid = true;
  return out;
}
/* The switch: one button per view, the shown one pressed, the same look and keys as the Full / Power switch. The
   raw activity is read by id (`a` may be the caView copy). */
function caViewSwitchHtml(a){
  const raw = a && (window.CLASS_ACTIVITIES || []).find(x => x.id === a.id);
  const list = caCardViewList(raw);
  if(list.length < 2) return '';
  const cur = caCardViewMode(raw);
  if(list.some(caCardViewIsPart)) return caPartSwitchHtml(raw, list, cur);
  return `<div class="ca-chord-switch ca-view-switch" role="group" aria-label="${escAttr(t('ca.viewSwitch'))}">`
    + caSwitchLabelHtml(raw, 'ca.viewSwitch')
    + list.map(n => `<button type="button" class="snip-toggle${n === cur ? ' on' : ''}" aria-pressed="${n === cur ? 'true' : 'false'}" data-view="${n}" onclick="caSetCardView(${jsonAttrArg(raw.id)},${jsonAttrArg(n)},this)">${escHtml(t(caCardViewLabel(list, n)))}</button>`).join('')
    + `</div>`;
}
/* FRETBOARD ANIMATION (Jonathan, 2026-12-13, "not the card but within the song"): one button on every practice card a
   student opens, after the "Show the song as" row (on the same line when that row is a plain one), that opens the
   Fretboard Animation view over the song, through the one function the view's small every-page file defines (its
   checks: 1ge). Not in the console's previews, and nothing when that file is missing. Guests get it too.
   Its own look, not a .snip-toggle (Jonathan, 2026-12-17: it "shouldn't look like the lyrics over chords button or tab
   button. Those are different types of things"): it opens a separate view, it does not switch how the card shows. A
   square-cornered purple button with a small neck picture (.ca-fv-open). Since 2026-12-17 (Jonathan: "move fretboard
   animation to the top right and call it fretboard animator") it is the card's FIRST child and floats to its top
   right, beside the Chords row, out of the view-switch line; its name is t('fv.title'), "Fretboard Animator". */
const FV_CARD_BTN_ICON = '<svg class="ca-fv-ico" viewBox="0 0 22 14" width="22" height="14" aria-hidden="true" focusable="false"><rect x="0.75" y="0.75" width="20.5" height="12.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M7 1v12M14 1v12" stroke="currentColor" stroke-width="1"/><path d="M1 4.5h20M1 7h20M1 9.5h20" stroke="currentColor" stroke-width=".7" opacity=".6"/><circle cx="10.5" cy="7" r="2.3" fill="currentColor"/></svg>';
function fvCardButtonHtml(a, preview){
  if(preview || !a || !a.card || (typeof IS_TEACHER_MODE !== 'undefined' && IS_TEACHER_MODE) || typeof window.fvLaunchFromCard !== 'function') return '';
  return `<button type="button" class="ca-fv-open" onclick="fvLaunchFromCard(${jsonAttrArg(a.id)})">${FV_CARD_BTN_ICON}${escHtml(t('fv.title'))}</button>`;
}
/* THE PARTS: "Part" (Rhythm, then each part) and, in Rhythm, "Show the song as" (its views), in one .ca-view-switch
   so a press swaps both rows at once. data-part names the part shown when it is not Rhythm (the CSS hides Full /
   Power then). The Rhythm button carries data-part="rhythm", not a data-view: the rhythm view it goes to is the
   one last shown (caSetCardPart). */
function caPartSwitchHtml(raw, list, cur){
  const id = jsonAttrArg(raw.id);
  const rhythm = list.filter(n => !caCardViewIsPart(n)), part = caCardViewIsPart(cur) ? cur : '';
  const btn = (on, attr, click, key) => `<button type="button" class="snip-toggle${on ? ' on' : ''}" aria-pressed="${on ? 'true' : 'false'}" ${attr} onclick="${click}">${escHtml(t(key))}</button>`;
  const row = (key, inner) => `<div class="ca-part-row" role="group" aria-label="${escAttr(t(key))}"><span class="ca-switch-label" aria-hidden="true">${escHtml(t(key))}</span>${inner}</div>`;
  return `<div class="ca-view-switch ca-part-switch"${part ? ` data-part="${part}"` : ''}>`
    + row('ca.partSwitch', btn(!part, 'data-part="rhythm"', `caSetCardPart(${id},this)`, 'ca.viewRhythm')
      + list.filter(caCardViewIsPart).map(n => btn(n === cur, `data-view="${n}"`, `caSetCardView(${id},${jsonAttrArg(n)},this)`, caCardViewLabel(list, n))).join(''))
    + (!part && rhythm.length > 1 ? row('ca.viewSwitch', rhythm.map(n => btn(n === cur, `data-view="${n}"`, `caSetCardView(${id},${jsonAttrArg(n)},this)`, caCardViewLabel(rhythm, n))).join('')) : '')
    + `</div>`;
}
/* The Rhythm button (THE PARTS): back to the rhythm view last shown on this page, else the one the card opens on. */
function caSetCardPart(id, btn){
  const raw = (window.CLASS_ACTIVITIES || []).find(x => x.id === id);
  if(!raw) return;
  const list = caCardViewList(raw), last = caCardRhythmModes[id];
  caSetCardView(id, list.includes(last) && !caCardViewIsPart(last) ? last : caCardViewDefault(raw), btn);
}
/* The visible name before a row of buttons, on a card with both switches (RECORDINGS): "Recording" and "Show the
   song as" tell the two rows apart. aria-hidden: the group's own aria-label says the same. Nothing on any other card
   (the Chords row names itself on every card that has it: THE CHORDS ROW, caChordSwitchHtml in app/activities.js).
   Read from the raw activity by id: `a` may be the caView copy, whose card is the view's (no chordGrid in Tab). */
function caSwitchLabelHtml(a, key){
  const raw = a && ((window.CLASS_ACTIVITIES || []).find(x => x.id === a.id) || a);
  const both = typeof caHasRecordingVersions === 'function' && caHasRecordingVersions(raw) && caCardViewList(raw).length > 1;
  return both ? `<span class="ca-switch-label" aria-hidden="true">${escHtml(t(key))}</span>` : '';
}
/* A recording press (caSetRecordingMode, after the new recording is stored): every card of the song keeps its stored
   view where that recording has it, else drops it and opens as that recording does (Chords on ca-29: Neil has no
   Lyrics). */
function caCardViewsFollowRecording(group){
  (window.CLASS_ACTIVITIES || []).forEach(a => {
    if(!a || a.recordingGroup !== group || !Object.prototype.hasOwnProperty.call(caCardViewModes, a.id)) return;
    if(!caCardViewList(a).includes(caCardViewModes[a.id])) delete caCardViewModes[a.id];
  });
}
/* A press: remember it, then swap the view in place on every copy of the card on the page (`btn`'s first). */
function caSetCardView(id, name, btn){
  const raw = (window.CLASS_ACTIVITIES || []).find(x => x.id === id);
  if(!raw || !caCardViewList(raw).includes(name)) return;
  const had = caCardViewMode(raw);
  caCardViewModes[id] = name;          // kept either way, for this page (THE CHOICE)
  if(!caCardViewIsPart(name)) caCardRhythmModes[id] = name;   // THE PARTS: where the Rhythm button goes back to
  if(had === name) return;
  const mine = btn && btn.closest ? btn.closest('.pc') : null;
  const roots = Array.from(document.querySelectorAll('.pc')).filter(r => r.dataset.id === id);
  if(mine && !roots.includes(mine)) roots.unshift(mine);
  // The button to give the focus back to after the swap: the Rhythm button for a press of it (THE PARTS), else the view's.
  const focus = btn && btn.dataset && btn.dataset.part ? '[data-part="rhythm"]' : `[data-view="${name}"]`;
  roots.forEach(root => caCardViewSwap(root, raw, name, root === mine && document.activeElement === btn ? focus : ''));
  if(typeof pcSheetScan === 'function') pcSheetScan();   // a sheet left the page: let its observer go; a sheet came: draw it
  if(mine && name !== 'lyrics') caCardViewReveal(mine);
}
/* After a press into Chords or Tab, the card's top back on screen. A lyric sheet is a long column that the song
   scrolls down the page; swapped for a short tab, the page kept its place, so the switch row and the section playing
   were above the screen. The card's top goes under the In class page's sticky bar, as caScrollToActivity puts an
   opening card (the bar measured, not guessed), and only when it is above it. A jump, not a smooth scroll: the
   playing card's next frame keeps its row on screen (pcFollow, st.row was forgotten) and a smooth scroll still moving
   would fight it. A press into Lyrics is left to the sheet: it brings the line being played on screen itself
   (pcSheetStarted / pcSheetFollow). */
function caCardViewReveal(root){
  if(!root || !root.isConnected || typeof root.scrollIntoView !== 'function') return;
  /* The playing card's next frame follows its row (pcPaint -> pcFollow), which also brings the NEXT row on screen and
     on a short screen scrolled the switch row back under the bar at once (GitHub's runner). Its first
     follow after this press keeps the switch row on screen while the row being played is on screen too (st.keepTop). */
  if(pcState && pcState.root === root) pcState.keepTop = root.querySelector(':scope > .ca-view-switch');
  const screen = root.closest('.ca-screen');
  const bar = screen ? screen.querySelector('.page-topbar') : null;
  const sticky = bar && bar.offsetHeight && getComputedStyle(bar).position === 'sticky';
  const under = sticky ? bar.getBoundingClientRect().bottom : 0;
  if(root.getBoundingClientRect().top >= under - 1) return;   // on screen already: leave the page where it is
  const card = root.closest('.ca-card') || root;   // the open card's own top, where caScrollToActivity puts it
  card.style.scrollMarginTop = sticky ? bar.offsetHeight + 'px' : '';
  card.scrollIntoView({ behavior: 'auto', block: 'start' });
}
function caCardViewSwap(root, raw, name, refocus){
  const view = caView(raw);
  const L = pcLayout(view);
  if(!L) return;
  const tmp = document.createElement('div');
  tmp.innerHTML = caCardBodyHtml(view, { preview: root.dataset.preview === '1' });
  const fresh = tmp.querySelector('.pc');
  if(!fresh) return;
  const body = el => el.querySelector(':scope > .pc-tab, :scope > .pc-sheet');
  const oldBody = body(root), newBody = body(fresh);
  if(!oldBody || !newBody) return;
  // The page the student was looking at (stopped), and what the status line says ("Playing from …", a count-in).
  const pages = Array.from(oldBody.querySelectorAll('.pc-sec'));
  const curSec = Math.max(0, pages.findIndex(b => b.classList.contains('cur')));
  const oldStatus = oldBody.querySelector('.pc-status');
  const status = oldStatus ? oldStatus.innerHTML : '';
  [':scope > .ca-view-switch', ':scope > .pc-dir'].forEach(sel => {
    const o = root.querySelector(sel), n = fresh.querySelector(sel);
    if(o && n) o.replaceWith(n);
  });
  oldBody.replaceWith(newBody);
  const ns = newBody.querySelector('.pc-status');
  if(ns) ns.innerHTML = status;
  if(typeof pcMoreSet === 'function') pcMoreSet(root, root.dataset.unfold === '1');   // WHILE THE SONG PLAYS (app/cards.js): the new body's Show controls says what the card shows
  // Loop this part / Build up speed / Stay: the flags live on the card; the switches were just drawn off (on, on a RELEASE DAY card, app/cards.js), so each follows its flag.
  ['loop', 'build', 'hold'].forEach(f => pcLoopSet(root, f, pcLoopFlag(root, f)));
  const st = pcState && pcState.root === root ? pcState : null;
  if(st){
    st.L = L;
    st.sheet = !!view.card.sheet && typeof pcSheetHtml === 'function';   /* app/cards-sheet.js */
    // Forget what was painted in the old view: the next frame lights the same beat in this one.
    st.si = -1; st.seq = -1; st.rep = -1; st.beat = -1; st.key = ''; st.row = null; st.stripKey = null; st.stripBeat = null;
    st.sheetLine = null; st.sheetLit = null; st.sheetAim = null; st.sheetTop = null;   // as pcRefollow: the next frame follows again
    if(st.counting){
      // The count-in: show the section it counts in to, as pcStart did.
      pcShowSection(root, L, st.loopFrom);
      if(st.sheet) pcSheetStarted(st);
      else pcFollow(root.querySelector('.pc-tab .pc-page:not([hidden]) .tab-grid'), true);
    } else if(st.sheet) pcSheetStickyTop(root);
  } else {
    const si = Math.min(curSec, L.sections.length - 1);
    pcShowSection(root, L, si);
    // Stopped, into Lyrics: the sheet's sticky line names the section the card was on.
    const where = root.querySelector('.pc-sheet-where');
    if(where && typeof pcSheetWhere === 'function') where.textContent = pcSheetWhere(L, si, 0);
  }
  if(refocus){ const b = root.querySelector('.ca-view-switch ' + refocus); if(b) b.focus({ preventScroll: true }); }
}
