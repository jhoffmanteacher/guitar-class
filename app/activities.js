/* ── Deep link to ONE activity: '#class-activities/ca-15' ──
   The link posted in Classroom for a specific exit check. Opens the
   Class activities page with that card expanded and scrolled to; the rest of
   the archive is still under it, so a mistyped or not-yet-published id is a
   note at the top of a working page rather than a dead end. Copy one from
   the teacher console's Class activities table ("Copy link"). */
let caLinkMissingId = null;   // an id from the URL that isn't on the page
/* A card merged into another (RETIRED IDS, class-activities.js): a saved link to the old id opens the card it went
   into. ca-34, the Las Mañanitas chord ladder, is ca-35's help ladder since 2026-12-07. ca-38, ca-44 and ca-45, the
   "Lyrics and Chords" cards, are the Lyrics/Chords views of ca-29, ca-30 and ca-33 since 2026-12-13: an old link
   opens that view (caMergedOpenLyrics). */
const CA_MERGED_IDS = { 'ca-34': 'ca-35', 'ca-38': 'ca-29', 'ca-44': 'ca-30', 'ca-45': 'ca-33' };
/* The Lyrics view, for this page only. ca-29 opens on Lyrics only on its own recording (Jimi Hendrix; Neil Young's
   has Tab only), so a viewer whose pick is Neil sees Jimi on this card (caRecordingThisPage, memory only); the stored
   pick (caRecordingModes) is not touched. The next open by any other way (caFocusActivity: the card's own link, the
   Songs page, search) drops it, and so does a reload, so those open on Neil again. */
function caMergedOpenLyrics(id){
  const a = (window.CLASS_ACTIVITIES || []).find(x => x.id === id);
  if(!a || typeof caCardViewList !== 'function') return;
  if(caHasRecordingVersions(a) && caRecordingMode(a) !== a.recording) caRecordingThisPage[a.id] = a.recording;
  if(caCardViewList(a).includes('lyrics')) caCardViewModes[a.id] = 'lyrics';
  else delete caRecordingThisPage[a.id];
}
function caFocusActivity(id){
  if(Object.prototype.hasOwnProperty.call(CA_MERGED_IDS, id)){ id = CA_MERGED_IDS[id]; caMergedOpenLyrics(id); }
  // A normal open: the viewer's own recording again, not an old link's (caMergedOpenLyrics).
  else delete caRecordingThisPage[id];
  // A "Play Along now" card opens here too, from the Songs page — see
  // caIsPlayAlongOnly — and so does a pinned one, from the Keep practicing row,
  // and, for the signed-in teacher only, one students can't see (caIsTeacherPeek).
  const found = (window.CLASS_ACTIVITIES || []).find(a => a.id === id && (caIsVisible(a) || caIsPlayAlongOnly(a) || caPinReachable(a) || caIsTeacherPeek(a)));
  /* A link to a built song ('sb-', app/builtsongs.js) that came before the songs did: the page shows no "not posted"
     note yet, and this runs again once the merge is done (then the card, or the usual note). */
  if(!found && builtSongWait(id, () => caFocusActivity(id))){ caLinkMissingId = null; renderClassActivities(); return; }
  caLinkMissingId = found ? null : id;
  caOpenId = found ? id : caOpenId;
  renderClassActivities();
  if(!found) return;
  /* Unless it's one of Today's cards, the card lives inside the "Unfinished
     activities" or "Completed activities" <details>. The render above
     already opened that fold around the open card (caOpenId); this keeps it
     open after the card closes. Decided after the render, from caTodayIds,
     so a finished card shown in Today doesn't open a Completed
     fold it isn't in. */
  if(!caTodayIds.includes(id)){
    if(classActivities[id] === true) caFinishedOpen = true; else caTodoOpen = true;
  }
  /* Not on an update reload that is putting this address back
     (swResumeRouting, app/boot.js): the restore scrolls the page to where
     the student had it, and this scroll would undo it, card back at the top.
     With no note, it still runs. */
  if(!swResumeRouting) caScrollToActivity(id);
}
/* Bring one card to the top of whatever is actually scrolling — the .main
   pane on a laptop, the document on a phone — without this needing to know
   which. Twice on purpose: the first pass runs a frame after the cards are
   written, and the second at 350ms catches the case that made a cold deep
   link land short — arriving straight from a page load, .main's own height
   is still settling (the explore-open swap, web fonts) while the first
   scroll is animating, so it stops partway. A second scroll to a card
   already in place is a no-op. */
function caScrollToActivity(id){
  const go = () => {
    const card = document.querySelector(`.ca-card[data-id="${CSS.escape(id)}"]`);
    if(!card) return;
    /* The open card stops just under the sticky bar. The bar is one row or,
       once it no longer fits and wraps (styles.css, "Maximize the view"),
       two — at any window width, not only a phone's — so measure it here
       rather than trust the CSS scroll-margin-top guess. */
    const screen = card.classList.contains('ca-solo-card') ? card.closest('.ca-screen') : null;
    const topbar = screen ? screen.querySelector('.page-topbar') : null;
    card.style.scrollMarginTop = topbar ? topbar.offsetHeight + 'px' : '';
    card.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
  };
  requestAnimationFrame(go);
  setTimeout(go, 350);
}
// Which activity card is expanded, so a re-render (Mark complete, language
// switch) doesn't collapse the one the student is looking at.
let caOpenId = null;
/* The id of the Today hero: the newest REQUIRED pending card, whatever its
   date, else the newest optional one; never a card the teacher cleared for
   this student (required and unfinished first — see
   pendingPool in renderClassActivities()); null when nothing but cleared
   cards is pending.
   Set fresh by renderClassActivities() each render. Read by the resume
   card (hidden while a hero is pending) and the "next up" toast. The card
   stays COLLAPSED by default like every other card — nothing here forces
   it open. */
let caStartHereId = null;
/* Today's group: every visible card released today or yesterday
   (caTodayWindow), pending ones first, then finished ones, shown done. No cap.
   caTodayIds is every card in the group, the finished ones included; the
   hero (caStartHereId) is always the FIRST pending card on the page: Today's required cards come
   before its optional ones, and an older required hero that something would sit above is drawn first in Today
   with its date chip (renderClassActivities, "THE TOP CARD IS THE HERO"). */
let caTodayIds = [];
// Non-interactive whole-activity progress dots, drawn only for the Today
// cards — distinct from repDotsHtml (a TAPPABLE rep counter under one
// got-it-when line): this is a summary of every step in caStepDone, drawn
// once, never clicked. Checks are excluded (no per-step ticks to
// summarize), and so is a finished Today card (it shows its ✓ instead).
function caHeroDotsHtml(a){
  // A Level up's card opened in a Today card's slot (caSwap) keeps the dots.
  if(a.kind === 'check') return '';
  if(!caIsSwapIn(a) && (!caTodayIds.includes(a.id) || classActivities[a.id] === true)) return '';
  // A practice card's dots are its checks (caTickKeys), a ladder's its steps.
  const keys = caTickKeys(a);
  if(!keys.length) return '';
  const dots = keys.map(k => `<span class="ca-hero-dot${caStepDone[k] === true ? ' f' : ''}"></span>`).join('');
  return `<span class="ca-hero-dots" aria-hidden="true">${dots}</span>`;
}
// Plain text, first sentence only — html is trusted content (module/activity
// intros), so tags are stripped before hunting for the sentence break. Used
// for the hero's collapsed blurb; the full intro still shows once opened.
function caFirstSentence(html){
  const txt = (html || '').replace(/<[^>]+>/g, '');
  const m = /^(.*?[.!?])(\s|$)/.exec(txt);
  return (m ? m[1] : txt).trim();
}
/* ── Soft nudge on Mark complete ──
   Marking done with fewer than all steps ticked THIS SESSION shows an
   inline confirm in place of the button — never a confirm() dialog, and
   never a lock: "Keep going" just re-shows the plain button, "Mark
   complete" finishes exactly like today. caStepDone is saved to the
   student's progress (see its declaration), so a reload never wipes the
   ticks — the rule is still simply ticks < steps, always. */
let caNudgeId = null;
function caMarkClick(id){
  const a = (window.CLASS_ACTIVITIES || []).find(x => x.id === id);
  // A practice card counts its numbered checks — Level up is extra
  // (caRequiredTickKeys); a ladder counts every step.
  const req = a ? caRequiredTickKeys(a) : [];
  if(!a || classActivities[id] === true || !req.length){ caToggleComplete(id); return; }
  if(caTickCount(req) >= req.length){ caToggleComplete(id); return; }
  caNudgeId = id;
  caOpenId = id;
  renderClassActivities();
}
function caNudgeKeepGoing(){ caNudgeId = null; renderClassActivities(); }
function caNudgeConfirm(id){ caNudgeId = null; caToggleComplete(id); }
/* ── Free play, once there's nothing left pending (practice-chunks work
   order, 2026-09-19, item 2f superseded the original one-time dismissible
   strip) ── caFreePlayHeroHtml() replaces the hero card itself whenever
   pendingCount is 0 and something has actually been finished — a steady
   page state, not an event, so it needs no arm/dismiss bookkeeping: it
   shows itself exactly when there's nothing else to show, and stops the
   moment a new activity goes live and becomes the next hero.
   Games and songs, not a timer (Jonathan, 2026-12-19: "Show games and song
   options instead"): up to three games (only while this student has the
   arcade, gamesAccessOn) and up to three play-along songs they can open
   now, Core first, one tap each, with "All games" / "All songs" after them. */
/* The three games offered: the keys are GAMES_META rows (coach-hub.js, loaded
   on demand, so the titles are named here by their i18n key); checks.mjs
   pins that each key is still a hub game. One needs a guitar in hand and
   grades nothing, the other two need neither a guitar nor the mic. */
const CA_FREEPLAY_GAMES = [
  { key: 'roulette', titleKey: 'games.rr.title' },
  { key: 'blitz',    titleKey: 'games.cb.title' },
  { key: 'strum',    titleKey: 'games.sh.title' },
];
const CA_FREEPLAY_MAX = 3;
/* The songs offered: the Core songs' best play-along cards first (songsCoreBestCard opens one even before it is
   assigned, so a Core tile is always openable), then the Songs page's own library songs, until there are three.
   [{id, name}], at most CA_FREEPLAY_MAX. */
function caFreePlaySongs(){
  const out = [];
  const seen = new Set();
  const add = (a, name) => { if(a && !seen.has(a.id) && out.length < CA_FREEPLAY_MAX){ seen.add(a.id); out.push({ id: a.id, name }); } };
  SONG_JOURNEYS.forEach(sj => add(songsCoreBestCard(sj.id), sj.name));
  (window.CLASS_ACTIVITIES || []).forEach(a => {
    if(out.length >= CA_FREEPLAY_MAX || !caIsLibrarySong(a) || a.view !== 'card' || !caForMe(a)) return;
    const full = caTitle(a), cut = full.indexOf(' \u2014 ');
    add(a, cut > 0 ? full.slice(0, cut) : full);
  });
  return out;
}
function caFreePlayHeroHtml(){
  const games = gamesAccessOn ? CA_FREEPLAY_GAMES.slice(0, CA_FREEPLAY_MAX) : [];
  const songs = caFreePlaySongs();
  const textKey = games.length && songs.length ? 'ca.freePlayText' : songs.length ? 'ca.freePlayTextSongs' : games.length ? 'ca.freePlayTextGames' : 'ca.freePlayTextNone';
  const row = (labelKey, buttons, allKey, allClick) => `<div class="ca-freeplay-row">
      <span class="ca-freeplay-label">${escHtml(t(labelKey))}</span>
      <div class="ca-freeplay-actions">${buttons}<button type="button" class="ca-freeplay-all" onclick="${allClick}">${escHtml(t(allKey))} &rarr;</button></div>
    </div>`;
  const gameBtns = games.map(g => `<button type="button" class="btn-out" onclick="caFreePlayGame(${jsonAttrArg(g.key)})">${escHtml(t(g.titleKey))}</button>`).join('');
  const songBtns = songs.map(sg => `<button type="button" class="btn-out" onclick="songsHubOpenCard(${jsonAttrArg(sg.id)})">${escHtml(sg.name)}</button>`).join('');
  return `<div class="ca-card ca-card--hero ca-freeplay-hero">
    <h3 class="ca-freeplay-title">${escHtml(t('ca.caughtUpTitle'))}</h3>
    <p class="ca-freeplay-text">${escHtml(t(textKey))}</p>
    ${games.length ? row('nav.games', gameBtns, 'games.common.allGames', "goExploreHash('games')") : ''}
    ${songs.length ? row('nav.songs', songBtns, 'ca.freePlayAllSongs', "goExploreHash('songs')") : ''}
  </div>`;
}
// A game from the caught-up card: goExploreHash('games') and this both call the SAME cached ensureCoachJs() promise
// (loadScriptsInOrder), so their .then callbacks run in the order they were attached: the hash router's
// openGamesScreen (which opens on 'hub') always resolves before this one, so gamesOpenGame(key) here (coach-hub.js:
// a usage count, then gamesShow) reliably has the last word.
function caFreePlayGame(key){
  goExploreHash('games');
  ensureCoachJs().then(() => { if(exploreHashBase(location.hash) === '#games' && typeof gamesOpenGame === 'function') gamesOpenGame(key); }).catch(() => {});
}
/* ── A QUIZ TO PASS, AND THE CARD IT OPENS (Jonathan, 2026-12-22) ──
   A step whose drill is a quiz to pass (type 'tunequiz', app/tunequiz.js: ca-92's last step) is finished only by passing:
   no "Got it", no Mark complete until then. The pass is `<id>:pass` in caSteps, apart from the ticks, so un-marking the
   card later never takes it back. `needsPass: '<id>'` on another card (ca-101) keeps that card's steps shut until the
   pass: it stays on the page and says what opens it. A progress read that failed, a teacher and the dev bypass are never
   locked out, and neither is a student who already finished the card. */
function tuneQuizPassKey(id){ return `${id}:pass`; }
function tuneQuizPassed(id){ return caStepDone[tuneQuizPassKey(id)] === true; }
function caIsPassStep(step){ return !!(step && step.drill && step.drill.type === 'tunequiz'); }
function caMustPass(a){ return !!(a && (a.steps || []).some(caIsPassStep) && !tuneQuizPassed(a.id)); }
function caNeedsPass(a){
  if(!a || !a.needsPass || tuneQuizPassed(a.needsPass) || classActivities[a.id] === true) return false;
  return !(progressLoadFailed || isGatePreviewer());
}
/* A quiz step's own tick counts only with the pass: ca-92 had four other steps before 2026-12-22, under the same keys. */
function caStepIsDone(a, si){ return caStepDone[`${a.id}:${si}`] === true && !(caIsPassStep((a.steps || [])[si]) && caMustPass(a)); }
function caLockOpener(a){
  const first = (window.CLASS_ACTIVITIES || []).find(x => x.id === a.needsPass);
  return { first, can: !!first && caIsVisible(first) };
}
/* Why the card is shut: on Today's big card (caWhereLine) and in the card; a one-line row in a fold shows the title only. */
function caLockedLine(a){
  const { first, can } = caLockOpener(a);
  return t(can ? 'ca.needsPass' : 'ca.needsPassAsk', { name: first ? caTitle(first) : '' });
}
function caLockedBodyHtml(a){
  const { first, can } = caLockOpener(a);
  return `<div class="ca-card-body"><p class="ca-needs-pass">${escHtml(caLockedLine(a))}</p>`
    + (can ? `<button type="button" class="ca-mark-btn" onclick="caFocusActivity(${jsonAttrArg(first.id)})">${escHtml(t('ca.needsPassOpen'))}</button>` : '') + '</div>';
}
function caMarkRowHtml(a, done, markLabel){
  if(!done && caMustPass(a)) return '';
  /* An extra song (the Songs page's "More Play Along songs", caIsLibraryCard)
     has no Mark complete: it is extra, there is nothing to finish. */
  if(caIsLibraryCard(a)) return '';
  // Focus view: Mark complete waits for the last step.
  // An already-complete card keeps it on every step, so it can be un-marked.
  if(caIsFocus(a) && !done && caRoutePos(a, caFocusIdx(a)) < caRoute(a).length - 1) return '';
  /* --finish: the "I'm done" buttons are green site-wide (with
     "Got it — next step" and the module ladder's "Mark done"). .ca-mark-btn
     alone stays orange for its other uses (exit-check Start/Retake, the
     free-play timer). */
  if(caNudgeId !== a.id){
    return `<button type="button" class="ca-mark-btn ca-mark-btn--finish ${done ? 'done' : ''}" onclick="caMarkClick('${escAttr(a.id)}')">${escHtml(markLabel)}</button>`;
  }
  const req = caRequiredTickKeys(a);
  const total = req.length;
  const ticks = caTickCount(req);
  return `<div class="ca-nudge">
    <p class="ca-nudge-text">${escHtml(t('ca.nudgeText', {ticks, total}))}</p>
    <div class="ca-nudge-actions">
      <button type="button" class="btn-out" onclick="caNudgeKeepGoing()">${escHtml(t('ca.keepGoing'))}</button>
      <button type="button" class="ca-mark-btn ca-mark-btn--finish" onclick="caNudgeConfirm('${escAttr(a.id)}')">${escHtml(t('ca.markComplete'))}</button>
    </div>
  </div>`;
}
/* The chunk-size meta line under a collapsed card's title — how big a bite
   this is before the student opens it. Step count and the optional
   authored `minutes` are stable;
   the done count is read from caStepDone, which is saved to the
   student's progress (see the declaration) — shown only once it's above zero so a fresh card doesn't
   claim "0 done". */
function caChunkMetaHtml(a){
  // No step count and no done count on any card. What is left: the Optional
  // tag, minutes if any, and the Today card's progress dots
  // (caHeroDotsHtml).
  const head = a.minutes ? [t('ca.aboutMin', {n: a.minutes})] : [];
  const dotsHtml = caHeroDotsHtml(a);
  const inner = caOptionalTagHtml(a) + head.map(escHtml).join(' &middot; ') + dotsHtml;
  return inner ? `<div class="ca-chunk-meta">${inner}</div>` : '';
}
function caCheckMetaHtml(a){
  const n = ecItems(a).length;
  if(!n) return caOptionalTagHtml(a) ? `<div class="ca-chunk-meta">${caOptionalTagHtml(a)}</div>` : '';
  return `<div class="ca-chunk-meta">${caOptionalTagHtml(a)}${escHtml(n === 1 ? t('ca.checkMeta1') : t('ca.checkMeta', {n}))}</div>`;
}
/* The "Optional" tag at the head of a card's meta line — the student-side
   half of the console's Optional switch (optionalActivityIds). Both meta
   builders above carry it, so the hero and the plain card, activity and
   check, all get it from one place. */
/* Grey edge ("ca-card--optional") for every card that shows the Optional tag
   and the student hasn't done — list cards, Today cards and exit checks alike.
   Not for a CAS student: every card is optional for them, and
   fading the whole list would make nothing stand out. */
function caQuietOptional(a, done){
  return !done && !caStudentIsCAS() && caIsOptional(a);
}
function caOptionalTagHtml(a){
  if(!caIsOptional(a)) return '';
  return `<span class="ca-optional-tag" data-i18n="ca.optional" title="${escAttr(t('ca.optionalTitle'))}" data-i18n-attr="title:ca.optionalTitle">${escHtml(t('ca.optional'))}</span>`;
}
/* ── The Today hero (Chromebook rail work order, item 2f) ──────────────
   The ONE card renderClassActivities() singles out (caStartHereId) gets its
   OWN summary markup — a two-column header (text left, a step-figure
   thumbnail over a big "Start →"/"Keep going →" call-to-action right) —
   built here rather than through caActivityCardHtml/caCheckCardHtml. The
   BODY is identical to the plain card (one caCardBodyBlockHtml,
   same caCheckBodyHtml for a check), so opening it is exactly the same
   card everyone else eventually opens; only the collapsed header differs.
   Collapsed by default — the CTA span carries no
   onclick of its own, so a click anywhere in the summary (thumbnail, CTA,
   title) just triggers the native <summary> toggle, same as every other
   card's collapsed row. */
function caHeroThumbHtml(a){
  const step = (a.steps || []).find(s => s.figure);
  if(!step) return '';
  // Decorative — the same image (with its real alt text) renders again once
  // the card is open, inside the actual step; a duplicate caption here would
  // just be announced twice.
  return `<span class="ca-hero-thumb"><img src="${escAttr(step.figure)}" alt="" width="640" height="244" loading="lazy"></span>`;
}
/* ── The hero card's tag line ─────────────────────────────────────────
   The label ("Today's activity" / "Unfinished") and the date are said ONCE
   above the Today group (caTodayHeadHtml), so a Today card keeps only what that
   heading cannot say for it: an exit check's own "Exit check" tag. Every
   other card draws no tag line at all. A Today card dated on another day
   than the heading's carries that date as a chip (the chipIso
   argument of caHeroCardHtml/caHeroCheckHtml), drawn just above this tag.

   The heading is always "Today's activity", dated today (the group is
   today's and yesterday's cards). */
function caStartHereTagHtml(a){
  return a.kind === 'check'
    ? `<span class="ca-start-tag ca-start-tag--check" data-i18n="check.prefix">${escHtml(t('check.prefix'))}</span>`
    : '';
}
// A Today card's own release date, when it differs from the heading's —
// the same .ca-chip the Unfinished fold's rows carry. '' draws nothing.
function caHeroChipHtml(iso){
  const label = typeof iso === 'string' ? caFormatDate(iso) : '';
  return label ? `<span class="ca-chip">${escHtml(label)}</span>` : '';
}
/* The heading over the Today group: the same words a hero
   card's tag carried, said once for the whole group. `day` is the
   date today: the group holds today's and
   yesterday's cards, and yesterday's wear their own date chip. */
function caTodayHeadHtml(day){
  const dateLabel = caFormatDate(day);
  const date = dateLabel ? `<span class="ca-today-date">${escHtml(dateLabel)}</span>` : '';
  return `<div class="ca-today-head" role="heading" aria-level="3"><span class="ca-today-label" data-i18n="ca.startHere">${escHtml(t('ca.startHere'))}</span>${date}</div>`;
}
/* "#16" ahead of a card's title, quiet: a "#16 - " in the
   title's own weight would put a hyphen beside the title's em dash
   ("#17 - "the cure" — The Whole Song"). The number is the board's teaching
   order (caNumber). */
function caNumHtml(num){
  return num ? `<span class="ca-num">#${escHtml(String(num))}</span> ` : '';
}
/* The .ca-card-body both card shapes share — the plain card and the hero
   (caActivityCardHtml / caHeroCardHtml) differ only in their <summary>.
   A practice card (view:'card') draws its own body, caCardBodyHtml, and
   keeps its steps as the help ladder inside it. */
function caCardBodyBlockHtml(a, done, focus, card){
  /* A quick song (view:'quick', app/quicksongs.js): its directions line and its sheet, nothing else (no steps, no
     mark row: a library song is never marked done). */
  if(a.view === 'quick') return `<div class="ca-card-body">${caIntroHtml(a, false, 0)}${qsViewHtml(a)}</div>`;
  if(caNeedsPass(a)) return caLockedBodyHtml(a);
  const openStepIdx = focus ? caFocusIdx(a)
    : caStepOpen[a.id] !== undefined ? caStepOpen[a.id] : caDefaultOpenStep(a);
  /* A paths activity (caHasPaths) before the student has picked: the chooser
     stands where the steps go, and the intro shows above it as on Step 1. */
  const chooser = !card && caChooserUp(a);
  const steps = a.steps || [];
  const route = caRoute(a);   // flat step indices on the student's route — see PATHS
  const stepsHtml = (card || chooser) ? '' : route.map((si, pos) => caStepHtml(a, steps[si], si, si === openStepIdx, caStepIsDone(a, si), { pos, total: route.length })).join('');
  const markLabel = done ? t('ca.completed') : t('ca.markComplete');
  return `<div class="ca-card-body">
      ${card ? caCardBodyHtml(a) : caChordSwitchHtml(a) + caKeySwitchHtml(a) + caIntroHtml(a, focus, chooser ? 0 : openStepIdx)}
      ${chooser ? caPathChooserHtml(a) : stepsHtml && focus ? caStepRowHtml(a, openStepIdx) : caPathRowHtml(a)}
      ${stepsHtml ? `<ol class="ca-steps">${stepsHtml}</ol>` : ''}
      ${chooser ? '' : caMarkRowHtml(a, done, markLabel)}
    </div>`;
}
/* The card sits under caTodayHeadHtml, which carries the label and the date —
   see caStartHereTagHtml. No 🖨 on the collapsed row: the open
   card's bar has it (caSyncTopbar). */
/* ── Kind pictures (Look 1, Part 2, Jonathan, 2026-11-17: "two columns, each
   row with a small picture for its kind") ── Decoration only: aria-hidden,
   no words, drawn inline (no image file, so nothing for sw.js). Three kinds:
   a play-along card (view:'card') a note, a step ladder with a strum
   pattern down / up arrows, everything else (drills, tabs, exit checks)
   bars. Shown on the Today tiles and the Unfinished rows (styles.css scopes
   it there); the Completed fold does not draw it. */
const CA_KIND_SVG = {
  song: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  strum: '<path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/>',
  other: '<path d="M6 20V11M12 20V4M18 20v-6"/>',
};
function caKind(a){
  if(a && a.kind !== 'check' && caIsCard(a)) return 'song';
  if(a && (a.steps || []).some(s => s && s.strum)) return 'strum';
  return 'other';
}
function caKindPicHtml(a){
  const k = caKind(a);
  return `<span class="ca-kind ca-kind--${k}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${CA_KIND_SVG[k]}</svg></span>`;
}
/* A Today tile's "where you are" line (Look 1, Part 2): for a ladder, the
   first step not yet done on the student's route, "Step 2 of 4: D5" (the
   step's name as the Part 1 step buttons show it, caStepShortName), or the
   last step once all are ticked. '' for a practice card, an exit check, a
   paths activity before its path is picked, a one-step ladder, or a ladder
   nobody has started whose step has no name: the tile then shows the
   intro's first sentence as before. */
function caWhereLine(a){
  if(!a || a.kind === 'check' || caIsCard(a) || caChooserUp(a)) return '';
  if(caNeedsPass(a)) return caLockedLine(a);
  const route = caRoute(a);
  // A one-step ladder (ca-52) and the path picker (no route yet) keep the intro.
  if(route.length < 2) return '';
  const next = caDefaultOpenStep(a);
  const si = next >= 0 ? next : route[route.length - 1];
  const name = caStepShortName((a.steps || [])[si]);
  const started = caTickCount(caTickKeys(a)) > 0;
  if(!name && !started) return '';
  const head = t('ca.focusStepOf', { n: route.indexOf(si) + 1, total: route.length });
  return name ? `${head}: ${name}` : head;
}
function caHeroCardHtml(a, chipIso = ''){
  if(a.kind === 'check') return caHeroCheckHtml(a, chipIso);
  a = caView(a);   // power-chord version when the switch says so — see caView
  const open = caOpenId === a.id;
  const done = classActivities[a.id] === true;
  // Focus view always has exactly one step open (caFocusIdx); the accordion
  // can have none (-1).
  const focus = caIsFocus(a);
  // A practice card (view:'card') draws its own body — caCardBodyHtml — and
  // keeps its steps as the help ladder inside it.
  const card = caIsCard(a);
  const titleHtml = caNumHtml(caNumber(a)) + escHtml(caTitle(a));
  const where = caWhereLine(a);   // "Step 2 of 4: D5" for a ladder (Look 1, Part 2)
  const blurb = where || caFirstSentence(tf(a, 'intro'));
  const doneAny = caTickCount(caTickKeys(a)) > 0;
  const ctaKey = doneAny ? 'ca.heroKeepGoing' : 'ca.heroStart';
  /* The CTA hides itself once the card is open (CSS, .ca-card--hero[open]) —
     "Start →" over an already-open step ladder reads as a second, unstarted
     thing to do. With no thumbnail there is
     nothing left in the right-hand column, so the column goes too rather
     than holding a 210px hole open. */
  const thumbHtml = caHeroThumbHtml(a);
  return `<details class="ca-card ca-card--hero${focus ? ' ca-card--focus' : ''}${card ? ' ca-card--practice' : ''}${caQuietOptional(a, done) ? ' ca-card--optional' : ''}" ${open ? 'open' : ''} data-id="${escAttr(a.id)}" ontoggle="caOnToggle(this)">
    <summary class="ca-card-summary ca-hero-summary" onclick="caCardMarkOpening(this)">
      ${caKindPicHtml(a)}
      <div class="ca-hero-main">
        ${caHeroChipHtml(chipIso)}${caStartHereTagHtml(a)}
        <div class="ca-hero-title" role="heading" aria-level="3">${titleHtml}</div>
        ${blurb ? `<p class="ca-hero-blurb${where ? ' ca-hero-where' : ''}${caNeedsPass(a) ? ' ca-hero-locked' : ''}">${escHtml(blurb)}</p>` : ''}
        ${caChunkMetaHtml(a)}
      </div>
      <div class="ca-hero-side${thumbHtml ? '' : ' ca-hero-side--cta-only'}">
        ${thumbHtml}
        ${caNeedsPass(a) ? '' : `<span class="ca-hero-cta">${escHtml(t(ctaKey))} &rarr;</span>`}
      </div>
    </summary>
    ${caCardBodyBlockHtml(a, done, focus, card)}
  </details>`;
}
// The check variant carries its own "Exit check" tag + blue band (item 2)
// rather than caCheckCardHtml's "Exit check · Title" prefix — the pill
// already says it, so the hero title is just the plain title.
function caHeroCheckHtml(a, chipIso = ''){
  const open = caOpenId === a.id;
  const blurb = caFirstSentence(tf(a, 'intro'));
  const done = classActivities[a.id] === true;
  return `<details class="ca-card ec-card ca-card--hero ca-card--hero-check${caQuietOptional(a, done) ? ' ca-card--optional' : ''}" ${open ? 'open' : ''} data-id="${escAttr(a.id)}" ontoggle="caOnToggle(this)">
    <summary class="ca-card-summary ca-hero-summary" onclick="caCardMarkOpening(this)">
      ${caKindPicHtml(a)}
      <div class="ca-hero-main">
        ${caHeroChipHtml(chipIso)}${caStartHereTagHtml(a)}
        <div class="ca-hero-title" role="heading" aria-level="3">${escHtml(caTitle(a))}</div>
        ${blurb ? `<p class="ca-hero-blurb">${escHtml(blurb)}</p>` : ''}
        ${caCheckMetaHtml(a)}
      </div>
      <div class="ca-hero-side ca-hero-side--cta-only">
        <span class="ca-hero-cta">${escHtml(t('ca.heroStartCheck'))} &rarr;</span>
      </div>
    </summary>
    <div class="ca-card-body" id="ec-body-${escAttr(a.id)}">${caCheckBodyHtml(a, {})}</div>
  </details>`;
}
// Per-step accordion state. caStepOpen maps activity id -> open step index
// (-1 = none) and is session-only. caStepDone maps "activityId:stepIndex"
// (and "activityId:c<n>" for a practice card's checks) -> true and is SAVED
// TO THE STUDENT'S PROGRESS DOC as `caSteps` (ticks
// must not reset each day or live on the Chromebook). loadProgress() reads
// it; every tick goes through onCaStepChange(). Read at render time by
// caActivityCardHtml, then kept in sync by direct DOM edits in
// caToggleStepOpen/caMarkStepDone so marking a step done doesn't force a full
// re-render of the card (which would cut off any playing TAB audio in other
// steps).
let caStepOpen = {};
let caStepDone = {};
function caCleanTicks(raw){
  const out = {};
  if(raw && typeof raw === 'object') Object.keys(raw).forEach(k => { if(raw[k] === true) out[k] = true; });
  return out;
}
/* Until 2026-10-01 the ticks lived in localStorage for the day
   (`caStepsToday`). Fold any still on this Chromebook into the student's
   progress once, then drop the local copy, so nobody loses today's ticks to
   the switch. Only once this page has compared the Chromebook's copies with
   the teacher's Start over / Delete markers (progressDeviceLocalOk,
   app/save.js): after a Delete they are old, and they stay put until then. */
const CA_STEPS_LEGACY_KEY = 'caStepsToday';
function caAdoptLocalTicks(){
  if(!currentUser || progressLoadFailed || isLookOnlyUser() || !progressDeviceLocalOk()) return;
  try{
    const k = _uidKey(CA_STEPS_LEGACY_KEY);
    const saved = JSON.parse(localStorage.getItem(k) || 'null');
    localStorage.removeItem(k);
    const done = saved && saved.done && typeof saved.done === 'object' ? saved.done : {};
    const add = Object.keys(done).filter(key => done[key] === true && caStepDone[key] !== true);
    add.forEach(key => { caStepDone[key] = true; });
    if(add.length) queueSave('caSteps');
  }catch(e){ /* storage unavailable or bad JSON — nothing to adopt */ }
}
let caRevealsDay = null;   // whose day the revealed-tab set belongs to
function caLocalDay(){
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}
/* Called first thing by renderClassActivities. The ticks themselves no
   longer reset; only a tab the last student (or yesterday) waited out starts
   hidden again. */
function caResetRevealsIfNewDay(){
  const who = ((currentUser && currentUser.uid) || '') + '|' + caLocalDay();
  if(caRevealsDay === who) return;
  caRevealsDay = who;
  if(typeof caRevealedTabs !== 'undefined') caRevealedTabs.clear();
}
// The first not-done step on the student's route (a flat index), -1 = all done.
function caDefaultOpenStep(a){
  const route = caRoute(a);
  for(const i of route) if(!caStepIsDone(a, i)) return i;
  return -1;
}
function caStepStatusHtml(n, isDone){ return isDone ? '&#x2713;' : String(n); }
function caFormatDate(iso){
  if(!iso) return '';
  const d = new Date(iso + 'T00:00:00');
  if(isNaN(d)) return iso;
  const lang = (typeof getLang === 'function' && getLang() === 'es') ? 'es' : 'en';
  return d.toLocaleDateString(lang === 'es' ? 'es-ES' : 'en-US', { weekday:'short', month:'numeric', day:'numeric' });
}
/* "Step 4" on its own, or "Step 4: Tune it back" when the step carries an
   optional `label`/`label_es`. The label is what makes a collapsed ladder
   scannable — a student looking for the tuning stop shouldn't have to open
   four steps to find it. Plain text, escaped, no markup. Mirrored in
   teacher.js's renderTeacherActivityDetail() (two renderers, see CLAUDE.md). */
function caStepHeadText(step, si, total){
  // `total` only in Focus view (caIsFocus) — "Step 3 of 6", since the other
  // five steps are off screen there and the count is the only map left.
  const n = total ? t('ca.focusStepOf', {n: si + 1, total}) : t('ca.stepLabel', {n: si + 1});
  const label = step && step.label ? tf(step, 'label') : '';
  return label ? `${n}: ${label}` : n;
}
/* LISTEN ROUNDS (`listenRounds: n` on a step; class-activities.js, ca-52): the step ticks
   itself after n FULL rounds with the strum-pattern check, so it has no Mark done button, only
   the count. Round k (1..n-1) is the caSteps tick `<id>:<si>:r<k>`; the last round is the
   step's own tick. caListenRoundsDone reads them; coach-strumcheck.js scCountRound writes
   them through onCaStepChange, the step-tick writer every other step uses. */
function caListenRoundsDone(id, si, n){
  if(caStepDone[`${id}:${si}`] === true) return n;
  let k = 0;
  while(k < n - 1 && caStepDone[`${id}:${si}:r${k + 1}`] === true) k++;
  return k;
}
function caListenRoundsRowHtml(a, si, step){
  const n = Number(step.listenRounds) || 0;
  const done = caListenRoundsDone(a.id, si, n);
  return `<div class="ca-step-done-row"><span class="sc-rounds${done >= n ? ' sc-rounds--done' : ''}" data-sc-rounds="${escAttr(a.id + ':' + si)}">${escHtml(t('sc.rounds', { n: done, total: n }))}${done >= n ? ' &#x2713;' : ''}</span></div>`;
}
/* ── THE STEP PLAN (todo.md "The clean-ups after the cut", 2b) ──
   An activity step's fields are drawn by TWO renderers: caStepHtml() below
   (the student's card) and teacherActivityStepHtml() in
   teacher-activities-2.js (the console's preview). Each keeps its own markup,
   but both walk the same plan: CA_STEP_PARTS names every field that draws
   something, in the order both draw it, and each side has one drawer per
   name (CA_STEP_PART_HTML here, TEACHER_STEP_PART_HTML there). A new step
   field goes in CA_STEP_PARTS and in BOTH tables; checks.mjs 1v runs both
   renderers over every step and fails the push if a table misses a name or
   a drawn step lacks a part its plan names. */
const CA_STEP_PARTS = [
  ['figure', step => !!step.figure],
  ['video', step => !!(step.video && step.video.id)],
  ['chordCharts', step => !!step.chordCharts],
  ['tab', step => !!step.tab],
  ['strum', step => !!step.strum],
  // The student's card draws its round count in the done row, not here (caListenRoundsRowHtml).
  ['listenRounds', step => !!step.listenRounds],
  ['snippet', step => !!step.snippet],
  ['drill', step => !!step.drill],
];
function caStepPlan(step){
  return CA_STEP_PARTS.filter(([, has]) => has(step)).map(([name]) => name);
}
/* Every img/ca-*.svg is drawn on the same 640x244 board. width/height
   reserve the figure's box before the SVG arrives — without them the card
   jumps as each one loads. checks.mjs (1v) fails the push if a figure isn't
   that board, or if either renderer draws one without this pair. */
const CA_FIGURE_SIZE = { width: 640, height: 244 };
function caStepVideoUrl(video){
  return `https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}${video.start ? `&start=${Number(video.start)}` : ''}`;
}
/* CHORD CHARTS (`chordCharts: ['Em', 'Am']` on a step; the
   CHORD CHARTS note atop class-activities.js): 1 to 4 chord boxes, each drawn
   by guitar-diagrams.js (localChordSvg, the site's one source for chord
   images; its aria label is gdChordAriaLabel's) with the chord's name under
   it. ONE builder, shared with the console's preview (TEACHER_STEP_PART_HTML)
   like buildStrum / buildSnippet. `.chord-diagrams` and `.chord-box-label`
   are in CHORD_SKIP_CLASSES (app/chordlinks.js), so the name never turns into
   a chord link. A name that is not a CHORD_DIAGRAMS key draws nothing
   (checks.mjs 1d refuses one before it ships). The size and the place beside
   a tab or a strum board are styles.css's (".ca-chord-charts"); data-n is
   how many charts the step draws. `note` (step.chartNote, already in the
   reader's language, plain text): one line drawn after the charts, as
   .ca-chart-note; a wide Focus step with charts and nothing else sets it
   under its directions, beside the charts (caChartsSide below). */
function caChordChartsHtml(names, note){
  const has = n => typeof n === 'string' && typeof CHORD_DIAGRAMS !== 'undefined' && Object.prototype.hasOwnProperty.call(CHORD_DIAGRAMS, n);
  const list = (Array.isArray(names) ? names : []).filter(has).slice(0, 4);
  if(!list.length) return '';
  return `<div class="chord-diagrams ca-chord-charts" data-n="${list.length}">`
    + list.map(n => `<div class="chord-box">${localChordSvg(n) || ''}<div class="chord-box-label">${escHtml(n)}</div></div>`).join('')
    + `</div>`
    + (note ? `<p class="ca-chart-note">${escHtml(note)}</p>` : '');
}
/* A step whose plan is the charts alone (no tab, strum board, drill…): the
   wide Focus step lays its directions out beside the charts (styles.css,
   .ca-step-detail--charts-side; Jonathan, 2026-12-11: "put directions and
   chord chart side by side"). A class, not a :has() list of every other
   part, so a part added later can't slip into the side-by-side grid. */
function caChartsSide(plan){ return plan.length === 1 && plan[0] === 'chordCharts'; }
/* The student's drawers, one per CA_STEP_PARTS name: (a, step, si, focus). */
const CA_STEP_PART_HTML = {
  figure: (a, step) => `<span class="step-figure"><img src="${escAttr(step.figure)}" alt="${escAttr(step.figureAlt ? tf(step, 'figureAlt') : '')}" width="${CA_FIGURE_SIZE.width}" height="${CA_FIGURE_SIZE.height}"></span>`,
  video: (a, step) => {
    const url = caStepVideoUrl(step.video);
    const vLabel = step.video.label ? escHtml(tf(step.video, 'label')) : escHtml(t('ca.watchVideo'));
    return `<button type="button" class="rp-trigger" onclick="loadPanel('youtube','${escAttr(url)}','${escAttr(t('nav.classActivities'))}','YouTube')">&#x25B6; ${vLabel}</button>`;
  },
  // ONE builder, shared with the console's preview: caChordChartsHtml() above.
  chordCharts: (a, step) => caChordChartsHtml(step.chordCharts, step.chartNote ? tf(step, 'chartNote') : ''),
  // defaultLinesPerPage: a long tab shows two rows at a time (buildPagedTabBody).
  tab: (a, step, si) => buildTab(step.tab, { keyPrefix: `bpm:ca:${a.id}:${si}:tab`, defaultLinesPerPage: CA_TAB_LINES_PER_PAGE }),
  /* A drawn strum pattern (step.strum, ca-46) — ONE builder, buildStrum(),
     shared with the console's preview. */
  strum: (a, step, si) => buildStrum(step.strum, { keyPrefix: `bpm:ca:${a.id}:${si}:strum` }),
  // Drawn in the done row instead (caListenRoundsRowHtml): the step has no Mark done button.
  listenRounds: () => '',
  /* Right under the tab on purpose: the snippet is those same bars played by
     the band, so the two read as one pair. ONE builder, shared with the
     console's preview — see buildSnippet(). */
  snippet: (a, step) => buildSnippet(step.snippet, { hasTab: !!step.tab }),
  /* Same step-level drill widgets the module sets get (shuffle/deck/ear) —
     activities replace paper self-quizzes the same way module steps do. The
     key namespace is `<activityId>-s<i>`, which can't collide with the
     module keys (`<setId>-<ns>-<i>`) sharing these state maps. No `wid`:
     that's a module set id, used only for the peek check (a missing one
     reads as "not peeking", which is right — activities have no peek mode)
     and for the skill check-off, which activity drills don't offer since
     `drill.skill` is a module skill id and activities have none. */
  /* In Focus view the drill sits in a .ca-step-drill box, so the wide open
     step (Look 1, 2026-11-17: body.ca-wide) can keep it at its own size and
     centre it without touching the drill renderers. */
  drill: (a, step, si, focus) => {
    const dr = renderShuffleDrill(step.drill, `${a.id}-s${si}`, null);
    return focus && dr ? `<div class="ca-step-drill">${dr}</div>` : dr;
  },
};
/* `si` is the step's FLAT index in a.steps — every key (ticks, BPM, drill
   state) hangs off it. `opts.pos` / `opts.total` are where the step sits on
   the student's ROUTE (caRoute): the same thing except on a paths activity,
   where the head reads "Step 2 of 6" by route, not by file position. */
function caStepHtml(a, step, si, isOpen, isDone, opts){
  const focus = caIsFocus(a);
  const pos = (opts && opts.pos !== undefined) ? opts.pos : si;
  const total = (opts && opts.total) || (a.steps || []).length;
  // The step's parts, in plan order (THE STEP PLAN, above).
  const plan = caStepPlan(step);
  const parts = plan.map(name => CA_STEP_PART_HTML[name](a, step, si, focus));
  // The Journey door lives in the LAST step and nowhere else (see caJourneyLinkHtml).
  if(si === (a.steps || []).length - 1) parts.push(caJourneyLinkHtml(a));
  // Step text is first-party authored HTML, same trust level as module step
  // content — trusted (not escHtml'd). An activity step is
  // one plain line (no list, no got-it label); wrapGotItWhen() reads its
  // count and puts the tap dots under it.
  /* `|| ''`: a label + drill step (ca-23) has no text at all, and
     wrapGotItWhen passes a non-string straight through — so the template
     printed the word "undefined" under every step label. */
  /* Focus view: the line is wrapped in .ca-step-dir, which the wide open step
     draws bigger (Look 1). The count reads the same: repCountFromGotIt strips
     tags first. An empty line gets no box. */
  const lineText = tf(step,'text') || '';
  const lineHtml = focus && lineText ? `<span class="ca-step-dir">${lineText}</span>` : lineText;
  // The one-line opt-in below: the step has no got-it label, so its whole line's count makes the dots.
  const detailHtml = `${wrapGotItWhen(lineHtml, {
      key: `ca:${a.id}:${si}`, isDone, closestSel: '.ca-step', btnSel: focus ? '.ca-focus-next' : '.ca-step-donebtn', id: a.id, extra: si,
      wholeLine: true,
    })}${parts.join('')}`
    + (step.listenRounds ? caListenRoundsRowHtml(a, si, step)
      : focus ? caFocusNavHtml(a, si, isDone)
      : `<div class="ca-step-done-row"><button type="button" class="ca-step-donebtn${isDone ? ' is-done' : ''}" onclick="caMarkStepDone(this,'${escAttr(a.id)}',${si})">${stepDoneHtml(isDone)}</button></div>`);
  /* Focus view: the head is a plain label, not the accordion toggle — there
     is nothing to collapse into, the dots and the nav buttons move between
     steps. Same classes, so the print sheet reads the same either way. */
  if(focus){
    return `<li class="ca-step${isDone ? ' ca-step-done' : ''}${isOpen ? '' : ' ca-step-collapsed'}" data-idx="${si}">`
      + `<div class="ca-step-head ca-step-head--focus" tabindex="-1">`
      + `<span class="ca-step-status" aria-hidden="true">${caStepStatusHtml(pos + 1, isDone)}</span>`
      + `<span class="ca-step-label">${escHtml(caStepHeadText(step, pos, total))}</span>`
      + `</div>`
      + `<div class="ca-step-detail${caChartsSide(plan) ? ' ca-step-detail--charts-side' : ''}">${detailHtml}</div>`
      + `</li>`;
  }
  return `<li class="ca-step${isDone ? ' ca-step-done' : ''}${isOpen ? '' : ' ca-step-collapsed'}" data-idx="${si}">`
    + `<button type="button" class="ca-step-head" aria-expanded="${isOpen}" onclick="caToggleStepOpen(this)">`
    + `<span class="ca-step-status" aria-hidden="true">${caStepStatusHtml(pos + 1, isDone)}</span>`
    + `<span class="ca-step-label">${escHtml(caStepHeadText(step, pos))}</span>`
    + `<span class="ca-step-chev" aria-hidden="true">&#9656;</span>`
    + `</button>`
    + `<div class="ca-step-detail">${detailHtml}</div>`
    + `</li>`;
}
/* ── Focus view (`view: 'focus'` on an activity) ──
   The same step ladder, shown one step at a time: a row of step buttons
   over the step (done = green ✓, current = filled;
   each carries its step's name and the row is caStepRowHtml), only the
   current step on screen, and a "Got it — next step" button under it in
   place of Mark done (pinned to the bottom of the screen in the wide open
   view, styles.css "Look 1"). Presentation only — the steps, the ids, the saved ticks in
   caStepDone and the Mark complete row are exactly what the accordion uses,
   so an activity can be switched in or out of Focus view at any time
   without touching anyone's progress.

   Moving forward is gated on the ticks: a step button is live up to the
   first step not yet marked done, so a student can go back to anything
   they've done but can't open the full song before the verse. Every move
   re-renders through caFocusActivity (the deep-link path), which keeps the
   card open, opens whichever fold it sits in and scrolls its top into view
   — and stopCardAudio() first, because the step that was playing is about
   to leave the screen. Print is unaffected: printActivity() uncollapses
   every step, and the dots and nav are print:none. */
function caIsFocus(a){ return !!(a && a.view === 'focus'); }
/* ── PATHS (`paths` on a Focus-view activity — Jonathan, 2026-11-04: "merge
   them into one activity where the user picks the path they'd like to take
   with a preview of each") ──
   One activity, two (or more) ways through its first steps. The data stays
   ONE flat `steps` array: a step tagged `path: '<key>'` belongs to that path,
   an untagged step is shared and comes after whichever path was taken (the
   tail). `paths: [{ key, label, label_es, blurb, blurb_es }]` names the
   choices. Every tick, BPM and drill key still hangs off the step's flat
   index, so a step keeps its tick whichever way it is reached and switching
   paths loses nothing.

   The student's ROUTE (caRoute) is the flat indices of the shared steps plus
   the chosen path's own, in file order; Focus view walks the route, and the
   head reads "Step 2 of 6" by route position. Before a choice the card shows
   the CHOOSER (caPathChooserHtml) in place of the steps: one card per path
   with its label, blurb, the first drawn strum of that path (buildStrum with
   no controls) and its step names, then the shared steps, and a Start
   button. The pick is saved with the step ticks — the key
   `<id>:path:<key>` in caSteps (caPickPath), so it follows the student to
   any Chromebook and reloads with them. "Change path" (caPathRowHtml) clears
   it and brings the chooser back; ticks stay. Counts shown before a choice
   (the collapsed card's "N steps", the hero dots) use the first path.

   Both renderers: the console preview (renderTeacherActivityDetail in
   teacher.js) draws the same chooser and groups the step list by path.
   checks.mjs 1d validates `paths` / `path`; 1bb counts the longest route. */
function caHasPaths(a){ return !!(a && Array.isArray(a.paths) && a.paths.length); }
function caPathKey(a){
  if(!caHasPaths(a)) return '';
  const p = a.paths.find(x => caStepDone[`${a.id}:path:${x.key}`] === true);
  return p ? p.key : '';
}
function caChooserUp(a){ return caHasPaths(a) && !caPathKey(a) && !caIsCard(a); }
// The flat indices of the steps on the student's route, in file order.
function caRoute(a){
  const steps = (a && a.steps) || [];
  if(!caHasPaths(a)) return steps.map((s, i) => i);
  const key = caPathKey(a) || a.paths[0].key;
  return steps.map((s, i) => (!s.path || s.path === key) ? i : -1).filter(i => i >= 0);
}
function caRoutePos(a, si){ return caRoute(a).indexOf(si); }
// The flat indices of one path's own steps, and of the shared tail.
function caPathSteps(a, key){ return ((a && a.steps) || []).map((s, i) => s.path === key ? i : -1).filter(i => i >= 0); }
function caSharedSteps(a){ return ((a && a.steps) || []).map((s, i) => !s.path ? i : -1).filter(i => i >= 0); }
function caPickPath(id, key){
  const a = (window.CLASS_ACTIVITIES || []).find(x => x.id === id);
  if(!a || !caHasPaths(a)) return;
  if(IS_TEACHER_MODE) return;   // the console preview picks nothing for real (its buttons are disabled too)
  stopCardAudio();
  /* Every OTHER path is un-ticked whether or not this screen shows it ticked,
     so the delete reaches the server either way. A screen whose
     saved work failed to load shows no pick; un-ticking only what it showed
     would leave the stored pick standing beside the new one, and caPathKey
     reads the first one in list order, so the new pick would be lost at the
     next sign-in. The last pick wins on every device; un-ticking a key
     that is not stored changes nothing. */
  a.paths.forEach(p => {
    const k = `${id}:path:${p.key}`;
    const want = key !== null && key !== undefined && p.key === key;
    if(!want || caStepDone[k] !== true) onCaStepChange(k, want);
  });
  delete caStepOpen[id];   // land on the route's first not-done step
  caRevealedTabs.clear();
  caOpenId = id;
  renderClassActivities();
  caScrollToActivity(id);
}
function caPathChooserHtml(a, opts){
  const inert = !!(opts && opts.preview);   // the console preview: Start buttons shown, disabled
  const steps = a.steps || [];
  const shared = caSharedSteps(a);
  const cards = a.paths.map(p => {
    const own = caPathSteps(a, p.key);
    const pv = own.map(i => steps[i]).find(s => s && s.strum);
    const board = pv ? `<div class="ca-path-preview">${buildStrum(pv.strum, {})}</div>` : '';   // silent: no keyPrefix, so no buttons
    // The step names as the heads will read them, without the "Step N:" part.
    const li = (i, pos, cls) => `<li${cls ? ` class="${cls}"` : ''}>${escHtml((steps[i] && steps[i].label) ? tf(steps[i], 'label') : t('ca.stepLabel', {n: pos + 1}))}</li>`;
    const list = own.map((i, pos) => li(i, pos, '')).concat(shared.map((i, k) => li(i, own.length + k, 'ca-path-shared'))).join('');
    const n = own.length + shared.length;
    return `<div class="ca-path">
      <div class="ca-path-head"><span class="ca-path-name">${escHtml(tf(p, 'label'))}</span><span class="ca-path-count">${escHtml(n === 1 ? t('ca.stepCount1') : t('ca.stepCount', {n}))}</span></div>
      ${p.blurb ? `<p class="ca-path-blurb">${escHtml(tf(p, 'blurb'))}</p>` : ''}
      ${board}
      <ol class="ca-path-steps">${list}</ol>
      <button type="button" class="ca-focus-next ca-path-start"${inert ? ' disabled' : ''} onclick="caPickPath(${jsonAttrArg(a.id)},${jsonAttrArg(p.key)})">${escHtml(t('ca.pathStart'))} &#x25B6;</button>
    </div>`;
  }).join('');
  return `<div class="ca-paths"><p class="ca-paths-title">${escHtml(t('ca.pathPick'))}</p><div class="ca-paths-grid">${cards}</div></div>`;
}
// "Path: In chunks · Change path" over the steps of a paths activity.
function caPathRowHtml(a){
  if(!caHasPaths(a) || caChooserUp(a) || caIsCard(a)) return '';
  const p = a.paths.find(x => x.key === caPathKey(a));
  if(!p) return '';
  return `<div class="ca-path-row"><span class="ca-path-current">${escHtml(t('ca.pathCurrent', {name: tf(p, 'label')}))}</span><button type="button" class="ca-path-change" onclick="caPickPath(${jsonAttrArg(a.id)},null)">${escHtml(t('ca.pathChange'))}</button></div>`;
}
// The step on screen (a flat index): the one the student last moved to, else
// the first not-done step on the route, else (all done) the route's last step.
function caFocusIdx(a){
  const route = caRoute(a);
  const cur = caStepOpen[a.id];
  if(cur !== undefined && route.includes(cur)) return cur;
  const next = caDefaultOpenStep(a);
  return next >= 0 ? next : (route.length ? route[route.length - 1] : -1);
}
/* The intro on a Focus-view card shows with Step 1 only. It is the one
   line linking to last class; from Step 2 on it
   would only push the step's TAB further down a 657px screen (ca-17's is three
   lines, 57px). So it is always rendered, and from Step 2 on it carries
   .ca-intro-later, which styles.css hides on SCREEN on the open card only
   (.ca-solo-card). Printing re-renders nothing — it just uncollapses the
   steps already on the page — so leaving the paragraph out of the markup
   instead would drop it from the handout of any Focus card with a tick on it
   (a closed card's openStepIdx is its first undone step), and from every
   print made from the open card past Step 1. The accordion keeps it. */
function caIntroHtml(a, focus, openStepIdx){
  const intro = tf(a, 'intro');
  if(!intro) return '';
  const later = focus && openStepIdx !== 0;
  return `<p class="coach-tip${later ? ' ca-intro-later' : ''}">${escHtml(intro)}</p>`;
}
/* The step row of an open Focus card: the
   named step buttons, and on a paths activity "Path: … / Change path" at
   the right end. Its own row, directly under the bar and sticky with
   it (styles.css, .ca-step-row). The step's own head line
   (.ca-step-head--focus) is kept off screen (still focusable, still
   printed) so the row takes its place and the card is no taller. When the names would wrap the row,
   caFitBar() (app/activities-2.js) adds .ca-step-row--tight and only the step
   on screen keeps its name: it is measured after every render and on resize,
   never worked out from the data. */
function caStepRowHtml(a, cur){
  return `<div class="ca-step-row">${caFocusDotsHtml(a, cur)}${caPathRowHtml(a)}</div>`;
}
function caFocusDotsHtml(a, cur){
  const steps = a.steps || [];
  const route = caRoute(a);
  const reach = caDefaultOpenStep(a);   // first not-done step (flat); -1 = all done
  const reachPos = route.indexOf(reach);
  const dots = route.map((si, pos) => {
    const st = steps[si];
    const done = caStepIsDone(a, si);
    // A finished activity never re-locks: once the activity is complete,
    // every step button stays open, whatever its saved ticks say.
    const locked = classActivities[a.id] !== true && reachPos >= 0 && pos > reachPos;
    const cls = `ca-focus-dot${done ? ' is-done' : ''}${si === cur ? ' is-now' : ''}`;
    const label = escAttr(caStepHeadText(st, pos, route.length));
    const name = caStepShortName(st);
    return `<button type="button" class="${cls}" onclick="caFocusGo(${jsonAttrArg(a.id)},${si})"`
      + `${si === cur ? ' aria-current="step"' : ''}${locked ? ` disabled title="${escAttr(t('ca.focusLocked'))}"` : ` title="${label}"`}`
      + ` aria-label="${label}"><span class="ca-focus-dot-num">${done ? '&#x2713;' : pos + 1}</span>`
      + `${name ? `<span class="ca-focus-dot-name">${escHtml(name)}</span>` : ''}</button>`;
  }).join('');
  return `<div class="ca-focus-dots" role="group" aria-label="${escAttr(t('ca.focusDotsAria'))}">${dots}</div>`;
}
/* The name a step button shows: the step's label with a
   leading "Practice — " / "Practica — " taken off, at render time (the data
   is not edited); any other label whole ("Learn — How to read TAB"); no
   label, no name (the number alone). The button's accessible name is still
   the whole "Step 2 of 4: Practice — D5" (caStepHeadText). */
const CA_STEP_NAME_TRIM = /^(?:Practice|Practica|Práctica)\s+—\s+/;
function caStepShortName(step){
  const label = step && step.label ? tf(step, 'label') : '';
  return label ? label.replace(CA_STEP_NAME_TRIM, '') : '';
}
function caFocusNavHtml(a, si, isDone){
  const id = escAttr(a.id);
  const route = caRoute(a);
  const pos = route.indexOf(si);
  const last = pos >= route.length - 1;
  const back = pos > 0
    ? `<button type="button" class="ca-focus-back" onclick="caFocusGo('${id}',${route[pos - 1]})">&#x25C0; ${escHtml(t('ca.stepLabel', {n: pos}))}</button>`
    : '';
  // A quiz to pass: the drill ticks the step itself.
  if(!isDone && caIsPassStep((a.steps || [])[si]) && caMustPass(a)) return `<div class="ca-focus-nav">${back}</div>`;
  const label = isDone ? (last ? `&#x2713; ${escHtml(t('ca.focusDone'))}` : `${escHtml(t('ca.focusGoNext'))} &#x25B6;`)
    : (last ? escHtml(t('ca.focusLast')) : `${escHtml(t('ca.focusNext'))} &#x25B6;`);
  return `<div class="ca-focus-nav">${back}<button type="button" class="ca-focus-next${isDone ? ' is-done' : ''}" onclick="caFocusGotIt('${id}',${si})">${label}</button></div>`;
}
/* ── ONE CARD REDRAWN ──
   A Focus step tap used to rebuild the whole In class page: 43 cards, about
   2 MB of HTML, 760 ms from tap to paint at a Chromebook's speed (4x CPU
   throttle, measured in headless Chrome). A step tap changes only the open
   card (its step, its ticks; never classActivities), so caFocusGo redraws
   that card alone, with the same builder and arguments the last full render
   used for it. caCardOut (every card call site in renderClassActivities and
   its groups) notes them; caRedrawOpenCard refuses, and the caller does the
   full render, whenever the result could differ from one: no single note
   for the card, another card or a closed fold around it, a different card
   object or done state, a pending repaint (caSinceRepaint: "Since your last
   visit", a new day or a class settings change that came while the card was
   open), or a new student, day or language since that render. The page after a redraw is
   byte for byte the page a full render would draw: tools/focus-tap-diff.mjs
   proves it over every Focus activity and step, in both languages. */
let caOpenRec = null;          // set by renderClassActivities while it builds
let caOpenCardBuild = null;    // { n, a, done, swap, build } from the last full render, or null
let caRenderStamp = '';
function caCardOut(build, a, chipIso){
  if(caOpenRec && a && a.id === caOpenId){ caOpenRec.n++; caOpenRec.a = a; caOpenRec.build = () => build(a, chipIso); }
  return build(a, chipIso);
}
function caRenderStampNow(){
  return [(currentUser && currentUser.uid) || '', caTodayStr(), caLocalDay(), typeof getLang === 'function' ? getLang() : ''].join('|');
}
// Called by renderClassActivities when its page is written.
function caOpenRecDone(){
  const r = caOpenRec;
  caOpenRec = null;
  caRenderStamp = caRenderStampNow();
  caOpenCardBuild = r && r.n === 1 ? Object.assign(r, { done: classActivities[r.a.id] === true, swap: caSwap }) : null;
}
// true = the open card was redrawn alone; false = nothing was touched, render the page.
function caRedrawOpenCard(id){
  const r = caOpenCardBuild;
  const bodyEl = document.getElementById('class-activities-body');
  if(!r || !bodyEl || r.a.id !== id || caSinceRepaint || caSwap !== r.swap || caRenderStampNow() !== caRenderStamp) return false;
  if((window.CLASS_ACTIVITIES || []).find(x => x.id === id) !== r.a || (classActivities[id] === true) !== r.done) return false;
  const olds = bodyEl.querySelectorAll(`.ca-card[data-id="${CSS.escape(id)}"]`);
  const old = olds.length === 1 ? olds[0] : null;
  if(!old || !old.open || bodyEl.querySelectorAll('.ca-card[open]').length !== 1) return false;
  for(let el = old.parentElement; el && el !== bodyEl; el = el.parentElement) if(el.tagName === 'DETAILS' && !el.open) return false;
  const tpl = document.createElement('template');
  tpl.innerHTML = r.build();
  const card = tpl.content.firstElementChild;
  if(!card || tpl.content.childElementCount !== 1) return false;
  // The caller's stopCardAudio() has stopped the snippet and the song (the full render's snipStop / pcStop).
  old.replaceWith(card);
  if(typeof applyI18n === 'function') applyI18n(card);
  caArmTabReveals(card);
  caSyncTopbar();
  return true;
}
/* `whole`: render the whole page anyway (the last step's "Done", which stays
   on the full render). */
function caFocusGo(id, si, whole){
  stopCardAudio();
  // A real step move restarts that step's reveal countdown. "Done" on the
  // LAST step re-renders the same step, and must not blank its tab again.
  const fa = (window.CLASS_ACTIVITIES || []).find(x => x.id === id);
  if(!fa || caFocusIdx(fa) !== si) caRevealedTabs.clear();
  caStepOpen[id] = si;
  /* Not caFocusActivity(): that also forces the Unfinished/Completed fold
     open for good (caTodoOpen = true), which is right for a deep link but
     wrong here — stepping through the Today hero would leave the
     Unfinished fold open after "All activities". The card is already open
     and on screen;
     renderClassActivities() keeps its fold open while it's inside one. */
  const wasOpen = caOpenId;
  caOpenId = id;
  if(whole === true || wasOpen !== id || !caRedrawOpenCard(id)) renderClassActivities();
  caScrollToActivity(id);
  // The button pressed went with the old markup — give focus to the step
  // now on screen (tabindex="-1" head) so Tab carries on from there.
  const head = document.querySelector(`.ca-card[data-id="${CSS.escape(id)}"] .ca-step:not(.ca-step-collapsed) .ca-step-head--focus`);
  if(head) head.focus({preventScroll: true});
}
// "Got it": tick the step (the same caStepDone the accordion's Mark done
// writes) and move to the next one. On an already-done step it just moves
// on; on the LAST step it toggles, so a mistaken tap can be taken back.
// A second activation inside 400 ms is ignored: the first re-renders the
// card, and where steps share a layout (ca-23) the second tap of a double
// tap lands on the NEXT step's button and would tick that step too.
let caFocusGotItAt = 0;
function caFocusGotIt(id, si){
  const a = (window.CLASS_ACTIVITIES || []).find(x => x.id === id);
  if(!a) return;
  const now = performance.now();
  if(now - caFocusGotItAt < 400) return;
  caFocusGotItAt = now;
  const key = `${id}:${si}`;
  const route = caRoute(a);
  const pos = route.indexOf(si);
  const last = pos >= route.length - 1;
  const next = last ? si : route[pos + 1];
  if(caIsPassStep(a.steps[si]) && caMustPass(a)) return;
  if(caStepDone[key] === true){
    if(last) onCaStepChange(key, false);
    caFocusGo(id, next, last);
    return;
  }
  onCaStepChange(key, true);
  caFocusGo(id, next, last);
}
/* An activity that names a Song Journey page (`journey: '<slug>'`, see the
   JOURNEY note atop class-activities.js) gets a link button under its steps
   — the same .jl-song-btn the module ladder's Take-it-to-a-song card uses,
   opening tabs/<slug>.html (#layer-<n> when `journeyLayer` is set) in a new
   tab. journey.js leaves that page ungated while this activity is pending;
   the button is just the door. TWO RENDERERS — teacher.js's
   renderTeacherActivityDetail() shows the same button in the console
   preview (as a plain link there, since the preview lives outside #app). */
function caJourneyUrl(a){
  if(a.card && a.card.wholeSong) return '';   // the card IS the play-along
  if(songsPlayAlongCard(a.journey)) return '';   // students can open it — play-along first
  const sg = a.journey && SONG_JOURNEYS.find(s => s.id === a.journey);
  if(!sg) return '';
  /* The return address rides in the hash after the layer: journey.js
     reads `from=` for its "Back to class site" link, so a student sent
     from this card lands back ON this card (the #class-activities/<id>
     deep link) rather than on a second copy of the home page. Hash,
     not a query string — sw.js matches precache entries by full URL,
     so `?from=` would miss the cache and, offline, fall back to the
     app shell. */
  return journeyHref(sg.url, a.journeyLayer ? Number(a.journeyLayer) : 0, `class-activities/${a.id}`);
}
/* One builder for every Journey-page link the site opens: tabs/<slug>.html
   + '#layer-N' (when a layer is named) + '&from=<hash without #>' (when
   there is somewhere specific to come back to). journey.js splits the
   hash on '&' — see openFromHash / journeyReturn there. */
function journeyHref(url, layer, from){
  const parts = [];
  if(layer) parts.push(`layer-${layer}`);
  if(from) parts.push(`from=${encodeURIComponent(from)}`);
  return url + (parts.length ? '#' + parts.join('&') : '');
}
/* The `from` for a Journey link opened from wherever the student is now:
   the page's own hash without the '#' — 'songs', 'class-activities',
   'class-activities/ca-20' — so "Back to class site" lands back on it.
   '' on the practice view, which needs no address: the bare
   site reopens the last set by itself (lastSet). */
function journeyFromHere(){ return (location.hash || '').slice(1); }
function caJourneyLinkHtml(a){
  const url = caJourneyUrl(a);
  if(!url) return '';
  const sg = SONG_JOURNEYS.find(s => s.id === a.journey);
  return `<div class="ca-journey-row"><button type="button" class="jl-song-btn" onclick="openJourneyTab(${jsonAttrArg(url)})">${escHtml(t('ca.openJourney', { song: sg.name }))} &#x2197;</button></div>`;
}
/* A button on card `from` that opens another class activity's card — a
   Level up's `card: '<id>'`. Shown once the target is released or set to
   Play Along now; nothing renders before that, so it never leads to "not
   posted yet". A released target opens where it sits in the list. One that
   is only Play Along now SWAPS INTO THE SLOT of the card the button is on
   (caSwap, read by renderClassActivities): no Songs heading, nothing added
   to the list, and closing it puts `from` back (the
   card isn't assigned yet, so it mustn't show up as an entry on the page). */
let caSwap = null;   // { from, to } while a Level up's target is open in `from`'s slot
// Live only while the swapped-in card is the one open: a caSwap left over
// after the card closed (or another card opened) must not keep marking it.
function caIsSwapIn(a){ return !!(caSwap && a && caSwap.to === a.id && caOpenId === a.id); }
function caCardLinkHtml(from, id){
  const b = (window.CLASS_ACTIVITIES || []).find(x => x.id === id);
  if(!b || !(caIsVisible(b) || caIsPlayAlongOnly(b))) return '';
  return `<div class="ca-journey-row"><button type="button" class="jl-song-btn" onclick="caOpenLinkedCard(${jsonAttrArg(from)},${jsonAttrArg(id)})">${escHtml(t('ca.openCard', { title: caTitle(b) }))} &#x2192;</button></div>`;
}
function caOpenLinkedCard(from, id){
  const b = (window.CLASS_ACTIVITIES || []).find(x => x.id === id);
  caSwap = b && !caIsVisible(b) ? { from, to: id } : null;
  caSongFullscreen(b);
  goExploreHash('class-activities/' + id);
}
/* The Journey button renders in an activity's LAST step only — every
   activity, current and future. caStepHtml() adds it
   to the last step's body whatever that step's text says; there is no copy
   at the top of the card and none in earlier steps. A button above Step 1
   sent students to the song page before they had done the work it caps.
   The step text has to agree: checks.mjs 1ba fails the push when an
   earlier step names the Song Journey page, since that step would be
   pointing at a button it doesn't have. */
/* ── Practice card (`view: 'card'`) ────────────────────────────────────
   The activity as ONE screen instead of a step ladder: the song's tab with
   one "Play song" button that drives it, three or four checkboxes, and the
   step ladder folded away under "More practice help". The slides teach the
   rungs, and the card is what students practise with.

   Data (see the CARD note atop class-activities.js):
     card: { track, caption, sections: [{ label, caption, fromBar, bars,
             reps?, repLabel?, notes }], checks: [{ label, text } …,
             { levelUp: true, text }] }
   `steps` stay on the activity as the help ladder — ordinary steps,
   rendered read-only (no Mark done) under the help button.

   ONE body renderer, like an exit check: caCardBodyHtml() draws the card
   for the student AND for the console preview (renderTeacherActivityDetail
   passes { preview:true }), so the two-renderers rule has nothing to fall
   into. Preview ticks are DOM-only and never complete anything.

   The player is the snippet engine's arithmetic (snippetWindow /
   snipBarsAt / snipTimeAtBars, one `anchor` per song, per file with fileOffset) over a window that
   runs from the first section to the end of the last. Three differences
   from a step snippet:
   - Every start gets a four-click count-in — Play song as well as a
     tapped section (Play song never drops straight
     into the track with nothing to lead in on). Tapping a section starts
     the song THERE, and the loop comes back to that section — tapping
     Chorus loops the chorus. The count-in plays whether or not Metronome
     is on; a lap of the loop does not count in again. A `wholeSong` card
     does not loop: it stops at the end of the song.
   - The tab follows the song note by note (`.beat-now`, the TAB player's
     own cursor), one page per section, honouring each note's `beats`, so
     an uneven riff (Seven Nation Army) is followed as written. A section
     with `reps` shows its notes once and a "Verse 1 of 2" badge. A chord
     card (`card.chordGrid`) is the exception: its cursor sits on the BEATS
     and each chord is drawn once — see CHORD GRID.
   - The Metronome is a click the SITE makes on every counted beat — there
     are no metronome mixes in audio/. Moises clicked "the cure" at the
     file's 144 BPM, twice the 72 the room counts; this click is always the
     counted beat (feltBpm / beatsPerBar in SNIPPET_TRACKS), on both tiers.
     It is scheduled on the AudioContext a few ms ahead, offset by
     snipLatency() so it lands where the music is HEARD, not decoded.
   The speed control is a Slower / Normal switch (the slow and fast files),
   starting on Normal (PC_START_NORMAL, app/cards.js) — on a card's release day, on its bottom stop
   with Build up speed on (RELEASE DAY, app/cards.js).

   A card is COMPLETE when the student presses its Mark complete button
   (caToggleComplete, like a ladder's last step); there is no checklist. The
   checks stay in the data, saved ticks (`<id>:c<n>` in caStepDone) stay in
   progress, nothing reads them (caTickKeys). */
/* ── Chord versions: one activity, two ways to play it ──
   An activity opts in with `chordVersions: { power: { <chord>: <shape> } }`
   (ca-34, ca-35). The card then shows a Full chords / Power chords switch,
   and in power mode every renderer draws caView(a) instead of `a`:
     - every chord note (`frets` + a `note` the map names) becomes the mapped
       shape, keeping its `beats`;
     - every "[A]"-style chord mark in a string (lyric rows, phrase labels)
       is renamed to the mapped chord, "[A5]";
     - any field with a `_power` twin (`text_power`, `label_power_es`,
       `caption_power`, `intro_power`…) replaces the base field.
   Nothing else moves: same id, same steps, same checks, same tick keys,
   same beats, so progress is shared by both versions and a student can
   switch mid-song. The choice is a per-viewer convenience in localStorage
   (`caChordModes`, { id: { mode: 'power' | 'full', under } }: `under` is the
   class setting the pick was made under, SONGS OPEN ON below). Until a
   student picks, the card opens on its own `chordStart` when its data names
   one, else on the class setting (Full chords unless the console says
   Power). ONE transform, called at
   the top of caHeroCardHtml, caActivityCardHtml, caCardBodyHtml and
   teacher.js's renderTeacherActivityDetail, so the two renderers can't
   disagree. checks.mjs 1d validates the map and the `_power` twins. */
const CA_CHORD_MODES_KEY = 'caChordModes';
/* A pick stored before 2026-12-12 is a bare 'full' / 'power': read it as made under Full, the only setting there had
   been. A bare string set in memory later (the console's previews and sheet layouts, the checks) holds as it is. */
let caChordModes = (() => {
  try {
    const v = JSON.parse(localStorage.getItem(CA_CHORD_MODES_KEY) || '{}');
    if(!v || typeof v !== 'object') return {};
    Object.keys(v).forEach(k => { if(typeof v[k] === 'string') v[k] = { mode: v[k], under: 'full' }; });
    return v;
  }
  catch(e) { return {}; }
})();
/* FULL CHORDS ON A POWER-CHORD CARD (Jonathan, 2026-12-11: "we should name full chords and not power chords"; "can we
   add a switch to the existing activities for full chords now?"). The other direction of the same switch: a card WRITTEN
   in power chords (the Semester 1 whole-song cards, ca-29 to ca-33 and their sheets) opts in with
     chordVersions: { full: { <power chord>: { frets, note, midi } },     // A5 -> the Am shape, named 'Am'
                      fullAlt: { <name>: { frets, note, midi } } }        // optional: a shape a note picks by name
   and opens on the class setting (SONGS OPEN ON, below; chordStart: 'power' would pin it to its own power chords). In Full every chord note the
   `full` map names becomes the full shape, keeping its beats; a note that carries `fullAs: '<name>'` becomes
   fullAlt[name] instead (Sweet Child's last E is E, the solo's E5 is Em); every power-chord NAME in a string ("Verse 1
   — D5 C5 G5", "[A5]") is renamed by the same map; and any field with a `_full` twin (title_full, caption_full_es...)
   replaces the base field. In Power the card is itself. Ids, checks, tick keys and beats never move (the Full / Power
   contract above); checks.mjs 1d checks the maps and the `_full` pairs, 1er every view in both modes. */
function caHasChordVersions(a){ const cv = a && a.chordVersions; return !!(cv && ((cv.power && typeof cv.power === 'object') || (cv.full && typeof cv.full === 'object'))); }
// The map a chord mode lays over the card, or null when the mode is the card's own chords.
function caChordMap(a, mode){
  if(!caHasChordVersions(a)) return null;
  const m = mode === 'power' ? a.chordVersions.power : a.chordVersions.full;
  return m && typeof m === 'object' ? m : null;
}
/* SONGS OPEN ON (Jonathan, 2026-12-12: "the teacher console could have a switch to turn on which of either full and
   power chords are default for all songs. now that we're passing the power chords unit, we can show the real chord
   names and next year i can toggle it on to show power chords"). config/class.chordDefault: 'power' opens every card
   with both versions on Power chords, anything else (absent: the default) on Full chords. Written only by the console's
   Songs view (teacherSetChordDefault, teacher-songs.js, through teacherWriteConfig). A student page is handed it by
   loadClassConfig (app/save.js) through caSetClassChordStart; the console reads its own copy of the doc
   (teacherClassConfig). What a card opens on, in order:
     1. this viewer's own pick (caChordModes, stored by a press) wins, while the class setting is still the one it was
        made under (review R1-5, 2026-12-12: the picks live per browser, a shared Chromebook's and last year's too, so
        a setting Jonathan changes must reach them); after a change the card opens the class's way until the student
        picks again, and a change back brings the old pick back;
     2. else the card's own `chordStart`, when its data names one. No class card names one since 2026-12-17 (Jonathan:
        "everything should default to full chord version"; ca-35, ca-36, ca-51, ca-59 and ca-61 had 'power'); a built
        song names one only when the Song builder's Opens on says Power (app/builtsongs.js), his own pick there;
     3. else the class setting.
   checks.mjs 1cc runs all three on every card that has both versions, with the setting absent, Full and Power, and a
   pick made under each setting through a reload. */
let caClassChordStart = 'full';
function caSetClassChordStart(v){ caClassChordStart = v === 'power' ? 'power' : 'full'; }
function caClassChordDefault(){
  if(IS_TEACHER_MODE && typeof teacherClassConfig !== 'undefined' && teacherClassConfig) return teacherClassConfig.chordDefault === 'power' ? 'power' : 'full';
  return caClassChordStart;
}
function caChordMode(a){
  if(!caHasChordVersions(a)) return 'full';
  const s = caChordModes[a.id];
  const m = s && typeof s === 'object' ? ((s.under === 'power' ? 'power' : 'full') === caClassChordDefault() ? s.mode : null) : s;
  if(m === 'power' || m === 'full') return m;
  if(a.chordStart === 'power' || a.chordStart === 'full') return a.chordStart;
  return caClassChordDefault();
}
/* ── Key versions: one activity, two keys ──
   Madrecita Querida (ca-36): the record is in F, so full chords would be
   F and Bb barres; a second copy of the record raised to G gives open G, C
   and D7. An activity opts in with
     key: 'G',                         // the key its chords are written in
     keyStart: 'G',                    // optional: the key it opens on
     keyVersions: { F: { track, full: { <chord>: <shape> },
                                power: { <chord>: <shape> } } }
   and the card shows a Key of G / Key of F switch beside the chord switch.
   In another key caView swaps every chord through that key's `full` map
   (or its `power` map when the chord switch says Power chords), renames the
   "[G]" marks the same way, and plays the key's own `track` — the same
   record pitch-shifted with the timing held, so its bar map is identical
   (checks.mjs 1d pins that). Same id, checks and tick keys in every key.
   The choice is per viewer in localStorage (`caKeyModes`, { id: key }),
   like the chord switch. */
const CA_KEY_MODES_KEY = 'caKeyModes';
let caKeyModes = (() => {
  try { const v = JSON.parse(localStorage.getItem(CA_KEY_MODES_KEY) || '{}'); return v && typeof v === 'object' ? v : {}; }
  catch(e) { return {}; }
})();
function caHasKeyVersions(a){ return !!(a && a.key && a.keyVersions && typeof a.keyVersions === 'object' && Object.keys(a.keyVersions).length); }
function caKeyList(a){ return caHasKeyVersions(a) ? [a.key].concat(Object.keys(a.keyVersions)) : []; }
function caKeyMode(a){
  if(!caHasKeyVersions(a)) return null;
  const k = caKeyModes[a.id] || a.keyStart || a.key;
  return caKeyList(a).includes(k) ? k : a.key;
}
/* ── Recording versions: one activity, two recordings of the song ──
   All Along the Watchtower has a switch between the Neil Young track and
   the Jimi Hendrix track, Jimi the default. Unlike a key
   version (the same record moved, so the same bar map), a different
   RECORDING has its own tempo, bars, form and chord rhythm, so a version
   carries everything that depends on the track:
     recording: 'jimi',                 // the recording the data above is written for
     recordingLabel: 'Jimi Hendrix', recordingLabel_es: 'Jimi Hendrix',
     recordingGroup: 'all-along-the-watchtower',   // one choice for every card of the song
     recordingStart: 'jimi',            // optional: the one it opens on
     recordingVersions: { neil: { label, label_es, track,
                                  card: { sections, caption, ... } } }
   caView lays the version's `card` fields over the activity's own and plays
   its `track`; the checks, tick keys and id are the activity's, unchanged.
   A version may also carry `title`, `title_es`, `intro` and `intro_es` beside
   `label` / `track` (not inside `card`), for a card whose name or blurb
   describes the recording (ca-40: Jimi's is "1 Strum per Chord", Neil's is
   "Down-Up Strum"). caView lays them over the activity too, so caTitle() and
   every renderer that reads the view show the recording on screen; the board,
   pins and the console's list rows read caTitle / teacherActivityTitle, so they
   follow the chosen recording the same way (as title_power does for ca-34).
   Known limit, the same trade title_power makes: a teacher rename is one title
   for the whole card (`activityTitles[id] = { en, base }`, base = the card's own
   title), so a rename typed on the Neil title shows on Jimi as well, and typing
   a version's own title on the other recording is stored as a rename, not
   cleared. The search index reads the card's own (Jimi) intro and title words.
   The choice is per viewer in localStorage (`caRecordingModes`, { group:
   recording }), like the key and chord switches. */
const CA_RECORDING_MODES_KEY = 'caRecordingModes';
let caRecordingModes = (() => {
  try { const v = JSON.parse(localStorage.getItem(CA_RECORDING_MODES_KEY) || '{}'); return v && typeof v === 'object' ? v : {}; }
  catch(e) { return {}; }
})();
function caHasRecordingVersions(a){ return !!(a && a.recording && a.recordingGroup && a.recordingVersions && typeof a.recordingVersions === 'object' && Object.keys(a.recordingVersions).length); }
function caRecordingList(a){ return caHasRecordingVersions(a) ? [a.recording].concat(Object.keys(a.recordingVersions)) : []; }
let caRecordingThisPage = {};   // { card id: recording }, memory only: an old link's card until it opens another way (caMergedOpenLyrics)
function caRecordingMode(a){
  if(!caHasRecordingVersions(a)) return null;
  const r = caRecordingThisPage[a.id] || caRecordingModes[a.recordingGroup] || a.recordingStart || a.recording;
  return caRecordingList(a).includes(r) ? r : a.recording;
}
const caChordViews = new WeakMap();   // raw activity -> Map('<key>|<mode>' -> view)
function caView(a){
  if(!a || a.__chordView) return a;
  const power = caChordMode(a) === 'power';
  const toFull = !power && !!caChordMap(a, 'full');   // a power-chord card shown in full chords (FULL CHORDS above)
  const k = caKeyMode(a);
  const kv = (k && k !== a.key) ? a.keyVersions[k] : null;
  const bass = caBassMode(a) === 'on';   // alternating bass — see BASS NOTES below
  const rec = caRecordingMode(a);
  const rv = (rec && rec !== a.recording) ? a.recordingVersions[rec] : null;
  const vw = typeof caCardViewPick === 'function' ? caCardViewPick(a) : null;   // Chords / Tab / Lyrics — CARD VIEWS, app/cards-views.js
  if(!power && !toFull && !kv && !bass && !rv && !vw) return a;
  const combo = (kv ? k : '') + '|' + (power ? 'power' : 'full') + (bass ? '|bass' : '') + (rv ? '|rec:' + rec : '') + (vw ? '|view:' + vw : '');
  let byCombo = caChordViews.get(a);
  if(!byCombo){ byCombo = new Map(); caChordViews.set(a, byCombo); }
  const hit = byCombo.get(combo);
  if(hit) return hit;
  const map = kv ? ((power ? kv.power : kv.full) || {}) : (power ? (caChordMap(a, 'power') || {}) : toFull ? caChordMap(a, 'full') : {});
  const alt = toFull && a.chordVersions.fullAlt && typeof a.chordVersions.fullAlt === 'object' ? a.chordVersions.fullAlt : {};
  const keys = Object.keys(map).sort((x, y) => y.length - x.length);
  const alts = keys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  /* "[A]" marks; on a power-chord card shown in full chords every power-chord NAME, bracketed or not ("Intro — D5 C5"):
     a letter and a 5 standing alone is a chord name in every string these cards hold. */
  const re = !keys.length ? null : toFull ? new RegExp('(^|[^A-Za-z0-9#♯♭])(' + alts + ')(?![A-Za-z0-9#♯♭])', 'g') : new RegExp('\\[(' + alts + ')\\]', 'g');
  const twin = toFull ? /^(.+)_full(_es)?$/ : power ? /^(.+)_power(_es)?$/ : null;
  const walk = v => {
    if(typeof v === 'string') return !re ? v : toFull ? v.replace(re, (m, pre, k) => pre + map[k].note) : v.replace(re, (m, k) => `[${map[k].note}]`);
    if(Array.isArray(v)) return v.map(walk);
    if(v && typeof v === 'object'){
      // The maps themselves are data, not content: never rename inside them.
      if(v === a.chordVersions || v === a.keyVersions || v === a.bassNotes || v === a.recordingVersions) return v;
      const c = Array.isArray(v.frets) ? (toFull && v.fullAs && alt[v.fullAs]) || (Object.prototype.hasOwnProperty.call(map, v.note) ? map[v.note] : null) : null;
      if(c) return { ...v, frets: c.frets.map(f => f.slice()), midi: c.midi.slice(), note: c.note };
      const out = {};
      Object.keys(v).forEach(k => { out[k] = walk(v[k]); });
      if(twin) Object.keys(v).forEach(k => {
        const m = twin.exec(k);
        if(m) out[m[1] + (m[2] || '')] = out[k];
      });
      return out;
    }
    return v;
  };
  const view = walk(a);
  if(kv && view.card) view.card = { ...view.card, track: kv.track };
  /* The recording's own bars, form and rhythm. In full chords they are renamed by the same walk first (ca-29's Neil
     Young card is written in power chords too); with no chord map the walk hands them back unchanged. */
  const rw = rv && toFull ? walk({ ...rv }) : rv;
  if(rv && view.card) view.card = { ...view.card, ...rw.card, track: rv.track };
  if(rv) ['title', 'title_es', 'intro', 'intro_es'].forEach(f => { if(rw[f]) view[f] = rw[f]; });   // its own name and blurb, where it has them (ca-40)
  if(bass && view.card) view.card = { ...view.card, __bass: a.bassNotes };
  /* A part (THE PARTS, app/cards-views.js) is written as played: its notes from the card as written, never renamed. */
  const asWritten = vw && typeof caCardViewIsPart === 'function' && caCardViewIsPart(vw) ? (rv ? rv.card : a.card) : null;
  if(vw && view.card) view.card = caCardViewCard(asWritten ? { ...view.card, otherViews: asWritten.otherViews } : view.card, vw);   // the view's sections and how it draws them, the recording's own (CARD VIEWS, RECORDINGS); never with the key / chord / bass versions (1er)
  view.__chordView = true;
  byCombo.set(combo, view);
  return view;
}
function caKeySwitchHtml(a){
  if(!caHasKeyVersions(a)) return '';
  const cur = caKeyMode(a);
  const id = escAttr(a.id);
  return `<div class="ca-chord-switch ca-key-switch" role="group" aria-label="${escAttr(t('ca.keyVersion'))}">`
    + caKeyList(a).map(k => `<button type="button" class="snip-toggle${k === cur ? ' on' : ''}" aria-pressed="${k === cur ? 'true' : 'false'}" onclick="caSetKeyMode('${id}','${escAttr(k)}')">${escHtml(t('ca.keyOf', {key: k}))}</button>`).join('')
    + `</div>`;
}
/* Redraw in the other key — same shape as caSetChordMode below. */
function caSetKeyMode(id, k){
  const a = (window.CLASS_ACTIVITIES || []).find(x => x.id === id);
  if(!a || !caKeyList(a).includes(k) || caKeyMode(a) === k) return;
  caKeyModes[id] = k;
  try { localStorage.setItem(CA_KEY_MODES_KEY, JSON.stringify(caKeyModes)); } catch(e) {}
  stopCardAudio();
  if(IS_TEACHER_MODE && caTeacherRedraw(id)) return;
  caOpenId = id;
  renderClassActivities();
}
function caRecordingSwitchHtml(a){
  if(!caHasRecordingVersions(a)) return '';
  const cur = caRecordingMode(a);
  const label = r => r === a.recording ? tf(a, 'recordingLabel') : tf(a.recordingVersions[r], 'label');
  return `<div class="ca-chord-switch ca-key-switch ca-rec-switch" role="group" aria-label="${escAttr(t('ca.recordingVersion'))}">`
    + (typeof caSwitchLabelHtml === 'function' ? caSwitchLabelHtml(a, 'ca.recordingVersion') : '')   /* "Recording", beside a view switch only (CARD VIEWS, app/cards-views.js) */
    + caRecordingList(a).map(r => `<button type="button" class="snip-toggle${r === cur ? ' on' : ''}" aria-pressed="${r === cur ? 'true' : 'false'}" onclick="caSetRecordingMode(${jsonAttrArg(a.id)},${jsonAttrArg(r)})">${escHtml(label(r))}</button>`).join('')
    + `</div>`;
}
/* Redraw a card in the teacher console after one of its switches. The Teacher
   view songs tab (renderTeacherViewSongs, teacher.js) draws its own card and
   leaves a card that is already up alone on a config re-read, so it is told
   to start over; any other console page is the activity's detail page. Without
   this a switch on ca-40 swapped the room's projector card for the Class
   activities detail page. Used by all four switches. */
function caTeacherRedraw(id){
  if(typeof teacherView !== 'undefined' && teacherView === 'tsongs' && typeof renderTeacherViewSongs === 'function'){
    const cur = document.querySelector('[data-tvs]');
    if(cur) cur.removeAttribute('data-tvs');
    renderTeacherViewSongs();
    return true;
  }
  if(typeof renderTeacherActivityDetail === 'function'){ renderTeacherActivityDetail(id); return true; }
  return false;
}
/* Redraw with the other recording — same shape as caSetKeyMode. The choice
   belongs to the song (recordingGroup), so every card of it follows. */
function caSetRecordingMode(id, r){
  const a = (window.CLASS_ACTIVITIES || []).find(x => x.id === id);
  if(!a || !caRecordingList(a).includes(r) || caRecordingMode(a) === r) return;
  caRecordingThisPage = {};   // a pick of the viewer's own ends an old link's page-only recording
  caRecordingModes[a.recordingGroup] = r;
  try { localStorage.setItem(CA_RECORDING_MODES_KEY, JSON.stringify(caRecordingModes)); } catch(e) {}
  if(typeof caCardViewsFollowRecording === 'function') caCardViewsFollowRecording(a.recordingGroup);   // a view the new recording lacks: back to the card's own (CARD VIEWS)
  stopCardAudio();
  if(IS_TEACHER_MODE && caTeacherRedraw(id)) return;
  caOpenId = id;
  renderClassActivities();
}
/* THE CHORDS ROW (Jonathan, 2026-12-12): the pair is its own row, named "Chords" on every card that has it (CSS
   .ca-chords-row, the first switch row on a practice card: caCardBodyHtml). On ca-29 it used to sit unnamed on the
   Recording row and read as two more recordings. */
function caChordSwitchHtml(a){
  if(!caHasChordVersions(a)) return '';
  const p = caChordMode(a) === 'power';
  return `<div class="ca-chord-switch ca-chords-row" role="group" aria-label="${escAttr(t('ca.chordVersion'))}">`
    + `<span class="ca-switch-label" aria-hidden="true">${escHtml(t('ca.chordVersion'))}</span>`
    + `<button type="button" class="snip-toggle${p ? '' : ' on'}" aria-pressed="${p ? 'false' : 'true'}" onclick="caSetChordMode(${jsonAttrArg(a.id)},'full','${p ? 'power' : 'full'}')">${escHtml(t('ca.chordFull'))}</button>`
    + `<button type="button" class="snip-toggle${p ? ' on' : ''}" aria-pressed="${p ? 'true' : 'false'}" onclick="caSetChordMode(${jsonAttrArg(a.id)},'power','${p ? 'power' : 'full'}')">${escHtml(t('ca.chordPower'))}</button>`
    + `</div>`;
}
/* Redraw in the other version. stopCardAudio first: the tab or song that
   was playing belongs to markup about to be replaced. Not the full sweep —
   a metronome the student started stays on (see the two silencers).
   `drawn` is the mode the pressed card was drawn in (caChordSwitchHtml): a card left open in a hidden tab while the
   class setting changed is drawn in the old mode (activities-list.js holds the redraw), and a press is judged by what
   the student sees, so Power still redraws and a press of the button already shown pressed stores nothing (review
   R1-1, 2026-12-12). The pick is stored with the class setting it was made under (SONGS OPEN ON). */
function caSetChordMode(id, mode, drawn){
  const want = mode === 'power' ? 'power' : 'full';
  const a = (window.CLASS_ACTIVITIES || []).find(x => x.id === id);
  const shown = drawn === 'power' || drawn === 'full' ? drawn : a ? caChordMode(a) : null;
  if(shown === want) return;
  caChordModes[id] = { mode: want, under: caClassChordDefault() };   // stored either way: the card's own start may be 'power'
  try { localStorage.setItem(CA_CHORD_MODES_KEY, JSON.stringify(caChordModes)); } catch(e) {}
  stopCardAudio();
  if(IS_TEACHER_MODE && caTeacherRedraw(id)) return;
  caOpenId = id;
  renderClassActivities();
}
/* ── BASS NOTES: Strum only / Alternating bass ──
   Draw the bass notes in the TAB, open on Alternating bass, in both chord
   versions (ca-35).

   A practice card opts in with
     bassNotes: { <chord name as shown>: { root: [string, fret],
                                           fifth: [string, fret] } }
     bassStart: 'on' | 'off'           // optional: how it opens (else off)
     bassDirections / bassDirections_es  // added to the card's directions when on
   keyed by the name the card SHOWS, so the power view looks up A5, not A.
   (The directions line, not the intro: an open practice card shows no
   intro — only the closed card's one-sentence blurb.) With the bass on,
   caView hands the map to the chord grid as `card.__bass`, and
   caCardBodyHtml adds bassDirections to its directions line;
   renderChordGridRow then draws, on beat 1
   of every bar, the one bass note to pick: the root in the first bar of a
   chord, the 5th in the next, back and forth until the chord changes (a
   new chord starts again on its root). In a bar where the chord itself
   starts on beat 1, its fret on that string is the bass note and is marked,
   not drawn twice (the chord's own fret wins in renderChordGridRow). The
   mark is purple AND underlined (styles.css) — colour alone would vanish
   under the cursor. A rest gets no bass note; a note-by-note section
   (chordGrid:false) is never touched. Display only: no `notes` change, so the
   audio, the beats, the checks and the tick keys are the same both ways.
   The choice is per viewer in localStorage (`caBassModes`, { id: 'on' |
   'off' }), like the chord switch. checks.mjs 1d validates the map (every
   chord the card shows, each note the chord's real root / 5th) and 1bv
   counts the drawn notes in every view. */
const CA_BASS_MODES_KEY = 'caBassModes';
let caBassModes = (() => {
  try { const v = JSON.parse(localStorage.getItem(CA_BASS_MODES_KEY) || '{}'); return v && typeof v === 'object' ? v : {}; }
  catch(e) { return {}; }
})();
function caHasBass(a){ return !!(a && caIsCard(a) && a.bassNotes && typeof a.bassNotes === 'object' && Object.keys(a.bassNotes).length); }
function caBassMode(a){
  if(!caHasBass(a)) return null;
  const m = caBassModes[a.id] || a.bassStart;
  return m === 'on' ? 'on' : 'off';
}
function caBassSwitchHtml(a){
  if(!caHasBass(a)) return '';
  const on = caBassMode(a) === 'on';
  const id = jsonAttrArg(a.id);
  return `<div class="ca-chord-switch ca-bass-switch" role="group" aria-label="${escAttr(t('ca.bassVersion'))}">`
    + `<button type="button" class="snip-toggle${on ? '' : ' on'}" aria-pressed="${on ? 'false' : 'true'}" onclick="caSetBassMode(${id},'off')">${escHtml(t('ca.bassOff'))}</button>`
    + `<button type="button" class="snip-toggle${on ? ' on' : ''}" aria-pressed="${on ? 'true' : 'false'}" onclick="caSetBassMode(${id},'on')">${escHtml(t('ca.bassOn'))}</button>`
    + `</div>`;
}
/* Redraw with or without the bass — same shape as caSetChordMode above. */
function caSetBassMode(id, mode){
  const want = mode === 'on' ? 'on' : 'off';
  const a = (window.CLASS_ACTIVITIES || []).find(x => x.id === id);
  if(!a || caBassMode(a) === want) return;
  caBassModes[id] = want;   // stored either way: the card's own start may be 'on'
  try { localStorage.setItem(CA_BASS_MODES_KEY, JSON.stringify(caBassModes)); } catch(e) {}
  stopCardAudio();
  if(IS_TEACHER_MODE && caTeacherRedraw(id)) return;
  caOpenId = id;
  renderClassActivities();
}
/* The bass note on beat 1 of each bar of one grid row: { <column>: { s, f } }
   — string and fret. Pure: no DOM. */
function pcBassMarks(events, row, bpb, bass){
  const out = {};
  if(!bass) return out;
  const used = Math.round((row.b1 - row.b0) * 2);
  for(let c = 0; c < used; c += bpb * 2){
    const pos = row.b0 + c / 2;
    const ev = events.find(e => !e.rest && e.start <= pos + 1e-6 && pos < e.start + e.beats - 1e-6);
    const b = ev && bass[ev.name];
    if(!b) continue;
    const k = Math.round(pos / bpb) - Math.ceil(ev.start / bpb - 1e-6);   // bars of this chord before this one
    const pick = k % 2 ? b.fifth : b.root;
    out[c] = { s: pick[0], f: pick[1] };
  }
  return out;
}
function caIsCard(a){ return !!(a && a.view === 'card' && a.card); }
function caCardChecks(a){ return (a && a.card && Array.isArray(a.card.checks)) ? a.card.checks : []; }
/* The ticks an activity counts: a ladder's steps. Every "n of m done" reader
   goes through these two so they can't disagree about what finishing means.
   A practice card counts NONE: it
   has no checklist, and its Mark complete button finishes it outright (no
   nudge, no "n of m"). Its checks stay in the data, and ticks a student saved
   (`<id>:c<n>`) stay in their progress; nothing reads them. */
function caTickKeys(a){
  if(caIsCard(a)) return [];
  // A paths activity counts the steps on the student's route (caRoute).
  return caRoute(a).map(si => `${a.id}:${si}`);
}
function caRequiredTickKeys(a){
  return caTickKeys(a);
}
function caTickCount(keys){ return keys.filter(k => caStepDone[k] === true).length; }
