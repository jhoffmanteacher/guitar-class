/* ══════════════════════════════════════════════
   NAVIGATION — panel footers, back-to-top,
   checklist→lesson jumps, Songs hub, site search
   ══════════════════════════════════════════════ */

/* "Keep going" footer for each set tab-panel, so the bottom of a long ladder
   is not a dead end. */
function panelFooter(w, tab){
  const btn = (labelHtml, onclick) =>
    `<button type="button" class="panel-next-btn" onclick="${onclick}">${labelHtml} &rarr;</button>`;
  const span = key => `<span data-i18n="${key}">${escHtml(t(key))}</span>`;
  let inner = '';
  if(tab === LESSON_TAB){
    inner = btn(span('btn.nextChecklist'), `switchTabById('${w.id}','checklist')`);
  } else if(tab === 'checklist'){
    const sets = SETS.filter(x => x.moduleNum === w.moduleNum && !x.comingSoon);
    const i = sets.findIndex(x => x.id === w.id);
    if(i >= 0 && i < sets.length - 1){
      const next = sets[i + 1];
      const labelHtml = next.label
        ? `<span data-i18n-setlabel="${escAttr(next.label)}">${escHtml(tSetLabel(next.label))}</span>`
        : span('btn.theNextSet');
      inner = btn(`${span('btn.next')} ${labelHtml}`, `goToSet('${next.id}')`);
    } else if(MODULE_REVIEWS[w.moduleNum]){
      inner = btn(span('btn.nextModuleReview'), `goToSet('mr${w.moduleNum}')`);
    }
  }
  return inner ? `<div class="panel-next">${inner}</div>` : '';
}

/* Switch a set's panel from anywhere — the rail, the footer buttons, skill
   jumps, search deep links. The single entry point; the rail reads the active
   state back off .tab-panel.active. */
function switchTabById(wid, tab, keepScroll){
  const panel = document.getElementById(`${wid}-${tab}`);
  const wrap = panel && panel.closest('.week-panel');
  if(!wrap) return;
  // Same reasoning as activateSet(): the panel we're leaving might be hiding a
  // still-running inline Coach check — close it so its mic doesn't keep running
  // unseen. Ditto a Shuffle Drill, whose interval survives display:none, and a
  // Card Deck or Ear Spark round (dkErAbortAll; the set panels only, see
  // activateSet). None of the three when the panel asked for is the one
  // already showing (the rail's open tab, a rail Part link): nothing is left.
  const stayingHere = wrap.classList.contains('active') && panel.classList.contains('active');
  if(typeof coachClose === 'function') coachClose();
  if(!stayingHere){
    if(typeof sdAbortAll === 'function') sdAbortAll();
    if(typeof dkErAbortAll === 'function') dkErAbortAll('.week-panel');
    stopSetPanelSeq();   // a Play tab line in the panel we are leaving (app/shell.js)
  }
  wrap.querySelectorAll('.tab-panel').forEach(p=>p.classList.remove('active'));
  panel.classList.add('active');
  /* The set band carries the lesson's chrome now (pill, "Step n of m", the
     view toggle), and the band sits above BOTH panels — so it has to know
     which one is open. The checklist has its own progress bar and no
     steps, so the lesson chrome hides while it's showing. */
  wrap.classList.toggle('on-checklist', tab === 'checklist');
  if(typeof syncRailStations === 'function') syncRailStations();   // mirror onto the rail
  /* Scroll the panel we just opened to the top, so a student who tapped
     "Next: My skills checklist" is not left at the bottom of a long ladder. */
  if(!keepScroll) panel.scrollIntoView({ block: 'start', behavior: scrollBehavior() });
}

/* Does any step in this set teach set-skill number n (and if so, in which
   half of the ladder)? Steps tag themselves with skills:[n] in the module
   data. The letter is only used as a "yes, it's taught here" answer —
   both halves render into the same panel.
   Walks what the ladder RENDERS (lessonGroups → visibleSections, then
   visibleSteps), not the raw arrays: a hidden step, a hidden section or a
   take-to-song section showing its Journey card has no li.step for
   showSkillLesson() to find, and counting it would draw a "Show me where"
   button that does nothing. */
function skillTaughtStation(w, n){
  for(const g of lessonGroups(w)){
    for(const {sec} of g.secs){
      if(visibleSteps(sec, w.moduleNum).some(p => (p.st.skills || []).includes(n))) return g.id;
    }
  }
  return null;
}

/* Checklist "Show me where": switch to the lesson ladder, expand the sections
   holding the skill's steps, scroll there and flash them. */
function showSkillLesson(wid, n){
  const w = SETS.find(x => x.id === wid);
  if(!w) return;
  if(!skillTaughtStation(w, Number(n))) return;
  switchTabById(wid, LESSON_TAB, true);
  const panel = document.getElementById(`${wid}-${LESSON_TAB}`);
  if(!panel) return;
  const matches = [...panel.querySelectorAll('li.step[data-skills]')]
    .filter(li => li.dataset.skills.split(',').includes(String(n)));
  if(!matches.length) return;
  /* Focus mode shows exactly one row, so "show me where" points at the first
     step that teaches the skill; list view still lights up all of them. */
  const dp = matches[0].closest('.dp');
  const targets = (dp && dp.classList.contains('focus')) ? matches.slice(0, 1) : matches;
  targets.forEach((li, i) => {
    expandStepEl(li, i > 0);
    flashClass(li, 'step-flash', 2600);
  });
  matches[0].scrollIntoView({ block: 'center', behavior: scrollBehavior() });
}

/* Deep-link to one step (used by search results): activate module + set,
   open the lesson ladder, scroll + flash the step. Addressed by the section's
   STORAGE namespace (`b-sec3`, `c-sec0`, or a bare `b` for a section-less
   station), never by DOM position: the ladder runs both stations' sections
   through one panel, so position does not identify a section. */
async function jumpToStep(moduleNum, wid, station, secIdx, stepIdx){
  if(await gatedJumpGuard(moduleNum, wid)) return;
  const sel = document.getElementById('module-select');
  if(sel) sel.value = String(moduleNum);
  await onModuleChange(moduleNum, wid);
  saveProgress();
  switchTabById(wid, LESSON_TAB, true);
  const panel = document.getElementById(`${wid}-${LESSON_TAB}`);
  if(!panel) return;
  const sec = panel.querySelector(`.stp-sec[data-ns="${station}-sec${secIdx}"]`)
           || panel.querySelector(`.stp-sec[data-ns="${station}"]`);
  const li = sec ? sec.querySelectorAll('li.step')[stepIdx] : null;
  if(li){
    expandStepEl(li);
    flashClass(li, 'step-flash', 2600);
    li.scrollIntoView({ block: 'center', behavior: scrollBehavior() });
  }
}

/* ── Scroll pane ──
   The reading column is its own scroll container (.main / #main-content, see
   "Two panes, two scrollbars" in styles.css), so window.scrollTo no longer
   moves the lesson — the document itself never scrolls while the app shell is
   up. Everything that scrolls "the page" goes through here.
   Falls back to the window for the teacher dashboard and the auth wall, which
   live outside the locked shell and still scroll normally. */
function scrollPane(){
  const m = document.getElementById('main-content');
  return (m && m.scrollHeight > m.clientHeight) ? m : window;
}
function scrollPaneTop(smooth){
  scrollPane().scrollTo({ top:0, behavior: smooth ? scrollBehavior() : 'auto' });
}
/* Where the reading pane is right now — window has scrollY, .main scrollTop. */
function paneScrollTop(){
  const p = scrollPane();
  return (p === window) ? window.scrollY : p.scrollTop;
}

/* ── Back to top ── */
function initBackToTop(){
  const btn = document.getElementById('back-to-top');
  if(!btn) return;
  const main = document.getElementById('main-content');
  const onScroll = () => {
    const y = main ? main.scrollTop : window.scrollY;
    btn.classList.toggle('show', y > 600);
  };
  /* capture:true — the scroll events that matter fire on .main, and
     scroll doesn't bubble, so a listener bound to window only sees them on
     the way down. */
  window.addEventListener('scroll', onScroll, { passive: true, capture: true });
}
initBackToTop();

/* ── Top-bar panels (Songs hub · Search) — one open at a time, and they
      close Games too so the top of the page stays tidy. (The Daily 5 is a
      popup opened from the lesson ladder now, not a top-bar panel.) ── */
function closeTopPanels(except){
  /* Hash-based full pages close through their own close fns (which clear
     the URL hash); plain drop-over panels just get hidden. */
  const SCREEN_IDS = { games: 'games-screen', 'songs-hub': 'songs-screen', 'my-progress': 'my-progress-screen', 'class-activities': 'class-activities-screen', 'live-quiz': 'live-quiz-screen' };
  ['games', 'songs-hub', 'search', 'my-progress', 'class-activities', 'live-quiz'].forEach(k => {
    if(k === except) return;
    const p = document.getElementById(SCREEN_IDS[k] || k + '-panel');
    if(p && !p.hasAttribute('hidden')){
      if(k === 'games' && typeof closeGamesScreen === 'function'){ closeGamesScreen(); return; }
      if(k === 'songs-hub'){ closeSongsScreen(); return; }
      if(k === 'my-progress'){ closeMyProgressScreen(); return; }
      if(k === 'class-activities'){ closeClassActivitiesScreen(); return; }
      if(k === 'live-quiz' && typeof closeLiveQuizScreen === 'function'){ closeLiveQuizScreen(); return; }
      if(k === 'search'){ closeSearchPanel(); return; }
      p.setAttribute('hidden', '');
      const b = document.getElementById(k + '-btn');
      if(b) b.setAttribute('aria-expanded', 'false');
    }
  });
}

/* Picking a Set or Module review from the rail while Songs/Search/Games is
   open would silently switch the set underneath the still-open panel — the
   click would "do nothing" as far as the student could see. Close whichever
   panel is covering the page and scroll up so the new set is visible. */
function leaveTopPanelForSet(){
  simClose();   // the Tuning Simulator over a step on Modules, where picking a module or set changes no address
  const covering = ['games-screen', 'search-panel', 'songs-screen', 'my-progress-screen', 'class-activities-screen', 'live-quiz-screen']
    .some(id => { const el = document.getElementById(id); return el && !el.hasAttribute('hidden'); });
  if(!covering) return;
  practiceScrollTop = 0;   // the route back to Modules below would otherwise restore the OLD set's scroll offset, under the new set
  closeTopPanels('');
  scrollPaneTop(true);
}

/* Load every module's data (not its panels) — the Songs hub and search
   need the whole catalogue. Modules are small and the SW caches them.
   Resolves true only when EVERY module actually loaded — Daily Review uses
   that to avoid persisting a picks snapshot computed from a partial
   catalogue (a script that 404'd on flaky wifi). The console's song-request picker (teacher-songrequests.js) says when it is false; other callers ignore it. */
function ensureAllModuleData(){
  return Promise.all(MODULE_MANIFEST.map(m => loadModuleData(m.num).then(() => true).catch(() => false)))
    .then(flags => flags.every(Boolean));
}

/* ── ♪ Songs hub: every song on the site, deduped, core six first ──
   An explore page in the main column (#songs), like its three rail
   neighbours — see EXPLORE_PAGES. */
/* Tapping the rail row for the page you're already on keeps the page and
   scrolls it to the top; closing it would send the student to Modules. */
function toggleSongsHub(){
  const screen = document.getElementById('songs-screen');
  if(!screen) return;
  if(screen.hasAttribute('hidden')){
    // A title that Find put in the box (searchGoSong) is not the student's own search: the rail opens the whole list.
    if(songsFindPut && songsFind === songsFindPut) songsFind = '';
    songsFindPut = '';
    goExploreHash('songs');
  }
  else scrollPaneTop(true);
}
function closeSongsScreen(){
  if(location.hash === '#songs'){ exitExploreHash(); return; }  // the router finishes the job
  songsClosePanel();
}
function songsClosePanel(){
  const screen = document.getElementById('songs-screen');
  const wasOpen = screen && !screen.hasAttribute('hidden');
  if(screen) screen.setAttribute('hidden', '');
  const btn = document.getElementById('songs-hub-btn');
  if(btn && wasOpen) btn.focus();   // return focus to where the page was opened
  syncExploreNav();
}
function openSongsScreen(){
  const screen = document.getElementById('songs-screen');
  if(!screen || !screen.hasAttribute('hidden')) return;
  closeTopPanels('songs-hub');
  screen.removeAttribute('hidden');
  syncExploreNav();
  const exit = screen.querySelector('.page-exit, .page-title');
  if(exit) exit.focus();
  renderSongsHub();
}
/* "Date added": a song's date is its `added` ('YYYY-MM-DD'). Every coded song entry in the module
   data has one (the day it first entered the data, from git; checks.mjs 1fa), and so has every card with `library`
   (class-activities.js, LIBRARY). A built song's is the day of its last Import or Publish (savedAt, read by
   app/builtsongs.js). Anything without one, such as a built song the device copy kept from before the date
   existed, counts as SONG_ADDED_DEFAULT. */
const SONG_ADDED_DEFAULT = '2026-11-20';
function songAddedOf(x){ const d = x && x.added; return typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : ''; }
/* The module data's songs, one entry per song name, kept for the song list: songsHubList (every entry, so a row's
   index reaches its videos through songsHubVid) and songsModuleEntries (the songs the list shows). Needs every
   module's data (ensureAllModuleData); checks.mjs 1es calls it in its own context. */
function songsTakeModuleSongs(){
  const byName = new Map();
  /* Which entry's backing track a row shows: `b`'s when `a` has none, or
     when `a`'s is a local mp3 and `b`'s is a YouTube jam track; otherwise
     `a`'s. A Core row's one backing link is "Backing track for solos", and
     solo work uses the YouTube jam tracks — the course mp3s are
     rhythm-stripped play-alongs (song-facts). Open Chords' "Let It Be" entry
     carries the rhythm-stripped mp3, so choose by the kind of track, not by
     which module number comes first. */
  const isLocalAudio = u => /\.(mp3|m4a|ogg|wav)(\?|$)/i.test(u || '');
  const backingOf = (a, b) => (b.backingUrl && (!a.backingUrl || (isLocalAudio(a.backingUrl) && !isLocalAudio(b.backingUrl)))) ? b : a;
  const noteSong = (song, moduleNum) => {
    const e = byName.get(song.name) || { song, modules: new Set() };
    const wasAdded = songAddedOf(e.song);
    e.modules.add(moduleNum);
    if(song.journeyUrl && !e.song.journeyUrl){ const bk = backingOf(song, e.song); e.song = { ...song, backingUrl: bk.backingUrl, backingKey: bk.backingKey }; }
    /* The kept entry is the FIRST one met (Module 1/2), and for the six core
       songs only the pentatonic list (MODULE_SONGS[5]) carries a solo
       backingUrl — so keeping the first entry whole dropped every core
       song's backing track from the hub, the only place Module 5's "pick a
       core song's track" card can send a student. Carry it forward onto a
       copy; never mutate the module data. */
    else { const bk = backingOf(e.song, song); if(bk !== e.song) e.song = { ...e.song, backingUrl: bk.backingUrl, backingKey: bk.backingKey }; }
    /* Every copy of a song carries the date it first entered the data (checks.mjs 1fa holds them equal); the
       kept entry takes the EARLIEST one met all the same, whichever copy the code above kept. */
    const earliest = [wasAdded, songAddedOf(song)].filter(Boolean).sort()[0] || '';
    if(earliest && songAddedOf(e.song) !== earliest) e.song = { ...e.song, added: earliest };
    byName.set(song.name, e);
  };
  SETS.filter(w => w.moduleNum === 1 && w.songs).forEach(w => w.songs.forEach(sg => noteSong(sg, 1)));
  const MS = globalThis.MODULE_SONGS || {};
  Object.keys(MS).forEach(m => MS[m].forEach(sg => noteSong(sg, Number(m))));
  const entries = [...byName.values()];
  /* ONE LIST (Jonathan, 2026-12-13: "can we have a menu of all the songs on the website. they are currently all in
     different places"; he picked "One A–Z list of every song"). The song list (songsAllRows, below) merges these
     with the Play Along cards by title and artist: one row per song. The Module 1 "Student choice" line
     (request: true) is a lesson item, not a song: it is not on the list. */
  songsHubList = entries.map(e => e.song);
  songsModuleEntries = entries.map((e, idx) => ({ song: e.song, idx })).filter(x => x.song.request !== true);
}
async function renderSongsHub(){
  const p = document.getElementById('songs-screen-body');
  if(!p) return;
  p.innerHTML = `<div class="coach-tip">${t('hub.loading')}</div>`;
  await ensureAllModuleData();
  songsTakeModuleSongs();
  /* #sr-slot: "Request a song" and the student's own requests (app/songrequests.js).
     It sits in the page's top bar beside the title; one #sr-slot on the page,
     so an old one is removed first. The student's own requests go in
     #sr-list-slot at the top of the page (srPaint), not in the bar. Without
     the bar both stay at the top of the page. */
  document.querySelectorAll('#sr-slot').forEach(el => el.remove());
  const srBar = document.querySelector('#songs-screen .page-topbar');
  if(srBar) srBar.insertAdjacentHTML('beforeend', '<div class="sr-box sr-box--bar" id="sr-slot" hidden></div>');
  /* The Find box sits OUTSIDE the list's slot: the list is redrawn on every letter typed, and the box keeps its
     focus and caret. */
  /* The progress strip (PROGRESS, below) sits at the end of the same row, in its own slot: it is drawn again with
     the list (songsLibRepaint, refreshSongsPlayAlong) and after a star. */
  const all = songsAllSongs();
  const findHtml = `<div class="sh-find-row"><label class="sh-find-label" for="sh-find-input">${t('hub.find')}</label>`
    + `<input type="search" id="sh-find-input" class="sh-find-input" autocomplete="off" spellcheck="false" placeholder="${escAttr(t('hub.findPlaceholder'))}" value="${escAttr(songsFind)}" oninput="songsFindSet(this.value)">`
    + `<div class="sh-prog" id="sh-prog">${songsProgHtml(all)}</div></div>`;
  p.innerHTML = `${srBar ? '<div class="sr-box" id="sr-list-slot" hidden></div>' : '<div class="sr-box" id="sr-slot" hidden></div>'}
    ${findHtml}<div class="sh-lib-slot">${songsLibraryHtml(all)}</div>`;
  if(typeof srLoad === 'function') srLoad();
}
/* THE SONG LIST (Jonathan, 2026-12-13, "One A–Z list of every song"): every song on the site once, in one table.
   A row is a SONG, from up to three places, merged by its title (songsSongKey: accents, case and marks folded) and
   its artist, the English ones on both pages, so the Spanish page has the same rows (two songs of one title by two
   artists are two rows; a built or quick song merges only with the same artist or none, so it never takes over a
   Core row; songsAllRows):
     - a Play Along card on the Songs list (caIsLibrarySong: `library`, `alsoOnSongs`, built and quick songs), from
       songsLibSongs below;
     - a Core song (the six, core:true and not Focus): its Play Along is songsCoreBestCard(slug), the highest-layer
       whole-song card, released or not (CORE TILES, below), tagged "Core";
     - a song in the module data (Choice, Focus, Supp, the Module 1 sets): its videos (Tutorial, Original), its Song
       Journey and its backing track for solos. A song with no card is not on the list since 2026-12-14 (VIDEO-ONLY
       SONGS, after songsAllRows: the teacher console lists those on a page of their own). Its language
       is its card's, else the entry's own `lang: 'es'` (given where the title can't tell: Ella Baila Sola, Oye Mi
       Amor), else Spanish when its title or artist has á é í ó ú ñ ¿ ¡.
   Columns: the star (FAVORITES, below) · Play Along (the round button, opens the main card) · Song (title, Core /
   Focus / New tags) · Artist · Genre · Difficulty · Versions · Chords · Added · Progress (PROGRESS, below).
   VERSIONS (Jonathan, same day: "Let's also have a column of what type of version exists"): what is different about
   the ways to play this song, never the card's views (Lyrics/Chords and Tab are two ways to READ the same part).
     - plain tags, the versions INSIDE the Play Along card: Full chords / Power chords (both when the card has the
       switch, caHasChordVersions), Advanced rhythm and Lead (its parts, CA_CARD_PART_VIEWS), each recording
       (recordingVersions: Jimi Hendrix, Neil Young), each key (keyVersions), Alternating bass (bassNotes), a quick
       song's chord sheet;
     - links, everything else for the song that opens on its own: the song's other cards a student can open now
       (the same track: The Whole Song, The Riff, Speed Up and Memorize It, Strum pattern...), a second library card
       of the same song (songsLibSongs' `extras`, or a second Songs-list song merged into the row), the Song
       Journey, the backing track for solos, the Tutorial and the Original video.
   The column heads sort (songsLibSort: Song A-Z, Artist A-Z, Chords fewest first, Added newest first); Show (All,
   Core songs, Play Along, My favorites) and Language (All, Spanish, English; only when both are on the list)
   filter; the Find box (outside the slot, in renderSongsHub) keeps rows whose title or artist holds every word typed
   (songsFindFold: accents, case and apostrophes folded). Kept while the page is open, never stored: a reload opens on
   Song A-Z, All, All and an empty Find box (checks.mjs 1ch pins the defaults). Under 760px the artist moves under the
   title and the Added column is left out.
   COUNTING: every Play Along on the Songs list opens through songsLibraryOpen (the song-open count), a Core song's
   card that is not a library card included since 2026-12-19 (Jonathan: "Console song should start counting").
   FAVORITES (Jonathan, 2026-12-13: "a favorites button for students to build a favorites menu of their own"): a star
   button at the start of every row (aria-pressed; its label names the song) stars the song for this student
   (songsFavToggle; the save, the look-only rule and the shared-Chromebook rule: Song favorites at the end of
   app/save.js). The star is keyed by the song's ENGLISH title (songsFavKeyOf; a second song of the title by another
   artist adds its artist: SONG_FAV_KEEPS) on rows merged in English, so a song starred in Spanish is starred in
   English. Show "My favorites" keeps only the starred songs; with none starred it says how to star one (or, after a
   failed sign-in read, that the stars have not loaded: progressLoadFailed; the strip too). After a failed read with
   stars on the page (this session's taps), My favorites shows them with a line under them that the others have not
   loaded, and the strip says "1 favorite, others not loaded". A new student's list draws no star filled, and a reload
   opens on All songs as before.
   PROGRESS (Jonathan, same day, "Both"; then "remove core songs from the strip" and "songs should only get marked
   complete if they are in the class activity"): a strip at the end of the Find row, "N of M class songs done" with a
   thin bar and the number of favorites, over the WHOLE list (not what Show, Genre or Find keep). M = the songs that
   are not Core whose Play Along card is a class activity a student can mark complete (songsCardMarkable: an
   alsoOnSongs card; never a Songs-list library card, which has no Mark complete); N = those whose card is done
   (songsCardDone). Each row ends in a small bar and "X of Y cards": Y = the cards among its Play Along card and the
   song's other cards the Versions column links (songsRowCards) that have Mark complete, X = the done ones. A row with
   none of those (a library card's row) draws nothing there. The bar took the place of the lone
   Done check. checks.mjs 1ch pins the counts. */
const SONGS_LIB_SORTS = ['title', 'artist', 'genre', 'level', 'added', 'chords'];
const SONGS_LIB_SHOWS = ['all', 'core', 'fav'];   /* "Play Along" left 2026-12-14: every listed song has a card, so it matched All */
const SONGS_LIB_NEW_DAYS = 7;
let songsLibSort = 'title';
let songsLibLang = 'all';
let songsLibShow = 'all';
let songsLibGenre = 'all';   // the Genre drop-down: 'all' or a SONG_GENRE_ORDER id
let songsFind = '';
let songsFindPut = '';   // the title a Find result typed there (searchGoSong), until the rail opens the page again (toggleSongsHub)
let songsModuleEntries = [];   // the module data's songs, { song, idx into songsHubList }; filled by renderSongsHub
function songsLibSetSort(k){ if(SONGS_LIB_SORTS.includes(k)) songsLibSort = k; songsLibRepaint(); }
function songsLibSetLang(k){ songsLibLang = (k === 'es' || k === 'en') ? k : 'all'; songsLibRepaint(); }
function songsLibSetShow(k){ songsLibShow = SONGS_LIB_SHOWS.includes(k) ? k : 'all'; songsLibRepaint(); }
function songsLibSetGenre(k){ songsLibGenre = SONG_GENRE_ORDER.includes(k) ? k : 'all'; songsLibRepaint(); }
function songsFindSet(v){ songsFind = String(v || '').slice(0, 80); songsLibRepaint(); }
function songsLibRepaint(){
  const lib = document.querySelector('#songs-screen .sh-lib-slot');
  if(!lib) return;
  // The list is redrawn whole: put keyboard focus back on the button that was pressed (same onclick), not on <body>.
  const f = document.activeElement, on = f && lib.contains(f) ? f.getAttribute('onclick') : null;
  const all = songsAllSongs();
  lib.innerHTML = songsLibraryHtml(all);
  songsProgPaint(all);
  if(on){
    const b = [...lib.querySelectorAll('button')].find(x => x.getAttribute('onclick') === on);
    /* A star taken off under My favorites takes its row away: the focus goes to the Show button that is pressed. */
    const back = b || (/^songsFavToggle\(/.test(on) ? lib.querySelector('.sh-lib-head .sh-sort-btn[aria-pressed="true"][onclick^="songsLibSetShow"]') : null);
    if(back) back.focus();
  }
}
const SONGS_LIB_CHORD_RE = /^[A-G][#b]?(m|5|7|m7|maj7|sus2|sus4|dim|aug|6|9|add9)?$/;
/* The chords a card plays, in the order they first sound: every note of its sections with a chord name and three or
   more strings (a power chord: two or more). Single notes and two-note bass moves (B/E) are not chords. */
function songsLibChords(a){
  /* A quick song (app/quicksongs.js) names its chords on its sheet's chord lines. */
  if(a && a.view === 'quick' && a.quick) return qsChordNames(a.quick.text).filter(nm => SONGS_LIB_CHORD_RE.test(nm));
  const out = [];
  ((a.card && a.card.sections) || []).forEach(s => (s.notes || []).forEach(n => {
    const nm = n && typeof n.note === 'string' ? n.note : '';
    const k = n && Array.isArray(n.frets) ? n.frets.length : 0;
    if(SONGS_LIB_CHORD_RE.test(nm) && (k >= 3 || (k >= 2 && /5$/.test(nm))) && !out.includes(nm)) out.push(nm);
  }));
  return out;
}
/* A song's language: `songLang` on a coded card ('es', 'en', or another code: All only). A built song has none, so it
   is read from its words: Hangul in the title or artist is Korean; then its lyrics vote, Spanish small words against
   English ones, and a vote that is not a tie decides; then Spanish letters (á é í ó ú ñ ¿ ¡) in the title or artist
   are Spanish; anything else is English. ('a' is in neither list: it is Spanish as often as English, and every "[A]"
   chord mark in a lyric line reads as it.) */
const SONGS_LIB_ES_WORDS = new Set(['que', 'el', 'la', 'los', 'las', 'de', 'mi', 'tu', 'y', 'en', 'un', 'una', 'yo', 'me', 'te', 'se', 'por', 'con', 'para', 'es', 'no', 'lo', 'mas', 'del']);
const SONGS_LIB_EN_WORDS = new Set(['the', 'and', 'you', 'i', 'to', 'my', 'me', 'in', 'it', 'of', 'is', 'on', 'your', 'we', 'be', 'all', 'with', 'for', 'that', 'no']);
function songsLibLangOf(a, title, artist){
  if(typeof a.songLang === 'string' && a.songLang) return a.songLang;
  const words = title + ' ' + artist;
  if(/[ᄀ-ᇿ㄰-㆏가-힯]/.test(words)) return 'ko';
  let es = 0, en = 0;
  /* A quick song's lyrics are its sheet's words lines (app/quicksongs.js). */
  const lyrics = a.view === 'quick' && a.quick ? [{ rowLabels: qsWordsLines(a.quick.text) }] : ((a.card && a.card.sections) || []);
  lyrics.forEach(s => (s.rowLabels || []).forEach(l => String(l || '').toLowerCase().split(/[^a-záéíóúüñ']+/).forEach(w => {
    if(SONGS_LIB_ES_WORDS.has(w)) es++;
    if(SONGS_LIB_EN_WORDS.has(w)) en++;
  })));
  if(es !== en) return es > en ? 'es' : 'en';
  return /[áéíóúñ¿¡]/i.test(words) ? 'es' : 'en';
}
/* A card's title in English, as caTitle gives it on the English page (the teacher's rename, else the title of the view
   on screen) and as the console's Songs view reads it (teacherActivityTitle): the song list merges by it in both
   languages (review R3-1). */
function songsCardTitleEn(a){
  const raw = (window.CLASS_ACTIVITIES || []).find(x => x.id === a.id) || a;
  const o = activityTitles[raw.id];
  return o && o.en && o.base === raw.title ? o.en : caView(raw).title;
}
/* The library's songs, one entry per song: { main, extras, title, artist, titleEn, artistEn, chords, added, lang,
   done }. Cards are grouped by their ENGLISH title, so the Spanish page has the English page's songs (a Spanish title
   can name the artist another way: "Tradicional", "Creedence"); title and artist are the main card's, in the
   student's language; titleEn and artistEn are what songsAllRows merges by (review R3-1). */
function songsLibSongs(){
  const cards = (window.CLASS_ACTIVITIES || []).filter(a => caIsLibrarySong(a) && !a.coreTile);
  const groups = new Map();
  const cutOf = full => { const cut = full.indexOf(' — '); return { short: cut > 0 ? full.slice(0, cut) : full, part: cut > 0 ? full.slice(cut + 3) : '' }; };
  const split = short => { const m = /^["“](.+?)["”](?:\s+-\s+(.+))?$/.exec(short); return { title: m ? m[1] : short, artist: m && m[2] ? m[2] : '' }; };
  cards.forEach(a => {
    const en = cutOf(songsCardTitleEn(a)).short, shown = cutOf(caTitle(a));
    if(!groups.has(en)) groups.set(en, []);
    groups.get(en).push({ a, short: shown.short, part: shown.part });
  });
  return [...groups.entries()].map(([shortEn, list]) => {
    const main = (list.find(x => x.a.card) || list[0]);
    const { title, artist } = split(main.short), en = split(shortEn);
    return {
      main: main.a, title, artist, titleEn: en.title, artistEn: en.artist,
      extras: list.filter(x => x !== main).map(x => ({ a: x.a, label: x.a.card || x.a.view === 'quick' ? (x.part || title) : t('hub.libChordPractice') })),   // a quick song: "Chords and lyrics"
      chords: songsLibChords(main.a),
      added: songAddedOf(main.a) || SONG_ADDED_DEFAULT,
      isNew: !!songAddedOf(main.a) && (Date.now() - new Date(songAddedOf(main.a) + 'T00:00:00').getTime()) < SONGS_LIB_NEW_DAYS * 864e5,
      lang: songsLibLangOf(main.a, title, artist),
      done: songsCardDone(main.a),
    };
  });
}
/* GENRES (Jonathan, 2026-12-13: "make them both sortable by genre", "add a drop down genre menu"). Every song's genre,
   by its merge key (songsSongKey of its title): the student Songs page's Genre column and drop-down, and the console's
   Songs view. Claude's first sort, for Jonathan to adjust: change a line here. A song not listed (a new built song)
   reads 'other'. SONG_GENRE_ORDER is the drop-down's order; each name is 'hub.genre.<id>' in i18n.js. checks.mjs 1es
   fails a song on the list with no genre here, and a line here that is no song. */
const SONG_GENRE_ORDER = ['rock', 'pop', 'latin', 'regional', 'soul', 'blues', 'reggae', 'folk', 'traditional', 'tv', 'other'];
const SONG_GENRES = {
  'rock': ['all along the watchtower', 'back in black', 'bad moon rising', 'blitzkrieg bop', 'brown eyed girl', 'come as you are',
    'crazy train', 'everlong', 'hey jude', 'highway to hell', 'hotel california', 'i was made for lovin you', 'iris', 'island in the sun', 'just like heaven',
    'knockin on heaven s door', 'let it be', 'let s go', 'maggot brain', 'middle of the road', 'purple haze', 'seven nation army', 'smells like teen spirit', 'smoke on the water',
    'sweet child o mine', 'wonderwall', 'zombie'],
  'pop': ['beat it', 'i m yours', 'mad world', 'riptide', 'sailor song', 'shallow', 'the cure'],
  'latin': ['de musica ligera', 'frances limon', 'la bamba', 'oye mi amor'],
  'regional': ['arsenal efectivo', 'ella', 'ella baila sola', 'esta danada', 'intro', 'las mananitas', 'las noches', 'luna', 'madrecita querida',
    'perdon mama', 'vuelve a la vida'],
  'soul': ['ain t no sunshine', 'stand by me'],
  'blues': ['12 bar blues in e', 'boom boom'],
  'reggae': ['buffalo soldier', 'no woman no cry', 'three little birds'],
  'folk': ['blackbird', 'hallelujah', 'house of the rising sun', 'wagon wheel', 'wayfaring stranger'],
  'traditional': ['cielito lindo', 'de colores', 'happy birthday', 'jingle bells', 'mary had a little lamb', 'twinkle twinkle'],
  'tv': ['the simpsons theme'],
};
const SONG_GENRE_OF = Object.fromEntries(Object.entries(SONG_GENRES).flatMap(([g, keys]) => keys.map(k => [k, g])));
function songGenreOf(title){ return SONG_GENRE_OF[songsSongKey(title)] || 'other'; }
function songGenreName(g){ return t('hub.genre.' + (SONG_GENRE_ORDER.includes(g) ? g : 'other')); }
/* A row's genre: by the module song's ENGLISH title first (the Spanish page names a few songs in Spanish: "Blues de 12
   compases"), else by the row's title. The Songs page and the console's Songs view both use it. */
function songGenreFor(title, sg){
  const en = sg ? songGenreOf(String(sg.name || '').split(' \u2014 ')[0].replace(/^["\u201c\u201d]+|["\u201c\u201d]+$/g, '')) : 'other';
  return en !== 'other' ? en : songGenreOf(title);
}
/* DIFFICULTY (Jonathan, 2026-12-13: "difficulty"; Easy / Medium / Hard, sortable). Claude's first sort, for Jonathan
   to adjust (the list he saw: /mnt/project-files/songs-one-list/difficulty-and-genres-draft.md). Easy: 2 to 4 chords
   students know, a steady strum, no barre. Medium: a quick change, a riff, an F, 5+ chords or a tricky strum. Hard:
   barre chords, fast riffs or lead, fingerpicking. Keys as in SONG_GENRES; a song not listed has no level (a new built
   song). checks.mjs 1es fails a coded song with none, and a line here that is no song. */
const SONG_LEVEL_ORDER = ['easy', 'medium', 'hard'];
const SONG_LEVELS = {
  'easy': ['12 bar blues in e', 'ain t no sunshine', 'all along the watchtower', 'bad moon rising', 'cielito lindo', 'de colores',
    'happy birthday', 'jingle bells', 'knockin on heaven s door', 'la bamba', 'las mananitas', 'luna', 'mad world',
    'madrecita querida', 'mary had a little lamb', 'perdon mama', 'riptide', 'seven nation army', 'shallow',
    'smoke on the water', 'stand by me', 'the cure', 'three little birds', 'twinkle twinkle', 'wagon wheel', 'zombie'],
  'medium': ['arsenal efectivo', 'beat it', 'blitzkrieg bop', 'boom boom', 'brown eyed girl', 'buffalo soldier', 'come as you are',
    'de musica ligera', 'ella', 'ella baila sola', 'esta danada', 'hallelujah', 'highway to hell', 'house of the rising sun',
    'i was made for lovin you', 'i m yours', 'intro', 'iris', 'island in the sun', 'just like heaven', 'las noches', 'let it be', 'let s go', 'middle of the road', 'no woman no cry', 'oye mi amor', 'sailor song',
    'smells like teen spirit', 'sweet child o mine', 'vuelve a la vida', 'wayfaring stranger', 'wonderwall'],
  'hard': ['back in black', 'blackbird', 'crazy train', 'everlong', 'frances limon', 'hey jude', 'hotel california', 'maggot brain', 'purple haze', 'the simpsons theme'],
};
const SONG_LEVEL_OF = Object.fromEntries(Object.entries(SONG_LEVELS).flatMap(([l, keys]) => keys.map(k => [k, l])));
/* A row's level: by the module song's English title first, else the row's title (as songGenreFor); '' when unlisted. */
function songLevelFor(title, sg){
  const en = sg ? SONG_LEVEL_OF[songsSongKey(String(sg.name || '').split(' \u2014 ')[0].replace(/^["\u201c\u201d]+|["\u201c\u201d]+$/g, ''))] : '';
  return en || SONG_LEVEL_OF[songsSongKey(title)] || '';
}
function songLevelName(l){ return SONG_LEVEL_ORDER.includes(l) ? t('hub.level.' + l) : ''; }
/* A song's key for merging rows: its title with accents, case, quotes and marks folded ("Ella" and "ELLA!" match). */
function songsSongKey(title){ return searchFold(String(title || '')).replace(/[^a-z0-9]+/g, ' ').trim(); }
/* The Find box's fold: searchFold (accents and case), then apostrophes dropped, straight or curly (' ’ ‘ ʼ `), on the
   query and the song alike, so "aint", "ain't" and "ain’t" all find "Ain't No Sunshine". The site search keeps
   searchFold alone: its highlighter needs one character out for each one in. */
function songsFindFold(s){ return searchFold(String(s || '')).replace(/['’‘ʼ`]/g, ''); }
/* A module-data song's title and artist: its name split at " — ", the title's quotes taken off; in the student's
   language, or in English with `en` (what the song list merges by, review R3-1). */
function songsNameParts(sg, en){
  const nm = en ? String(sg.name || '') : tf(sg, 'name'), cut = nm.indexOf(' — ');
  return { title: (cut > 0 ? nm.slice(0, cut) : nm).replace(/^["“”]+|["“”]+$/g, ''), artist: cut > 0 ? nm.slice(cut + 3) : '' };
}
/* The chords a card shows as it opens: a card with the Full / Power switch names them the way it opens
   (caChordMode), so a power-chord card that opens on Full chords lists Am, not A5. */
function songsCardChords(a){
  const raw = songsLibChords(a);
  const map = typeof caChordMode === 'function' && caHasChordVersions(a) ? caChordMap(a, caChordMode(a)) : null;
  if(!map) return raw;
  const out = [];
  raw.forEach(nm => { const v = map[nm] && typeof map[nm].note === 'string' ? map[nm].note : nm; if(!out.includes(v)) out.push(v); });
  return out;
}
/* Every song on the site, one entry per song (THE SONG LIST, above), the video-only ones too (VIDEO-ONLY SONGS,
   below: the students' list is songsAllSongs):
   { key, favKey, title, artist, artistEn, main, extras, sg, sgNames, idx, core, tag, chords, added, isNew, lang, done,
   hay }. key merges the rows: the ENGLISH title and artist in both languages (tk, ak), so the Spanish page has the
   English page's rows and each row the same star (review R3-1: "Blues de 12 compases en E" and a built "12-bar blues
   in E" were two rows in Spanish, one in English); title and artist are shown in the student's language. favKey is the
   star's key (English always). sgNames: the name of every module song on the row (the site search reads it). */
function songsAllRows(){
  const rows = new Map();
  const isNew = d => !!d && (Date.now() - new Date(d + 'T00:00:00').getTime()) < SONGS_LIB_NEW_DAYS * 864e5;
  /* Same song? The same title, and the same artist or one of them with none. A module song and a coded Songs-list
     card of the same title are the same song whatever their artists say (CCR / Creedence Clearwater Revival, The
     Animals / Traditional): coded(), below; a built or quick song ('sb-') needs the artist too, so a built "Luna" by
     another band never takes over the Core row. A row's key is unique: the title, then title and artist when the
     title is taken. */
  const same = (r, tk, ak) => r.tk === tk && (!ak || !r.ak || ak === r.ak);
  const coded = r => !r.sg && r.main && !isBuiltSongId(r.main.id);
  const extra = a => { const full = caTitle(a), cut = full.indexOf(' — ');
    return { a, label: a.card || a.view === 'quick' ? (cut > 0 ? full.slice(cut + 3) : full) : t('hub.libChordPractice') }; };
  const add = (tk, ak, row) => { let key = tk; for(let n = 2; rows.has(key); n++) key = tk + ' ' + (ak && n === 2 ? ak : n); rows.set(key, Object.assign(row, { key, tk, ak, sgNames: row.sg ? [row.sg.name] : [] })); };
  songsLibSongs().forEach(s => {
    const tk = songsSongKey(s.titleEn), ak = songsSongKey(s.artistEn);
    const have = [...rows.values()].find(r => same(r, tk, ak));
    // A second Songs-list card of the same song (another quote mark, or one with no artist) stays reachable: a link.
    // A row with no artist that takes one takes its key too, so a third card of the title by another artist stays apart.
    if(have){ have.extras.push(extra(s.main), ...s.extras); if(!have.artistEn){ have.artistEn = s.artistEn; have.ak = ak; } if(!have.artist) have.artist = s.artist; return; }
    add(tk, ak, { ...s, sg: null, idx: -1, core: false, tag: '' });
  });
  songsModuleEntries.forEach(({ song: sg, idx }) => {
    const { title, artist } = songsNameParts(sg), en = songsNameParts(sg, true);
    const tk = songsSongKey(en.title), ak = songsSongKey(en.artist);
    const coreSix = sg.core === true && sg.type !== 'Focus';
    const tag = sg.core === true ? songTypeLabel(sg.type, sg.core) : '';
    /* A coded Songs-list card of the title first (same artist, then any), so a built song by the module song's own
       artist never pulls the module song (tag, videos) off its coded card; then any row of the same song. */
    const all = [...rows.values()];
    const have = all.find(r => coded(r) && same(r, tk, ak)) || all.find(r => coded(r) && r.tk === tk) || all.find(r => same(r, tk, ak));
    if(have){
      have.sgNames.push(sg.name);
      if(have.sg) return;   // a second module song of the same song: the first one met keeps the row
      Object.assign(have, { sg, idx, core: coreSix, tag, lang: sg.lang || have.lang });
      if(!have.artistEn){ have.artistEn = en.artist; have.ak = ak; }
      if(!have.artist) have.artist = artist;
      /* A Core row opens the song's best card (CORE TILES); a Songs-list card that held the row becomes a link. */
      const best = coreSix ? songsCoreBestCard(songJourneySlug(sg)) : null;
      if(best && best !== have.main){
        have.extras = [extra(have.main), ...have.extras].filter(x => x.a !== best);
        Object.assign(have, { main: best, done: songsCardDone(best), lang: sg.lang || songsLibLangOf(best, have.title, have.artist) });
      }
      return;
    }
    const main = coreSix ? songsCoreBestCard(songJourneySlug(sg)) : null;
    const added = songAddedOf(sg) || SONG_ADDED_DEFAULT;
    add(tk, ak, { title, artist, artistEn: en.artist, main, extras: [], sg, idx, core: coreSix, tag,
      chords: main ? songsCardChords(main) : [], added, isNew: isNew(songAddedOf(sg)),
      lang: sg.lang || (main ? songsLibLangOf(main, title, artist) : (/[áéíóúñ¿¡]/i.test(title + ' ' + artist) ? 'es' : 'en')),
      done: songsCardDone(main) });
  });
  return [...rows.values()].map(r => {
    if(r.main) r.chords = songsCardChords(r.main);
    r.genre = songGenreFor(r.title, r.sg);
    r.level = songLevelFor(r.title, r.sg);
    r.hay = songsFindFold([r.title, r.artist, r.sg ? bothLangs(r.sg, 'name') : ''].join(' '));
    r.favKey = songsFavKeyOf(r.sg, r.main, r.artistEn);
    return r;
  });
}
/* VIDEO-ONLY SONGS (Jonathan, 2026-12-14, of the module data's songs that have no card to play, only their Tutorial
   and Original videos: "Move them to a different page but hide it"). The students' Songs list (songsAllSongs) and the
   site search (buildSearchIndex) leave out every row with no Play Along card (no main). A module song that merges
   into a row with a card stays on that row, with its videos, genre and difficulty. The rows left out are listed on a
   page of their own (songsVideoOnlyHtml) that only the teacher console shows: the Songs view's "Video-only songs
   (hidden from students)" button (teacher-songs.js). It has no rail or nav entry, no hash route and no search entry,
   and the renderer refuses anyone but the teacher in the console (songsVideoOnlyAllowed). The module data is not
   changed, and SONG_GENRES / SONG_LEVELS keep their lines, so a song comes back on the list the day it gets a card.
   A star a student stored for one of these songs stays in their progress: it is shown and counted nowhere while the
   song is off the list, and nothing is written. checks.mjs 1es pins both lists and the refusal. */
function songsAllSongs(){ return songsAllRows().filter(r => !!r.main); }
function songsVideoOnlySongs(){ return songsAllRows().filter(r => !r.main); }
function songsVideoOnlyAllowed(){
  return typeof IS_TEACHER_MODE !== 'undefined' && IS_TEACHER_MODE === true && !!currentUser
    && typeof TEACHER_EMAIL !== 'undefined' && currentUser.email === TEACHER_EMAIL;
}
/* The page: Song, Artist, Genre, Difficulty and the song's links (Tutorial, Original, Song Journey, Solo track), A to Z
   by title. Plain links that open in a new tab: the video viewer (loadPanel) is part of the student app, which the
   console keeps hidden. `rows`: the console's own rows with no card ({ title, artist, genre, level, sg }), else
   songsVideoOnlySongs(). */
/* The dot between a song's version links: its own aria-hidden span, so it is not in a link's name or its click target. */
const SH_VER_SEP = '<span class="sh-ver-sep" aria-hidden="true">&middot;</span>';
function songsVideoOnlyHtml(rows){
  if(!songsVideoOnlyAllowed()) return `<p class="sh-lib-none">${escHtml(t('hub.videoOnly.refused'))}</p>`;
  const list = (rows || songsVideoOnlySongs()).slice().sort((x, y) => String(x.title).localeCompare(String(y.title), undefined, { sensitivity: 'base' }));
  const link = (url, label, vid, title) => url ? `<a class="sh-ver-link${vid ? ' sh-ver-vid' : ''}" href="${escAttr(url)}" target="_blank" rel="noopener noreferrer"${title ? ` title="${escAttr(title)}"` : ''}>${escHtml(label)}</a>` : '';
  const row = s => {
    const sg = s.sg || {};
    const links = [link(sg.tutorialUrl, t('songs.tutorial'), true), link(sg.originalUrl, t('songs.original'), true, t('songs.opensYoutube')),
      link(sg.journeyUrl, t('songs.songJourney')), link(sg.backingUrl, t('hub.verSolo') + (sg.backingKey ? ` (${sg.backingKey})` : ''))].filter(Boolean).join(SH_VER_SEP);
    return `<tr class="sh-vo-song"><td class="sh-lib-c-title"><span class="sh-lib-title">${escHtml(s.title)}</span></td>`
      + `<td class="sh-lib-c-artist">${escHtml(s.artist || '')}</td>`
      + `<td class="sh-lib-c-genre">${escHtml(songGenreName(s.genre))}</td>`
      + `<td class="sh-lib-c-level">${s.level ? `<span class="sh-level sh-level-${s.level}">${escHtml(songLevelName(s.level))}</span>` : ''}</td>`
      + `<td class="sh-lib-c-vers">${links ? `<span class="sh-ver-links">${links}</span>` : ''}</td></tr>`;
  };
  return `<div class="sh-vo"><h3 class="sh-vo-title">${escHtml(t('hub.videoOnly.title'))}</h3>`
    + `<p class="sh-vo-intro">${escHtml(t('hub.videoOnly.intro'))}</p>`
    + `<div class="sh-lib-count" role="status">${escHtml(t('hub.groupCount', { n: list.length }))}</div>`
    + (list.length ? `<div class="sh-lib-wrap"><table class="sh-lib-table sh-vo-table"><thead><tr>`
      + `<th scope="col" class="sh-lib-c-title">${t('hub.libColSong')}</th><th scope="col" class="sh-lib-c-artist">${t('hub.sort.artist')}</th>`
      + `<th scope="col" class="sh-lib-c-genre">${t('hub.libColGenre')}</th><th scope="col" class="sh-lib-c-level">${t('hub.libColLevel')}</th>`
      + `<th scope="col" class="sh-lib-c-vers">${t('hub.videoOnly.links')}</th></tr></thead><tbody>${list.map(row).join('')}</tbody></table></div>`
      : `<p class="sh-lib-none">${escHtml(t('hub.videoOnly.none'))}</p>`)
    + `</div>`;
}
/* SAME TITLE, ANOTHER ARTIST (2026-12-13): two songs of one title by two artists are two rows (songsAllRows), so
   they need two star keys. The song that had the title's key first keeps it, with the stars stored under it; every
   other song of that title adds its artist ("creep" and "creep tlc"). Which song keeps it is written here, the title's
   key -> the keeper's artist folded by songsSongKey ('creep': 'radiohead'), never worked out from the list's order: a
   card hidden, moved or added would hand the stored stars to another song, and the console (which lists hidden cards
   too) would count other keys. Empty while no two songs share a title; checks.mjs 1es fails a key drawn twice (add
   the title here then). A built song is keyed by its id and never needs a line. */
const SONG_FAV_KEEPS = {};
/* A song's star key (FAVORITES, above): the module song's ENGLISH name, else a built song's id ("sb " + the letters
   after "sb-": the teacher can correct its title and publish it again, review R1-3), else the card's own English
   title (the shipped one: not a console rename, not the power-chord view, not Spanish), cut at " — ", its quotes and
   " - Artist" taken off, folded by songsSongKey; then, only for a title in SONG_FAV_KEEPS whose keeper it is not, an
   English artist after it: the card's (the one the row opens), else the row's (rowArtist: songsAllRows' merged
   artistEn, the artist another card of the row or its module song gave it, review R4-5), else the module song's. A
   module song can land on the row of a card by another artist (coded(), songsAllRows): the card's artist keeps that
   row's key (review R3-4). The
   same in both languages (checks.mjs 1es, which also pins every key on the list: a key that changes leaves the stars
   stored under it shown nowhere); the console's Songs view counts the stars with it. A title with no a-z or 0-9 folds
   to '': no star is drawn (songsFavBtnHtml). */
function songsFavKeyOf(sg, a, rowArtist){
  if(!sg && a && typeof isBuiltSongId === 'function' && isBuiltSongId(a.id)) return 'sb ' + a.id.slice(3);
  const raw = a ? ((window.CLASS_ACTIVITIES || []).find(x => x.id === a.id) || a) : null;
  const name = sg ? String(sg.name || '') : String((raw && raw.title) || '');
  const cut = name.indexOf(' \u2014 '), short = cut >= 0 ? name.slice(0, cut) : name;
  const m = /^["\u201c](.+?)["\u201d](?:\s+-\s+(.+))?$/.exec(short);
  const key = songsSongKey(m ? m[1] : short.replace(/^["\u201c\u201d]+|["\u201c\u201d]+$/g, ''));
  if(!Object.prototype.hasOwnProperty.call(SONG_FAV_KEEPS, key)) return key;
  // A card's artist follows " - " after its quoted title; a module song's, " — " in its name.
  const cm = raw ? /^["\u201c](.+?)["\u201d](?:\s+-\s+(.+))?$/.exec(String(raw.title || '').split(' \u2014 ')[0]) : null;
  const artist = songsSongKey((cm && cm[2]) || rowArtist || (sg && cut >= 0 ? name.slice(cut + 3) : ''));
  return artist && artist !== SONG_FAV_KEEPS[key] ? (key + ' ' + artist).slice(0, 80).trim() : key;
}
/* Can a student mark this card complete? (PROGRESS, above.) A class activity's card: not a Songs-list library card
   where the console has it now (caIsLibraryCard: caMarkRowHtml draws no Mark complete there), not a quick song (no
   mark row at all). */
function songsCardMarkable(a){ return !!a && a.view !== 'quick' && !caIsLibraryCard(a); }
/* Is this card done? The one rule the Songs page counts by: a card the student can mark complete, with their own
   classActivities mark (Mark complete; an exit check's filing). An old mark on a card that is now a library card
   counts nothing. */
function songsCardDone(a){ return songsCardMarkable(a) && classActivities[a.id] === true; }
/* The song's other cards on the same track that this student can open now (In-Class Activities or the Songs list), in
   board order: the Versions column's links, and with the row's own card and its extras the cards PROGRESS counts. */
function songsRowOtherCards(r){
  const a = r.main, track = a && a.card && a.card.track;
  if(!track) return [];
  const skip = new Set([a.id, ...r.extras.map(x => x.a.id)]);
  return (window.CLASS_ACTIVITIES || []).filter(x => !skip.has(x.id) && x.view === 'card' && x.card && x.card.track === track
    && retiredActivityIds[x.id] !== true && hiddenActivityIds[x.id] !== true && caForMe(x) && (caIsLibrarySong(x) || caIsVisible(x) || caIsPlayAlongOnly(x)))
    .sort((x, y) => (caNumber(x) || 999) - (caNumber(y) || 999));
}
/* Every card of a row: its Play Along card, the other cards on its track, its extras. "X of Y cards" counts the ones
   with Mark complete among them (songsRowProgHtml). */
function songsRowCards(r){
  if(!r.main) return [];
  const out = [r.main], seen = new Set([r.main.id]);
  [...songsRowOtherCards(r), ...r.extras.map(x => x.a)].forEach(x => { if(x && !seen.has(x.id)){ seen.add(x.id); out.push(x); } });
  return out;
}
/* The Versions cell (VERSIONS, above): the plain tags first, then the links. */
function songsVersionsHtml(r){
  const tags = [], links = [];
  const a = r.main;
  if(a){
    if(a.view === 'quick') tags.push(t('hub.verSheet'));
    else if(caHasChordVersions(a)) tags.push(t('hub.verFullPower'));
    else if(r.chords.length) tags.push(r.chords.every(c => /5$/.test(c)) ? t('ca.chordPower') : t('ca.chordFull'));
    if(typeof caCardViewList === 'function'){ const vl = caCardViewList(a); if(vl.includes('advanced')) tags.push(t('ca.viewAdvanced')); if(vl.includes('lead')) tags.push(t('ca.viewLead')); }
    /* Two recordings or two keys: one tag each ("Jimi Hendrix / Neil Young", "Key of G / F"). */
    if(caHasRecordingVersions(a)) tags.push(caRecordingList(a).map(k => k === a.recording ? tf(a, 'recordingLabel') : tf(a.recordingVersions[k], 'label')).filter(Boolean).join(' / '));
    if(caHasKeyVersions(a)) tags.push(t('ca.keyOf', { key: caKeyList(a).join(' / ') }));
    if(caHasBass(a)) tags.push(t('ca.bassOn'));
    /* The song's other cards on the same track that a student can open now (In-Class Activities or the Songs
       list), in board order (songsRowOtherCards); a second library card of the same song (extras) after them. */
    const others = songsRowOtherCards(r);
    others.forEach(x => { const full = caTitle(x), cut = full.lastIndexOf(' — ');
      /* A Layer 2 whole-song card ("The Whole Song": one note at a time, the roots or the riff) says what it is. */
      const single = x.card.wholeSong && Number(x.journeyLayer) === 2;
      links.push({ label: single ? t('hub.verSingleNotes') : tf(x, 'tileLink') || (cut > 0 ? full.slice(cut + 3) : full), on: (caIsLibrarySong(x) ? 'songsLibraryOpen(' : 'songsHubOpenCard(') + jsonAttrArg(x.id) + ')' }); });
    r.extras.forEach(x => links.push({ label: x.label, on: 'songsLibraryOpen(' + jsonAttrArg(x.a.id) + ')' }));
  }
  const sg = r.sg;
  if(sg){
    if(sg.journeyUrl) links.push({ label: t('songs.songJourney'), on: `songsHubVid(${r.idx},'journey')`, title: t('songs.oneSongLayers') });
    if(sg.backingUrl) links.push({ label: t('hub.verSolo') + (sg.backingKey ? ` (${sg.backingKey})` : ''), on: `songsHubVid(${r.idx},'backing')` });
    if(sg.tutorialUrl) links.push({ label: t('songs.tutorial'), on: `songsHubVid(${r.idx},'tutorial')`, vid: true });
    if(sg.originalUrl) links.push({ label: t('songs.original'), on: `songsHubVid(${r.idx},'original')`, vid: true, title: t('songs.opensYoutube'), ext: true });
  }
  const tagHtml = tags.map(x => `<span class="sh-ver">${escHtml(x)}</span>`).join('');
  const linkHtml = links.map(l => `<button type="button" class="sh-ver-link${l.vid ? ' sh-ver-vid' : ''}"${l.title ? ` title="${escAttr(l.title)}"` : ''} onclick="${l.on}">${escHtml(l.label)}${l.ext ? ' <span class="sh-ver-ext" aria-hidden="true">&#x2197;</span>' : ''}</button>`).join(SH_VER_SEP);
  return (tagHtml ? `<span class="sh-vers">${tagHtml}</span>` : '') + (linkHtml ? `<span class="sh-ver-links">${linkHtml}</span>` : '');
}
/* `rows`: songsAllSongs() when the caller has it already (the strip is drawn from the same rows). */
function songsLibraryHtml(rows){
  const all = rows || songsAllSongs();
  if(!all.length) return '';
  const hasBoth = all.some(s => s.lang === 'es') && all.some(s => s.lang === 'en');
  const lang = hasBoth ? songsLibLang : 'all';
  const show = SONGS_LIB_SHOWS.includes(songsLibShow) ? songsLibShow : 'all';
  const words = songsFindFold(songsFind).split(/\s+/).filter(Boolean);
  const cmp = (x, y) => x.localeCompare(y, undefined, { sensitivity: 'base' });
  const byTitle = (x, y) => cmp(x.title, y.title);
  const SORTS = {
    title:  byTitle,
    artist: (x, y) => (!x.artist - !y.artist) || cmp(x.artist, y.artist) || byTitle(x, y),
    added:  (x, y) => cmp(y.added, x.added) || byTitle(x, y),
    chords: (x, y) => (!x.chords.length - !y.chords.length) || (x.chords.length - y.chords.length) || byTitle(x, y),
    genre:  (x, y) => (SONG_GENRE_ORDER.indexOf(x.genre) - SONG_GENRE_ORDER.indexOf(y.genre)) || byTitle(x, y),
    /* Easy first; a song with no level last. */
    level:  (x, y) => ((SONG_LEVEL_ORDER.indexOf(x.level) + 4) % 4 - (SONG_LEVEL_ORDER.indexOf(y.level) + 4) % 4) || byTitle(x, y),
  };
  const sortKey = SORTS[songsLibSort] ? songsLibSort : 'title';
  const genre = SONG_GENRE_ORDER.includes(songsLibGenre) ? songsLibGenre : 'all';
  const shows = { all: () => true, core: s => s.core, fav: s => songFavs[s.favKey] === true };
  const songs = all.filter(s => (lang === 'all' || s.lang === lang) && shows[show](s) && (genre === 'all' || s.genre === genre)
    && words.every(w => s.hay.includes(w))).sort(SORTS[sortKey]);
  const toggle = (k, cur, fn, label) => `<button type="button" class="sh-lib-btn sh-sort-btn" aria-pressed="${k === cur}" onclick="${fn}(${jsonAttrArg(k)})">${label}</button>`;
  /* The Genre drop-down: every genre on the list, in SONG_GENRE_ORDER, with its count. */
  const genres = SONG_GENRE_ORDER.filter(g => all.some(s => s.genre === g));
  const genreSel = `<label class="sh-genre"><span class="sr-only">${t('hub.genreLabel')}</span><select class="sh-genre-sel" onchange="songsLibSetGenre(this.value)">`
    + `<option value="all"${genre === 'all' ? ' selected' : ''}>${escHtml(t('hub.genreAll'))}</option>`
    + genres.map(g => `<option value="${g}"${genre === g ? ' selected' : ''}>${escHtml(songGenreName(g))} (${all.filter(s => s.genre === g).length})</option>`).join('') + `</select></label>`;
  const showBar = `<div class="sh-sort-row" role="group" aria-label="${escAttr(t('hub.show'))}">${SONGS_LIB_SHOWS.map(k => toggle(k, show, 'songsLibSetShow', (k === 'fav' ? `<span class="sh-fav-ico" aria-hidden="true">${SONGS_FAV_STAR}</span>` : '') + t('hub.show.' + k))).join('')}</div>`;
  const langBar = hasBoth ? `<div class="sh-sort-row" role="group" aria-label="${escAttr(t('hub.libLang'))}">${['all', 'es', 'en'].map(k => toggle(k, lang, 'songsLibSetLang', t('hub.libLang.' + k))).join('')}</div>` : '';
  /* A column head is the sort button for its column (aria-sort on the th, aria-pressed on the button); its title
     says the order ("Fewest chords", "Date added": newest first). */
  const head = (k, label, cls) => `<th scope="col" class="${cls}"${k === sortKey ? ` aria-sort="${k === 'added' ? 'descending' : 'ascending'}"` : ''}>`
    + `<button type="button" class="sh-lib-sort" aria-pressed="${k === sortKey}" title="${escAttr(t('hub.sortBy') + ': ' + t('hub.sort.' + k))}" onclick="songsLibSetSort(${jsonAttrArg(k)})">${label}`
    + `<span class="sh-lib-arrow" aria-hidden="true">${k === sortKey ? '&#x25BE;' : ''}</span></button></th>`;
  const day = d => { try { return new Date(d + 'T12:00:00').toLocaleDateString(getLang() === 'es' ? 'es-US' : 'en-US', { month: 'short', day: 'numeric' }); } catch(e) { return d; } };
  const row = s => {
    // Every row's Play Along counts in songOpens, a Core song's too (Jonathan, 2026-12-19: the console's Songs view counts them).
    const open = s.main ? 'songsLibraryOpen(' + jsonAttrArg(s.main.id) + ')' : '';
    const play = s.main ? `<button type="button" class="sh-lib-play${s.done ? ' done' : ''}" aria-label="${escAttr(t('hub.playAlong') + ': ' + s.title)}" title="${escAttr(t('hub.playAlong'))}" onclick="${open}"><span aria-hidden="true">&#x25B6;</span></button>` : '';
    return `<tr class="sh-lib-song${s.core ? ' sh-core-song' : ''}">`
      + `<td class="sh-lib-c-fav">${songsFavBtnHtml(s)}</td>`
      + `<td class="sh-lib-c-play">${play}</td>`
      + `<td class="sh-lib-c-title"><span class="sh-lib-title">${escHtml(s.title)}</span>`
      + (s.tag ? ` <span class="sh-lib-tag${s.core ? ' sh-lib-tag-core' : ''}">${escHtml(s.tag)}</span>` : '')
      + (s.isNew ? ` <span class="sh-lib-new">${t('hub.libNew')}</span>` : '')
      + (s.artist ? `<span class="sh-lib-artist-sm">${escHtml(s.artist)}</span>` : '') + `</td>`
      + `<td class="sh-lib-c-artist">${escHtml(s.artist)}</td>`
      + `<td class="sh-lib-c-genre">${escHtml(songGenreName(s.genre))}</td>`
      + `<td class="sh-lib-c-level">${s.level ? `<span class="sh-level sh-level-${s.level}">${escHtml(songLevelName(s.level))}</span>` : ''}</td>`
      + `<td class="sh-lib-c-vers">${songsVersionsHtml(s)}</td>`
      + `<td class="sh-lib-c-chords">${s.chords.length ? `<span class="sh-lib-chords">${s.chords.map(c => `<span>${escHtml(c)}</span>`).join('')}</span>` : ''}</td>`
      + `<td class="sh-lib-c-added">${escHtml(day(s.added))}</td>`
      + `<td class="sh-lib-c-prog">${songsRowProgHtml(s)}</td></tr>`;
  };
  const count = songs.length === all.length ? t('hub.groupCount', { n: all.length }) : t('hub.countOf', { n: songs.length, all: all.length });
  /* My favorites with no star anywhere on the list: how to star one (not "no song matches"); after a failed sign-in
     read, that the stars have not loaded (not "no favorites"). */
  const none = show === 'fav' && !all.some(s => songFavs[s.favKey] === true) ? t(progressLoadFailed ? 'hub.favNotLoaded' : 'hub.favNone') : t(words.length ? 'hub.noMatch' : 'hub.noMatchFilters');   // no words typed: only the Language / Genre picks left nothing
  /* My favorites after a failed sign-in read, with stars on the page (this session's own taps): the rows, then a line
     that says the others have not loaded (review R2-3; the strip says it too). */
  const favNote = show === 'fav' && progressLoadFailed && songs.length ? `<p class="sh-lib-fav-note">${escHtml(t('hub.favOthersNotLoaded'))}</p>` : '';
  return `<div class="sh-lib-head"><div class="sh-lib-count" role="status">${count}</div><div class="sh-lib-tools">${showBar}${langBar}${genreSel}</div></div>`
    + (songs.length ? `<div class="sh-lib-wrap"><table class="sh-lib-table"><thead><tr><th scope="col" class="sh-lib-c-fav"><span class="sr-only">${t('hub.favCol')}</span></th><th scope="col" class="sh-lib-c-play"><span class="sr-only">${t('hub.playAlong')}</span></th>`
    + head('title', t('hub.libColSong'), 'sh-lib-c-title') + head('artist', t('hub.sort.artist'), 'sh-lib-c-artist') + head('genre', t('hub.libColGenre'), 'sh-lib-c-genre') + head('level', t('hub.libColLevel'), 'sh-lib-c-level')
    + `<th scope="col" class="sh-lib-c-vers">${t('hub.libColVersions')}</th>` + head('chords', t('hub.libColChords'), 'sh-lib-c-chords')
    + head('added', t('hub.libColAdded'), 'sh-lib-c-added') + `<th scope="col" class="sh-lib-c-prog">${t('hub.libColProgress')}</th></tr></thead>`
    + `<tbody>${songs.map(row).join('')}</tbody></table></div>${favNote}`
    : `<p class="sh-lib-none">${escHtml(none)}</p>`);
}
/* The star at the start of a row (FAVORITES, above): a toggle button whose label names the song; its title says what a
   press does. */
const SONGS_FAV_STAR = '<svg class="sh-fav-svg" viewBox="0 0 24 24" focusable="false"><path d="M12 2.9l2.75 5.86 6.42.78-4.73 4.42 1.2 6.36L12 17.2l-5.64 3.12 1.2-6.36L2.83 9.54l6.42-.78z"/></svg>';
function songsFavBtnHtml(s){
  if(!songFavIsKey(s.favKey)) return '';   // no key the save takes: a button would do nothing
  const on = songFavs[s.favKey] === true;
  return `<button type="button" class="sh-fav-btn" aria-pressed="${on}" aria-label="${escAttr(t('hub.favAria', { song: s.title }))}" title="${escAttr(t(on ? 'hub.favRemove' : 'hub.favAdd'))}" onclick="songsFavToggle(${jsonAttrArg(s.favKey)})">${SONGS_FAV_STAR}</button>`;
}
/* A star pressed: flipped at once (the list and the strip drawn again, the focus kept on the star), then saved
   (songFavSet, app/save.js), which puts it back and draws again if the write fails. */
function songsFavToggle(key){
  if(typeof key !== 'string' || !songFavIsKey(key)) return;
  songFavSet(key, songFavs[key] !== true, songsLibRepaint);
  songsLibRepaint();
}
/* A row's "X of Y cards" with its bar (PROGRESS, above): only the cards a student can mark complete; nothing for a row
   with none. */
function songsRowProgHtml(s){
  const cards = songsRowCards(s).filter(songsCardMarkable);
  if(!cards.length) return '';
  const n = cards.filter(songsCardDone).length, all = cards.length;
  const pct = Math.round(n / all * 100);
  return `<span class="sh-row-prog${n === all ? ' full' : ''}"><span class="sh-prog-bar sh-prog-bar--row" aria-hidden="true"><b style="width:${pct}%"></b></span>`
    + `<span class="sh-row-prog-txt">${escHtml(t(all === 1 ? 'hub.cardsOfOne' : 'hub.cardsOf', { n, all }))}</span></span>`;
}
/* The strip (PROGRESS, above): over the whole list, whatever Show, Genre and Find keep. */
function songsProgHtml(all){
  const play = all.filter(r => !r.core && songsCardMarkable(r.main));
  const n = play.filter(r => songsCardDone(r.main)).length, m = play.length;
  /* Songs, not rows: a console rename can split one song into two rows that share one key (review R1-2). */
  const favs = new Set(all.filter(r => songFavs[r.favKey] === true).map(r => r.favKey)).size;
  const pct = m ? Math.round(n / m * 100) : 0;
  const played = m ? `<span class="sh-prog-played">${escHtml(t(m === 1 ? 'hub.progPlayedOne' : 'hub.progPlayed', { n, all: m }))}</span>`
    + `<span class="sh-prog-bar" aria-hidden="true"><b style="width:${pct}%"></b></span>` : '';
  /* After a failed sign-in read the stars on the page are only this session's taps: the others have not loaded. */
  const favTxt = favs === 0 ? t(progressLoadFailed ? 'hub.favCountNotLoaded' : 'hub.favCountNone')
    : progressLoadFailed ? t(favs === 1 ? 'hub.favCountOneNotLoaded' : 'hub.favCountNotLoadedN', { n: favs })
    : t(favs === 1 ? 'hub.favCountOne' : 'hub.favCount', { n: favs });
  return played + `<span class="sh-prog-favs"><span class="sh-fav-ico" aria-hidden="true">${SONGS_FAV_STAR}</span>${escHtml(favTxt)}</span>`;
}
function songsProgPaint(all){
  const el = document.getElementById('sh-prog');
  if(!el) return;
  const html = songsProgHtml(all || songsAllSongs());
  if(songsSlotDiffers(el, html)) el.innerHTML = html;
}
/* ── Play Along ──
   Each Core song row's first link opens that song's WHOLE-SONG practice card
   (view:'card' with card.wholeSong) — once it is released: caIsVisible()
   (placed, dated and arrived, not hidden or retired), or switched to "Play
   Along now" on the console board (caIsPlayAlongOnly()). A song with no such
   card shows no Play Along link at all. Since 2026-12-08 the Core tile itself
   opens the best card even before release (CORE TILES, below). The Core list is the only place;
   part cards live on In-Class Activities.

   A tap opens the card WHERE IT LIVES, #class-activities/<id>, through the
   same deep link the console's Copy link hands out. One copy of the card,
   one set of check ticks; Back returns to Songs. */
function songJourneySlug(sg){
  const m = /tabs\/([^/.#?]+)\.html/.exec(sg.journeyUrl || '');
  return m ? m[1] : '';
}
/* CORE TILES OPEN THE BEST CARD (Jonathan, 2026-12-08: yes to "Core tiles always open their best play-along card,
   even before you assign it"). A Core song's own Play Along (songsPlayAlongCard(slug) with no layer: the Songs tile,
   and the Journey-button rule in caJourneyUrl) opens its whole-song card from the HIGHEST Journey layer — the
   power-chord card, with the Chords / Tab / Lyrics switch — released or not. Hidden, Archive, Delete and the Who
   picker still take a card away; then the next layer down is used. caIsPlayAlongOnly() lets that card open before
   its date (caIsCoreBestCard). A Core song with no whole-song card opens its Songs-page library card on the same
   track (ca-62 "Let It Be"). A link to one layer (openSongLink) still needs that layer's card. */
function songsCoreBestCard(slug){
  if(!slug) return null;
  const cards = (window.CLASS_ACTIVITIES || []).filter(a => a.view === 'card' && a.card && a.card.wholeSong
    && a.journey === slug && retiredActivityIds[a.id] !== true && hiddenActivityIds[a.id] !== true && caForMe(a));
  const best = cards.sort((x, y) => ((Number(y.journeyLayer) || 0) - (Number(x.journeyLayer) || 0))
    || (caIsVisible(y) - caIsVisible(x)) || ((caNumber(y) || 0) - (caNumber(x) || 0)))[0];
  // A Core song with no whole-song card ("Let It Be"): its Songs-page play-along, the library card on its own track.
  return best || (window.CLASS_ACTIVITIES || []).find(a => a.view === 'card' && a.card && a.card.track === slug && caIsLibrarySong(a)) || null;
}
function caIsCoreBestCard(a){
  return !!(a && a.view === 'card' && a.card && a.card.wholeSong && a.journey && songsCoreBestCard(a.journey) === a);
}
function songsPlayAlongCard(slug, layer){
  if(!slug) return null;
  if(!layer) return songsCoreBestCard(slug);
  const cards = (window.CLASS_ACTIVITIES || []).filter(a => a.view === 'card' && a.card && a.card.wholeSong
    && a.journey === slug && (caIsVisible(a) || caIsPlayAlongOnly(a))
    && (!layer || Number(a.journeyLayer) === Number(layer)));
  return cards.sort((x, y) => (caNumber(y) || 0) - (caNumber(x) || 0))[0] || null;
}
/* Play-along first: a link to a song opens its
   whole-song practice card when students can open one for that layer, and
   the Song Journey page when they can't. Decided at the CLICK, not at render
   time — the class config (dates, Play Along now) can land after the page
   that holds the link was built. */
function openSongLink(slug, layer){
  // No layer (an "About this set" song past Module 5, e.g. Module 7's
  // "Watchtower — every chord as a barre"): no card is that part, so the
  // Journey page opens — songsPlayAlongCard(slug, 0) would match ANY layer
  // and send it to the newest power-chord card.
  const a = layer ? songsPlayAlongCard(slug, layer) : null;
  if(a){ songsHubOpenCard(a.id); return; }
  const sg = SONG_JOURNEYS.find(s => s.id === slug);
  if(sg) openJourneyTab(journeyHref(sg.url, layer ? Number(layer) : 0, journeyFromHere()));
}
function songsHubOpenCard(id){
  caSwap = null;   // from the Songs page it opens under the Songs heading, not in a card's slot
  caSongFullscreen((window.CLASS_ACTIVITIES || []).find(x => x.id === id));   // a play-along opens in full screen
  goExploreHash('class-activities/' + id);
}
/* Song popularity (a counter on the teacher dashboard for how many times
   each of the extra play-along songs is clicked). A click on a "More Play
   Along songs" row — the name or Play Along — adds 1 to songOpens[id] in the
   student's OWN progress doc with increment(): atomic (two tabs never
   overwrite each other) and never part of flushSave()'s payload, so a failed
   progress load cannot wipe it (1bo). The console's Songs view
   (renderTeacherSongs, teacher.js) shows how many students opened each song
   and the total. Not counted: the teacher account and the dev bypass
   (isGatePreviewer), a signed-out visitor, a card opened from In-Class
   Activities or a link. A Core song's row counts too since 2026-12-19
   (Jonathan: "Console song should start counting"). */
function songsLibraryOpen(id){
  try {
    if(currentUser && db && !isGatePreviewer() && typeof firebase !== 'undefined' && firebase.firestore && firebase.firestore.FieldValue)
      db.collection('progress').doc(currentUser.uid)
        /* name/email ride along, as flushSave() sends them on every save: a
           doc that a click creates (a new student whose first progress read
           failed) must not show as a nameless row in the console. */
        .set({ name: currentUser.displayName || '', email: currentUser.email || '', songOpens: { [String(id)]: firebase.firestore.FieldValue.increment(1) } }, { merge: true })
        .catch(() => {});
  } catch(e) {}
  songsHubOpenCard(id);
}
/* The class config (board, dates, Hidden) can land after the Songs page is already open — a cold load straight onto
   #songs. The song list is redrawn, and only when it changed: loadClassConfig() runs again on every return to the
   browser tab. Its rows hold no open state, and the Find box lives outside the slot, so swapping the slot is safe. */
/* The browser re-serialises innerHTML (`&#x25B6;` reads back as "▶"), so a
   built string never equals what a slot reads back and every refresh rewrote
   every slot (dropping keyboard focus on them). Compare the slot with the
   new markup as the browser itself serialises it. */
function songsSlotDiffers(slot, html){
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  return slot.innerHTML !== tpl.innerHTML;
}
function refreshSongsPlayAlong(){
  const screen = document.getElementById('songs-screen');
  if(!screen || screen.hidden) return;
  const lib = screen.querySelector('.sh-lib-slot');
  if(!lib) return;
  const all = songsAllSongs();
  const html = songsLibraryHtml(all);
  if(songsSlotDiffers(lib, html)) lib.innerHTML = html;
  songsProgPaint(all);
}
let songsHubList = [];
function songsHubVid(idx, kind){
  openSongVid(songsHubList[idx], kind);
}
async function songHubGoModule(m){
  const sel = document.getElementById('module-select');
  if(sel) sel.value = String(m);
  await onModuleChange(m);
  saveProgress();
  closeTopPanels('');
  // onModuleChange → activateSet restored the target set's scroll (top if new).
}

/* ── 🔍 Site search: steps, skills, and set titles across all modules ── */

/* Fold case AND accents, so a student typing "cancion", "pentatonica" or
   "MI GRAVE" finds "canción", "pentatónica" and "Mi grave". Half the site is
   in Spanish and nobody reaches for the accent key on a Chromebook.
   Length-preserving on purpose — the highlighter maps folded match offsets
   straight back onto the raw text, so one character in must be one character
   out. Anything that would change length (İ, emoji) is left alone. */
const _foldCharCache = new Map();
function foldChar(ch){
  let v = _foldCharCache.get(ch);
  if(v === undefined){
    const lo = ch.toLowerCase();
    if(lo.length !== ch.length) v = ch;
    else {
      const n = lo.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      v = n.length === ch.length ? n : lo;
    }
    _foldCharCache.set(ch, v);
  }
  return v;
}
function searchFold(s){
  let out = '';
  const str = s || '';
  for(let i = 0; i < str.length; i++) out += foldChar(str[i]);
  return out;
}
/* Does `term` start a word in `hay`? A hit at a word boundary is what the
   student meant; one buried mid-word ("am" inside "frame") usually isn't. */
function foldWordStart(hay, term){
  let i = hay.indexOf(term);
  while(i !== -1){
    if(i === 0 || !/[a-z0-9]/.test(hay[i - 1])) return true;
    i = hay.indexOf(term, i + 1);
  }
  return false;
}
/* Every entry carries `hay` (everything worth matching, folded) and `title`
   (the name-ish part, for ranking). `text` stays the display string. */
// A query typed in either language has to match regardless of which
// language the UI is currently showing, so hay always folds in BOTH the
// English and Spanish variant of a field — not just the one tf() would
// display. bothLangs() is the hay-only counterpart to tf()'s display pick.
function bothLangs(obj, field){
  if(!obj) return '';
  return [obj[field], obj[field + '_es']].filter(Boolean).join(' ');
}
function searchEntry(e){
  const mod = (typeof MODULE_MANIFEST !== 'undefined' && MODULE_MANIFEST.find(m => m.num === e.moduleNum)) || null;
  const modName = mod ? bothLangs(mod, 'name') : '';
  e.title = e.title || '';
  e.fTitle = searchFold(e.title);
  // Activities carry no module (moduleNum 0) — don't index a phantom "module 0".
  const modWords = e.moduleNum ? ['module ' + e.moduleNum, 'módulo ' + e.moduleNum] : [];
  e.hay = searchFold([e.text, e.hayExtra, e.title, e.label, e.secTitle, modName, ...modWords].filter(Boolean).join(' '));
  return e;
}

let searchIndex = null;
async function buildSearchIndex(){
  await ensureAllModuleData();
  const ix = [];
  SETS.forEach(w => {
    if(w.comingSoon) return;
    // tf() picks the _es twin when the student is in Spanish mode (falling
    // back to English where no twin exists yet) — without it, Spanish-mode
    // search only ever matched English-only indexed text. hayExtra carries
    // the OTHER language's raw text so a query matches either language
    // regardless of which one tf() is currently displaying.
    if(w.unit) ix.push(searchEntry({ kind: 'set', moduleNum: w.moduleNum, wid: w.id, label: w.label, title: [tSetLabel(w.label), tf(w, 'unit')].filter(Boolean).join(' '), text: tf(w, 'unit'), hayExtra: bothLangs(w, 'unit') }));
    (w.skills || []).forEach(sk => {
      const num = (sk.id.match(/-s(\d+)$/) || [])[1];
      ix.push(searchEntry({ kind: 'skill', moduleNum: w.moduleNum, wid: w.id, label: w.label, title: tf(sk, 'text'), text: tf(sk, 'text'), skillNum: num ? Number(num) : null, hayExtra: bothLangs(sk, 'text') }));
    });
    ['b', 'c'].forEach(st => {
      const stn = w.stations && w.stations[st];
      if(!stn) return;
      // Must mirror buildLesson()'s filtering (visibleSections/visibleSteps)
      // — jumpToStep() indexes into the rendered section's steps by POSITION
      // (querySelectorAll('li.step')[stepIdx]), which only ever holds visible
      // steps, so stepIdx here must be a VISIBLE position, not the raw array
      // index (that is what doneKey uses, a different thing — see
      // visibleSteps' own comment). secIdx is the opposite: see below.
      // (visibleSections returns {sec, gi} pairs and BOTH matter: jumpToStep
      // finds the section by `data-ns="<station>-sec<gi>"`, the STORAGE index,
      // so the pair's position in this array is the wrong number to index by —
      // a render-hidden section earlier in the station makes them differ and
      // the jump lands on another card, or on nothing. `gi` is null for a
      // section-less station, where jumpToStep falls back to a bare `b`/`c`.)
      const sections = stn.sections && stn.sections.length
        ? visibleSections(stn, w.moduleNum)
        : (stn.steps ? [{sec: {title: '', steps: stn.steps}, gi: null}] : []);
      sections.forEach(({sec, gi}) => visibleSteps(sec, w.moduleNum).forEach((p, stepIdx) => {
        const step = p.st;
        const text = stripTags(tf(step, 'text') || '');
        const hayExtra = [stripTags(step.text_es || ''), stripTags(step.label_es || ''), sec.title_es || ''].filter(Boolean).join(' ');
        // secTitle is the always-English title (it feeds `hay`, which must
        // match English queries in either language); secLabel is what the
        // result line SHOWS, so it goes through tf(). The index is thrown away
        // and rebuilt on gc-langchange, so a stale language can't stick.
        if(text) ix.push(searchEntry({ kind: 'step', moduleNum: w.moduleNum, wid: w.id, label: w.label, station: st, secIdx: gi, stepIdx, secTitle: sec.title || '', secLabel: tf(sec, 'title') || '', title: stripTags(tf(step, 'label') || '') || (sec.title || ''), text, hayExtra }));
      }));
    });
  });
  /* Songs: every song on the Songs page, once (songsAllSongs, so a video-only song is not here), found by title, artist
     and chords, and opened there (searchGoSong; Jonathan, 2026-12-21: "Yes, list every song"). The chords are the ones
     its card plays, so "G C D" finds every song playable with just those shapes; a card that names none takes the ones
     in the module song's meta text (always the English one: chord symbols aren't translated). */
  songsTakeModuleSongs();
  const metaChords = sg => {
    const out = new Set(), re = new RegExp(CHORD_RE.source, 'g');
    let m;
    while((m = re.exec((sg && sg.meta) || '')) !== null) out.add(m[2]);
    return [...out];
  };
  songsAllSongs().forEach(r => {
    const chords = (r.chords || []).length ? r.chords : metaChords(r.sg);
    const text = [r.title + (r.artist ? ' — ' + r.artist : ''), chords.join(' ')].filter(Boolean).join(' · ');
    ix.push(searchEntry({ kind: 'song', moduleNum: 0, songKey: r.key, title: r.title, text, chords,
      hayExtra: [r.hay, r.artistEn, ...[r.main, r.sg].flatMap(o => o ? [o.title || o.name, o.title_es || o.name_es] : []).map(s => String(s || '').split(' — ')[0]), r.sg ? bothLangs(r.sg, 'meta') : ''].filter(Boolean).join(' ') }));
  });
  // Module 1's "Student choice" line is a lesson item, not a song: it opens its set.
  SETS.forEach(w => { if(w.moduleNum === 1) (w.songs || []).filter(sg => sg.request === true && sg.name).forEach(sg =>
    ix.push(searchEntry({ kind: 'set', moduleNum: 1, wid: w.id, label: w.label, title: tf(sg, 'name'), text: [tf(sg, 'name'), tf(sg, 'meta')].filter(Boolean).join(' '), hayExtra: [bothLangs(sg, 'name'), bothLangs(sg, 'meta')].join(' ') }))); });
  /* In-Class Activities — the section students use most, so Find indexes it.
     One entry per VISIBLE card (same caIsVisible gate the page uses, so a
     search can't leak an unposted activity): the "#N - Title", the intro's
     first sentence and every step label, both languages in the haystack.
     A hit opens the card by its deep link (searchGoActivity). */
  (window.CLASS_ACTIVITIES || []).filter(caIsVisible).forEach(a => {
    const num = caNumber(a);
    const title = (a.kind === 'check' ? t('check.prefix') + ' · ' : num ? `#${num} ` : '') + caTitle(a);
    const stepLabels = (a.steps || []).map(st => stripTags(tf(st, 'label') || '')).filter(Boolean);
    const text = [caFirstSentence(tf(a, 'intro')), ...stepLabels].filter(Boolean).join(' · ');
    const hayExtra = [bothLangs(a, 'title'), bothLangs(a, 'intro') && stripTags(bothLangs(a, 'intro')),
      ...(a.steps || []).map(st => stripTags(st.label_es || ''))].filter(Boolean).join(' ');
    ix.push(searchEntry({ kind: 'activity', moduleNum: 0, activityId: a.id, title, text: title + (text ? ' — ' + text : ''), hayExtra }));
  });
  return ix;
}
/* A song result: the Songs page with that song in its Find box, so its row (Play Along, versions, star) is what shows.
   The page's other filters go back to All, or they could hide it. The #search entry is swapped for #songs, as in
   searchGoActivity below. */
function searchGoSong(key){
  const row = songsAllSongs().find(r => r.key === key);
  songsLibLang = 'all'; songsLibShow = 'all'; songsLibGenre = 'all';
  songsFind = songsFindPut = row ? row.title.slice(0, 80) : '';
  history.replaceState(history.state, '', location.pathname + location.search + '#songs');
  routeExploreHash();
  const inp = document.getElementById('sh-find-input');
  if(inp) inp.value = songsFind;
  songsLibRepaint();
}
function searchGoActivity(id){
  const target = '#class-activities/' + id;
  caCountCardOpen((window.CLASS_ACTIVITIES || []).find(x => x.id === id));   // a practice card opened from a search result (usage counts)
  // Already on that exact hash (a second search for the same card): the
  // router would no-op, so move the page to the card directly.
  if(location.hash === target){ searchClosePanel(); caFocusActivity(id); return; }
  /* Not closeTopPanels('') + goExploreHash: that pair races — the search
     panel's close routes to the practice view and pushes an entry of its
     own, which Back would then land on. Swap the #search entry for the
     card's instead (replaceState, then route by hand — pushState/replaceState
     fire no event), so Back from the card also skips the empty search box. */
  history.replaceState(history.state, '', location.pathname + location.search + target);
  routeExploreHash();
}
/* The search panel is routed like the explore pages (#search), so the phone's
   Back gesture closes it instead of leaving the site. toggleSearch stays the
   name the header button and the panel's ✕ call. */
function toggleSearch(){
  const p = document.getElementById('search-panel');
  if(!p) return;
  if(p.hasAttribute('hidden')) goExploreHash('search');
  else closeSearchPanel(true);
}
/* `toPrevious`: the panel's ✕ and Escape go back one entry, to the page Search
   was opened from, like the browser's Back (exitOverlayHash). Without it —
   closeTopPanels on the way to a result's lesson, set or module — it leaves
   for Modules by REPLACING the #search entry (as searchGoActivity does), so
   Back from there returns to the page Search was opened from, not to an
   empty search box. */
function closeSearchPanel(toPrevious){
  if(location.hash === '#search'){ toPrevious ? exitOverlayHash() : exitExploreHash(true); return; }  // the router finishes the job
  searchClosePanel();
}
function searchClosePanel(){
  const p = document.getElementById('search-panel');
  if(!p || p.hasAttribute('hidden')) return;
  p.setAttribute('hidden', '');
  const btn = document.getElementById('search-btn');
  if(btn){ btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
}
async function openSearchPanel(){
  const p = document.getElementById('search-panel');
  const btn = document.getElementById('search-btn');
  if(!p || !p.hasAttribute('hidden')) return;
  closeTopPanels('search');
  p.removeAttribute('hidden');
  if(btn) btn.setAttribute('aria-expanded', 'true');
  p.innerHTML = `<div class="daily5-head"><span role="heading" aria-level="2"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="width:1em;height:1em;vertical-align:-0.15em"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M20 20l-4.7-4.7"/></svg> <span data-i18n="search.title">${escHtml(t('search.title'))}</span></span><button type="button" class="tp-close" onclick="toggleSearch()" aria-label="${escAttr(t('search.closeAria'))}" data-i18n-attr="aria-label:search.closeAria">&#x2715;</button></div>
    <input type="search" class="search-input" id="search-input" placeholder="${escAttr(t('search.placeholder'))}" oninput="onSearchInput(this.value)" onkeydown="if(event.key==='Escape'){event.preventDefault();closeSearchPanel(true);}" aria-label="${escAttr(t('search.ariaLabel'))}" data-i18n-attr="placeholder:search.placeholder;aria-label:search.ariaLabel">
    <div id="search-results" class="search-results" aria-live="polite"><div class="coach-tip" data-i18n="search.gettingReady">${escHtml(t('search.gettingReady'))}</div></div>`;
  const input = document.getElementById('search-input');
  if(input) input.focus();
  searchIndex = null;   // rebuilt each time Search opens: a built song or a Hidden switch may have come in since
  await ensureSearchIndex();
  const res = document.getElementById('search-results');
  // The student may have already typed a query while the index was still
  // loading (a real wait on slow Wi-Fi/Chromebooks, since this fetches every
  // not-yet-loaded module file) — onSearchInput's runSearch bailed out with
  // no index and never retried, so re-run their query now instead of
  // clobbering it with the generic intro tip.
  const liveQuery = document.getElementById('search-input');
  if(liveQuery && liveQuery.value.trim().length >= 2) runSearch(liveQuery.value);
  else if(res && res.querySelector('.coach-tip')) res.innerHTML = `<div class="coach-tip" data-i18n="search.intro" data-i18n-params="${escAttr(JSON.stringify({n:MODULE_MANIFEST.length}))}">${escHtml(t('search.intro',{n:MODULE_MANIFEST.length}))}</div>`;
}

/* Typing on a Chromebook fires oninput per keystroke; re-scanning the whole
   index on each one made the box feel sticky. One pass per pause instead. */
let _searchTimer = null;
function onSearchInput(v){
  clearTimeout(_searchTimer);
  _searchTimer = setTimeout(() => runSearch(v), 120);
}

/* Wrap every matched term in the snippet. Offsets come from the folded copy,
   which is length-preserving (see foldChar), so they map straight back onto
   the raw text and the accents survive in what the student reads. */
function searchHighlight(raw, terms){
  const f = searchFold(raw);
  const ranges = [];
  terms.forEach(term => {
    if(term.length < 2) return;
    let i = f.indexOf(term);
    while(i !== -1){ ranges.push([i, i + term.length]); i = f.indexOf(term, i + term.length); }
  });
  if(!ranges.length) return escHtml(raw);
  ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  // Merge overlapping/touching runs so "chord" inside "chord chart" doesn't
  // come out as two <mark>s with a seam down the middle.
  const merged = [];
  for(const r of ranges){
    const last = merged[merged.length - 1];
    if(last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }
  let out = '', at = 0;
  for(const [s, e] of merged){
    out += escHtml(raw.slice(at, s)) + '<mark class="search-mark">' + escHtml(raw.slice(s, e)) + '</mark>';
    at = e;
  }
  return out + escHtml(raw.slice(at));
}

/* One build at a time, shared by openSearchPanel and runSearch. */
let searchIndexPending = null;
function ensureSearchIndex(){
  if(searchIndex) return Promise.resolve(searchIndex);
  if(!searchIndexPending){
    searchIndexPending = buildSearchIndex()
      .then(ix => { searchIndex = ix; return ix; })
      .finally(() => { searchIndexPending = null; });
  }
  return searchIndexPending;
}

function runSearch(q){
  const res = document.getElementById('search-results');
  if(!res) return;
  /* A language switch drops the index (gc-langchange) under an open panel;
     rebuild it here, so typing works without closing and reopening the
     panel, then run what is in the box by then. */
  if(!searchIndex){
    res.innerHTML = `<div class="coach-tip" data-i18n="search.gettingReady">${escHtml(t('search.gettingReady'))}</div>`;
    ensureSearchIndex().then(() => {
      const input = document.getElementById('search-input');
      if(searchIndex && input) runSearch(input.value);
    }).catch(() => {});
    return;
  }
  const rawQ = (q || '').trim();
  q = searchFold(rawQ);
  if(q.length < 2){ res.innerHTML = `<div class="coach-tip">${escHtml(t('search.typeMore'))}</div>`; return; }
  // Commas are how people actually write a chord list ("g, c, d").
  const terms = q.split(/[\s,]+/).filter(Boolean);
  /* "G C D" — a list of known chord names — asks "what can I play with just
     these shapes?" rather than a text search. Match songs whose whole indexed
     chord set is covered by the chords the student named (knowing G, C, D
     gets you a song that uses G and C, but not one that also needs Em). Needs
     2+ terms so an ordinary word that happens to share a chord's spelling
     (e.g. "am") doesn't get hijacked. */
  // Every chord a listed song uses counts as a chord name too: D7, E7, B and Gm are not in CHORD_NAMES (it is for links).
  const chordOf = new Map(CHORD_NAME_LOOKUP);
  searchIndex.forEach(e => { if(e.kind === 'song') (e.chords || []).forEach(c => chordOf.set(c.toLowerCase(), c)); });
  const isChordQuery = terms.length >= 2 && terms.every(t => chordOf.has(t));
  let scored = [];
  let loose = false;
  if(isChordQuery){
    const known = new Set(terms.map(t => chordOf.get(t)));
    for(const e of searchIndex){
      if(e.kind !== 'song' || !e.chords || !e.chords.length) continue;
      if(!e.chords.every(c => known.has(c))) continue;
      scored.push({ e, score: e.chords.length });
    }
  } else {
    /* Rank rather than take-the-first-400: stopping the scan at 400 hits would
       mean a common word like "chord" never reached the later modules. The
       index is a few thousand short strings — scanning all of it costs under
       a millisecond. */
    const KIND_BONUS = { activity: 3, song: 3, skill: 2, set: 2, step: 0 };
    const rank = (e, needAll) => {
      const hay = e.hay, ttl = e.fTitle;
      const hits = terms.filter(t => hay.includes(t)).length;
      if(needAll ? hits < terms.length : hits === 0) return -1;
      let s = hits * 2;
      if(ttl === q) s += 14;                                  // the student typed the name
      else if(ttl.startsWith(q)) s += 8;
      else if(ttl.includes(q)) s += 5;
      if(hay.includes(q)) s += 3;                             // all terms together, in order
      if(terms.every(t => foldWordStart(ttl, t))) s += 3;
      else if(terms.every(t => foldWordStart(hay, t))) s += 2; // whole words beat mid-word
      s += KIND_BONUS[e.kind] || 0;
      return s;
    };
    for(const e of searchIndex){
      const s = rank(e, true);
      if(s >= 0) scored.push({ e, score: s });
    }
    /* Nothing matched every word — usually one extra or misspelt word in an
       otherwise fine query. Show the best partial matches instead of a dead
       end, and say that's what they are. */
    if(!scored.length && terms.length > 1){
      loose = true;
      for(const e of searchIndex){
        const s = rank(e, false);
        if(s >= 0) scored.push({ e, score: s });
      }
    }
  }
  scored.sort((a, b) => b.score - a.score || a.e.moduleNum - b.e.moduleNum || a.e.kind.localeCompare(b.e.kind));
  const LIMIT = 25;
  const total = scored.length;
  const top = scored.slice(0, LIMIT);
  if(!top.length){
    res.innerHTML = isChordQuery
      ? `<div class="coach-tip">${escHtml(t('search.noChordSongs',{chords:terms.map(t => chordOf.get(t)).join(', ')}))}</div>`
      : `<div class="coach-tip">${escHtml(t('search.noMatches',{q:rawQ}))}</div>`;
    return;
  }
  const snippet = (text) => {
    const f = searchFold(text);
    // Centre on the FIRST term that actually appears, not blindly on terms[0].
    let at = -1;
    for(const term of terms){ const i = f.indexOf(term); if(i !== -1 && (at === -1 || i < at)) at = i; }
    const start = Math.max(0, at - 30);
    let cut = text.slice(start, start + 110);
    let html = searchHighlight(cut, terms);
    if(start > 0) html = '…' + html;
    if(start + 110 < text.length) html += '…';
    return html;
  };
  const head = loose
    ? `<div class="search-count search-loose">${escHtml(t('search.loose',{q:rawQ}))}</div>`
    : `<div class="search-count">${escHtml(total > LIMIT ? t('search.countCapped',{shown:LIMIT, n:total}) : t('search.count',{n:total}))}</div>`;
  res.innerHTML = head + top.map(({e}) => {
    const where = e.kind === 'activity'
      ? t('search.whereActivity')
      : e.kind === 'song'
      ? t('nav.songs')
      : t('search.whereSet', {n:e.moduleNum, label:escHtml(tSetLabel(e.label || ''))}) +
        (e.kind === 'step' && e.secLabel ? t('search.whereSection', {section:escHtml(e.secLabel)}) : e.kind === 'skill' ? t('search.whereSkill') : '');
    const onclick = e.kind === 'activity'
      ? `searchGoActivity('${escAttr(e.activityId)}')`
      : e.kind === 'step'
      ? `searchGo(${e.moduleNum},'${e.wid}','${e.station}',${e.secIdx},${e.stepIdx})`
      : e.kind === 'skill' && e.skillNum != null
        ? `searchGoSkill(${e.moduleNum},'${e.wid}',${e.skillNum})`
        : e.kind === 'song'
          ? `searchGoSong(${jsonAttrArg(e.songKey)})`
          : `searchGoSet(${e.moduleNum},'${e.wid}')`;
    return `<button type="button" class="search-hit" onclick="${onclick}">
      <span class="search-hit-where">${where}</span>
      <span class="search-hit-text">${snippet(e.text)}</span>
    </button>`;
  }).join('');
}
async function searchGo(moduleNum, wid, station, secIdx, stepIdx){
  closeTopPanels('');
  await jumpToStep(moduleNum, wid, station, secIdx, stepIdx);
}
// Search / deep-link guard: if the jump target is gated, land the student on
// the module (their frontier) and tell them why, rather than trying to reveal a
// hidden locked panel. Returns true when it handled a locked target.
async function gatedJumpGuard(moduleNum, wid){
  const w = SETS.find(x => x.id === wid);
  if(!(w && isSetLocked(w))) return false;
  const sel = document.getElementById('module-select');
  if(sel) sel.value = String(moduleNum);
  await onModuleChange(moduleNum);
  saveProgress();
  gateToast(isModuleGateCase(w)
    ? t('gate.unlocksAfterModule', { set: tSetLabel(w.label), ...prevModuleGateParams(w) })
    : t('gate.unlocksAfter', { set: tSetLabel(w.label), prev: tSetLabel(prevSetLabel(w)) }));
  return true;
}
async function searchGoSkill(moduleNum, wid, skillNum){
  closeTopPanels('');
  if(await gatedJumpGuard(moduleNum, wid)) return;
  const sel = document.getElementById('module-select');
  if(sel) sel.value = String(moduleNum);
  await onModuleChange(moduleNum, wid);
  saveProgress();
  const w = SETS.find(x => x.id === wid);
  if(w && skillTaughtStation(w, skillNum)) showSkillLesson(wid, skillNum);
  else switchTabById(wid, 'checklist');
}
async function searchGoSet(moduleNum, wid){
  closeTopPanels('');
  if(await gatedJumpGuard(moduleNum, wid)) return;
  const sel = document.getElementById('module-select');
  if(sel) sel.value = String(moduleNum);
  await onModuleChange(moduleNum, wid);
  saveProgress();
  // onModuleChange → activateSet restored the target set's scroll (top if new).
}

/* ── 🔁 Keep practicing: every skill marked "still working on it", grouped
   by module, with a jump link back to that skill ── */
/* ── 🔁 Keep practicing: its own full-screen page — #keep-practicing in the
      URL, browser Back exits (the games-screen pattern, in the site's normal
      look). Decision + full-page treatment for My progress: 2026-07-23. ── */
/* Keep practicing is a section inside My progress (openMyProgressScreen),
   not its own page. */
async function renderKeepPracticing(){
  const bodyEl = document.getElementById('keep-practicing-body');
  if(!bodyEl) return;
  bodyEl.innerHTML = `<div class="coach-tip">${t('kp.loading')}</div>`;
  await ensureAllModuleData();
  const byModule = new Map();
  SETS.forEach(w => {
    (w.skills || []).forEach(sk => {
      if(progress[sk.id] !== 'working') return;
      const num = (sk.id.match(/-s(\d+)$/) || [])[1];
      if(!num) return;
      const g = byModule.get(w.moduleNum) || [];
      g.push({ wid: w.id, setLabel: tSetLabel(w.label), skillNum: Number(num), text: tf(sk,'text') });
      byModule.set(w.moduleNum, g);
    });
  });
  const modNums = [...byModule.keys()].sort((a, b) => a - b);
  if(!modNums.length){
    bodyEl.innerHTML = `<div class="coach-tip">${t('kp.emptyHtml')}</div>`;
    return;
  }
  bodyEl.innerHTML = modNums.map(mn => {
    const m = MODULE_MANIFEST.find(x => x.num === mn);
    const rows = byModule.get(mn).map(it =>
      `<button type="button" class="search-hit" onclick="searchGoSkill(${mn},'${it.wid}',${it.skillNum})">
        <span class="search-hit-text">${escHtml(it.text)}</span>
        <span class="search-hit-where">${escHtml(it.setLabel || '')}</span>
      </button>`).join('');
    return `<div class="kp-mod-head" role="heading" aria-level="4">${t('nav.module')} ${mn}${m ? ` — ${escHtml(tf(m,'name'))}` : ''}</div>
      <div class="search-results" style="max-height:none">${rows}</div>`;
  }).join('');
}

/* ── 🗓️ Daily Review (spaced review): a section inside My progress (see
   Keep practicing above) — not its own page. Four
   already-earned skills (progress==='gotit'), preferring ones outside the module the
   student is currently in (those are already in rotation) and weighted
   toward whichever has gone longest without a rep. This is the retention
   fix for "learned it in Module 3, lost it by Module 9" — deliberately
   named "Daily Review", not "warm-up" (WARMUP_BANK/daily5.* already own
   that word for the Daily 5 finger-gym). */
function srCandidates(){
  const all = [];
  SETS.forEach(w => (w.skills || []).forEach(s => {
    if(!s.practice || progress[s.id] !== 'gotit') return;
    const e = practiceLog[s.id];
    all.push({ sid: s.id, moduleNum: w.moduleNum, last: (e && e.last) || 0 });
  }));
  const outside = all.filter(c => c.moduleNum !== lastModuleNum);
  const pool = outside.length >= 4 ? outside : all;
  return pool.sort((a, b) => a.last - b.last).slice(0, 4).map(c => c.sid);
}
// Reads today's already-stored snapshot without computing a new one — safe
// to call before every module is loaded into SETS (srCandidates() needs the
// full catalogue to know what's "outside the current module"). Returns []
// when nothing's stored yet for today; the snapshot is only ever first
// computed by srLoadTodayIds(), from renderDailyReview(), which awaits
// ensureAllModuleData() first. Stale ids (module IS loaded, skill gone —
// content changed under the snapshot) are dropped; ids from modules not yet
// in SETS are kept — daysSinceLastRep reads practiceLog, which doesn't need
// the module file, and dropping them would let srCheckComplete's no-arg
// path judge "all reviewed" against just the loaded subset and burn the
// once-a-day bonus early.
function srStoredTodayIds(){
  const today = dayStr(new Date());
  let stored = null;
  try{ stored = JSON.parse(localStorage.getItem(_uidKey('gc-srPicks'))); }catch(e){}
  if(!(stored && stored.day === today && Array.isArray(stored.ids))) return [];
  const loaded = new Set(SETS.map(w => w.moduleNum));
  return stored.ids.filter(sid => {
    if(skillById(sid)) return true;
    // Module 1's skill ids carry no module number ('w1-s2'); every other
    // module's start 'm<N>w' ('m3w1-s2').
    const m = /^m(\d+)/.exec(sid);
    const mod = m ? +m[1] : (/^w\d+-s\d+$/.test(sid) ? 1 : null);
    return mod != null && !loaded.has(mod);
  });
}
// Today's picks are stable all day (no reshuffling as they're completed) —
// stashed per-student in localStorage, keyed on the calendar day so a new
// day naturally recomputes. Ids that no longer resolve to a skill (content
// changed under a stale snapshot) are dropped, not replaced mid-day. A short
// snapshot (fewer than 4 — the student hadn't earned enough skills when the
// page was first opened today) does top up from fresh candidates, otherwise
// day 1 would freeze "Nothing to review yet" until midnight no matter how
// many skills were earned that afternoon; already-stored picks stay put, and
// a page already completed today (bonus banked) stops growing. Only call
// this after ensureAllModuleData() — srCandidates() reads SETS directly,
// which otherwise may hold just the student's current module. canPersist:
// false skips the localStorage write — used when a module file failed to
// load, so a picks list computed from a partial catalogue can't get locked
// in for the day (same poisoning class the logPracticeRep path guards).
function srLoadTodayIds(canPersist){
  const today = dayStr(new Date());
  let stored = null;
  try{ stored = JSON.parse(localStorage.getItem(_uidKey('gc-srPicks'))); }catch(e){}
  let ids = (stored && stored.day === today && Array.isArray(stored.ids))
    ? stored.ids.filter(sid => skillById(sid))
    : null;
  if(ids === null || (ids.length < 4 && games.srBonusDay !== today)){
    const have = new Set(ids || []);
    const fresh = srCandidates().filter(sid => !have.has(sid));
    ids = (ids || []).concat(fresh).slice(0, 4);
  }
  if(canPersist !== false){
    try{ localStorage.setItem(_uidKey('gc-srPicks'), JSON.stringify({ day: today, ids })); }catch(e){}
  }
  return ids;
}
function srSkillWith(sid){
  for(const w of (SETS || [])){
    const hit = (w.skills || []).find(x => x.id === sid);
    if(hit) return { s: hit, w };
  }
  return null;
}
function srDaysLabel(sid){
  const d = daysSinceLastRep(sid);
  if(d < 0) return { key:'sr.neverSince', params:null };
  // n === 1 gets its own key — "1 days ago" / "hace 1 días" reads broken in
  // both languages (same singular split as rep.lastYesterday).
  return d === 1 ? { key:'sr.daysAgo1', params:null } : { key:'sr.daysAgo', params:{n:d} };
}
// All 4 picks reviewed today → +10 XP into the arcade meta-layer, once per
// day. Called both after every logged rep and on every Daily Review page
// open/render, so the bonus lands whether or not the student is looking at
// the page when they finish the fourth one. Without an explicit `ids` (the
// logPracticeRep path — any rep, anywhere on the site, not just Daily
// Review), this must NOT be the thing that first computes today's snapshot:
// srCandidates() needs every module loaded into SETS to know what's outside
// the student's current one, and logPracticeRep never awaits that. Reading
// only what's already stored means a rep logged before the student has ever
// opened Daily Review today is simply a no-op here — the snapshot gets
// created correctly, once, from renderDailyReview()'s awaited call instead.
function srCheckComplete(ids){
  // Same guard as bumpPracticeStreak/awardArcadeXp — the dev-bypass uid is
  // rejected by the Firestore rules, so skip the write (and the XP) rather
  // than let queueSave retry a doomed save.
  if(!currentUser || (typeof isLookOnlyUser === 'function' && isLookOnlyUser())) return;
  ids = ids || srStoredTodayIds();
  if(!ids.length || !ids.every(sid => daysSinceLastRep(sid) === 0)) return;
  const today = dayStr(new Date());
  if(games.srBonusDay === today) return;
  // Don't burn the once-a-day flag unless the XP can actually land — if
  // coach.js failed to load, leave it unclaimed so a later render retries.
  if(typeof awardArcadeXp !== 'function') return;
  games.srBonusDay = today;
  saveGames();
  awardArcadeXp(false);
}
// My progress is the merged page (openMyProgressScreen) — check ITS
// hidden state; there is no standalone Daily Review screen.
function srRefreshIfOpen(){
  const screen = document.getElementById('my-progress-screen');
  if(screen && !screen.hasAttribute('hidden') && typeof renderDailyReview === 'function') renderDailyReview();
}
// Closes the full-screen page first — reviewJump scrolls/flashes a row
// underneath it, which the student can't see while the page still covers it.
function srPracticeThis(sid, wid){
  // Closing goes through exitExploreHash → the router, which restores
  // practiceScrollTop (stashed when this page opened) — which would land on
  // top of reviewJump's scrollIntoView. Same race leaveTopPanelForSet
  // defends against, same fix: the jump owns the scroll now.
  practiceScrollTop = 0;
  closeMyProgressScreen();
  reviewJump(sid, wid);
}
async function renderDailyReview(){
  const bodyEl = document.getElementById('sr-screen-body');
  if(!bodyEl) return;
  bodyEl.innerHTML = `<div class="coach-tip">${t('kp.loading')}</div>`;
  const catalogueComplete = await ensureAllModuleData();
  const ids = srLoadTodayIds(catalogueComplete);
  srCheckComplete(ids);
  if(!ids.length){
    bodyEl.innerHTML = `<div class="coach-tip" data-i18n="sr.empty">${t('sr.empty')}</div>`;
    return;
  }
  const picks = ids.map(srSkillWith).filter(Boolean);
  const doneCount = picks.filter(p => daysSinceLastRep(p.s.id) === 0).length;
  const allDone = doneCount >= picks.length;
  const progressParams = { done: doneCount, total: picks.length };
  const rows = picks.map(p => {
    const doneToday = daysSinceLastRep(p.s.id) === 0;
    const m = MODULE_MANIFEST.find(x => x.num === p.w.moduleNum);
    const modLabel = `${t('nav.module')} ${p.w.moduleNum}${m ? ` — ${escHtml(tf(m,'name'))}` : ''} &middot; ${escHtml(tSetLabel(p.w.label))}`;
    // The recency chip is redundant with the "Reviewed today" badge once a
    // pick is done — omit it there rather than show "0 days ago".
    const last = srDaysLabel(p.s.id);
    const whenHtml = doneToday ? '' : `<span class="sr-card-when" data-i18n="${last.key}"${last.params ? ` data-i18n-params='${escAttr(JSON.stringify(last.params))}'` : ''}>${t(last.key, last.params)}</span>`;
    return `<div class="sr-card${doneToday ? ' sr-done' : ''}">
      <div class="sr-card-main">
        <div class="sr-card-text">${tf(p.s,'text')}</div>
        <div class="sr-card-meta">
          <span class="sr-card-mod">${modLabel}</span>
          ${whenHtml}
        </div>
      </div>
      ${doneToday
        ? `<span class="sr-card-check" data-i18n="sr.doneToday">${t('sr.doneToday')}</span>`
        : `<button type="button" class="sr-go-btn" onclick="srPracticeThis('${p.s.id}','${p.w.id}')" data-i18n="sr.go">${t('sr.go')}</button>`}
    </div>`;
  }).join('');
  bodyEl.innerHTML =
    `<div class="sr-tagline" data-i18n="sr.tagline">${t('sr.tagline')}</div>
    <div class="sr-progress" data-i18n="sr.progress" data-i18n-params='${escAttr(JSON.stringify(progressParams))}'>${t('sr.progress', progressParams)}</div>
    ${allDone ? `<div class="sr-alldone" data-i18n="sr.allDone">${t('sr.allDone')}</div>` : ''}
    <div class="sr-cards">${rows}</div>`;
}
/* ── 📊 My progress: Daily Review, then Keep practicing, then done/total for
   every module + a total mastered count — three sections, one full-screen
   page, #my-progress in the URL, Back exits. ── */
// Second tap scrolls to the top — see toggleSongsHub.
function toggleMyProgress(){
  const screen = document.getElementById('my-progress-screen');
  if(!screen) return;
  if(screen.hasAttribute('hidden')) goExploreHash('my-progress');
  else scrollPaneTop(true);
}
function openMyProgressScreen(){
  const screen = document.getElementById('my-progress-screen');
  if(!screen || !screen.hasAttribute('hidden')) return;
  closeTopPanels('my-progress');
  screen.removeAttribute('hidden');
  syncExploreNav();
  const exit = screen.querySelector('.page-exit, .page-title');
  if(exit) exit.focus();
  // Three sections, three render calls — Daily Review first (it carries the
  // once-a-day bonus, so it shouldn't be buried), then Keep practicing, then
  // the module-by-module tally.
  renderDailyReview();
  renderKeepPracticing();
  renderMyProgress();
}
function closeMyProgressScreen(){
  if(location.hash === '#my-progress'){ exitExploreHash(); return; }  // the router finishes the job
  mpClosePanel();
}
function mpClosePanel(){
  const screen = document.getElementById('my-progress-screen');
  const wasOpen = screen && !screen.hasAttribute('hidden');
  if(screen) screen.setAttribute('hidden', '');
  const btn = document.getElementById('my-progress-btn');
  if(btn && wasOpen) btn.focus();   // return focus to where the page was opened
  syncExploreNav();
}
function renderMyProgress(){
  const bodyEl = document.getElementById('my-progress-body');
  if(!bodyEl) return;
  let totalDone = 0, totalAll = 0;
  const rows = MODULE_MANIFEST.map(m => {
    const { done, total } = moduleCompletion(m);
    totalDone += done; totalAll += total;
    const pct = total ? Math.round(done / total * 100) : 0;
    /* The module name opens that module
       — same path as the Songs hub's module links (songHubGoModule). A
       locked module opens the same way the picker would open it. */
    return `<div style="padding:10px 0;border-bottom:1px solid var(--border)">
      <button type="button" class="mp-mod-link" onclick="songHubGoModule(${m.num})" title="${escAttr(t('progress.openModule', {n: m.num}))}">${t('nav.module')} ${m.num} — ${escHtml(tf(m,'name'))} <span aria-hidden="true">&rarr;</span></button>
      <div class="prog-wrap"><div class="prog-row"><div class="prog-bg"><div class="prog-fill" style="width:${pct}%"></div></div><div class="prog-lbl">${done} / ${total}</div></div></div>
    </div>`;
  }).join('');
  const totalPct = totalAll ? Math.round(totalDone / totalAll * 100) : 0;
  const overallRow = `<div style="padding:10px 0;border-bottom:1px solid var(--border)">
      <div style="font-size:0.875rem;font-weight:600">${t('progress.overall')}</div>
      <div class="prog-wrap"><div class="prog-row"><div class="prog-bg"><div class="prog-fill" style="width:${totalPct}%"></div></div><div class="prog-lbl">${totalDone} / ${totalAll}</div></div></div>
    </div>`;
  bodyEl.innerHTML = `<div class="coach-tip" data-i18n="progress.skillsMastered" data-i18n-params="${escAttr(JSON.stringify({done:totalDone,total:totalAll,modules:MODULE_MANIFEST.length}))}">${t('progress.skillsMastered',{done:totalDone,total:totalAll,modules:MODULE_MANIFEST.length})}</div>
    <div class="card">${overallRow}${rows}</div>`;
  if(typeof applyI18n === 'function') applyI18n(bodyEl);
  // Practice minutes tiles, bars and the 8-week grid (hidden unless uiOn).
  if(window.PM) PM.renderProgress(document.getElementById('pm-progress'));
}

/* ── ✓ In-Class Activities: teacher-curated, day-specific work pushed out
   alongside the self-paced modules ── An explore page in the main column
   (#class-activities), same plumbing as its rail neighbours above (see
   EXPLORE_PAGES). Which activities a student sees is set on the teacher
   console: the board, release dates, Hidden, Who, Archive and Delete
   (caIsVisible, app/activities-2.js). Own lightweight renderer (not the .dp
   station-card builder): activities
   are simple enough that reusing the station machinery would drag in focus
   mode, the footer gate and stepper logic for no benefit. */
// Second tap scrolls to the top — see toggleSongsHub. An open card stays open.
function toggleClassActivities(){
  const screen = document.getElementById('class-activities-screen');
  if(!screen) return;
  if(screen.hasAttribute('hidden')) goExploreHash('class-activities');
  else scrollPaneTop(true);
}
function closeClassActivitiesScreen(){
  // Base compare: a deep link ('#class-activities/ca-15') is the same page.
  if(exploreHashBase(location.hash) === '#class-activities'){ exitExploreHash(); return; }  // the router finishes the job
  caClosePanel();
}
function caClosePanel(keepFocus){
  const screen = document.getElementById('class-activities-screen');
  const wasOpen = screen && !screen.hasAttribute('hidden');
  if(screen) screen.setAttribute('hidden', '');
  const btn = document.getElementById('class-activities-btn');
  // Return focus to where the page was opened — unless the caller is moving
  // it somewhere itself (resumeGoModule focuses the set it opened).
  if(btn && wasOpen && keepFocus !== true) btn.focus();
  /* A Shuffle Drill in an activity step keeps its countdown interval (and any
     pending "next card" timeout) running once this screen is merely hidden —
     nothing rebuilds it on the way out. Same teardown, and same reasoning, as
     the set-switch in switchTabById; a no-op for drills not mid-round. */
  if(typeof sdAbortAll === 'function') sdAbortAll();
  if(typeof dkErAbortAll === 'function') dkErAbortAll();   // the Card Deck and Ear Spark rounds too
  /* Same reasoning for an exit check mid-run: its stimulus auto-plays, so
     closing the screen while a line is sounding would leave the notes
     ringing over whatever the student opened next.
     stopCardAudio(), not stopAllDemoAudio(): notes ringing out
     of a screen that is gone are this page's mess to clean up, but the FAB
     metronome belongs to the student and rides along to whatever they open
     next — it is on every screen, with its own Stop. fab-tools.js already
     draws exactly this line for dismissing a popup ("the student shouldn't
     silently lose the click they're practicing to"), so navigating away
     should not be stricter than that. */
  if(typeof stopCardAudio === 'function') stopCardAudio();
  syncExploreNav();
}
function openClassActivitiesScreen(focusId){
  const screen = document.getElementById('class-activities-screen');
  if(!screen) return;
  if(screen.hasAttribute('hidden')){
    closeTopPanels('class-activities');
    /* The set underneath goes out of sight: its Shuffle, Card Deck or Ear Spark round goes back to Start and its Play
       tab line stops, as on a set switch (the set panels only, app/drills.js and stopSetPanelSeq in app/shell.js).
       closeTopPanels does nothing here when no page was open, and the router's caClosePanel is the other pages' path. */
    if(typeof sdAbortAll === 'function') sdAbortAll('.week-panel');
    if(typeof dkErAbortAll === 'function') dkErAbortAll('.week-panel');
    stopSetPanelSeq();
    screen.removeAttribute('hidden');
    syncExploreNav();
    const exit = screen.querySelector('.page-exit, .page-title');
    if(exit) exit.focus();
  }
  /* Already open is not "nothing to do": a second deep link (a student
     tapping the next check's URL while this page is up) still has to move
     the page to that card, so the focus pass runs either way. */
  if(focusId) caFocusActivity(focusId);
  else { caLinkMissingId = null; renderClassActivities(); }
}
