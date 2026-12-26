/* ════════════════════════════════════════════════════════════════════
   Guitar Class — TEACHER DASHBOARD  (split out of app.js)

   The ?teacher=true view: a skills grid + written-response reader over all
   students' Firestore docs. Loaded as a plain <script> AFTER app.js. It uses
   globals defined elsewhere (escHtml/userHeaderHtml/ensureDb/db in app.js,
   TEACHER_EMAIL in firebase-config.js, SETS from the module files); all are
   resolved at call time, so load order among the deferred scripts is fine.
   ════════════════════════════════════════════════════════════════════ */

/* ══════════════════════════════════════════════
   TEACHER DASHBOARD
   ══════════════════════════════════════════════ */
/* IS_TEACHER_MODE is declared in app.js, not here: app.js's auth callback
   reads it before this file is guaranteed to have loaded. */
let teacherSetId=null, allStudents=[];
/* Archived students are hidden from every dashboard view without touching
   their progress doc. allStudentsRaw holds the full roster straight from
   Firestore; allStudents is the filtered list that every existing view
   already reads, so archiving needs no changes in those views. Flip
   teacherShowArchived (Manage view) to fold them back in. */
let allStudentsRaw=[], teacherShowArchived=false;
/* ── Class period (4, 7, or CAS) ──────────────────────────────────────────
   A student's effective period is the teacher's override if there is one,
   else the student's own answer, else nothing. The two halves are stored
   apart on purpose: the student's answer is a field on their own progress
   doc, which firestore.rules lets the teacher READ but not write, so a
   correction has to land somewhere the teacher can write — config/class,
   next to paused/archived/gameOverrides. Nothing here is derived and
   stored; it is recomputed wherever it's shown.

   Named teacherStudentPeriod, not studentPeriod: app.js already declares a
   `let studentPeriod` at script scope, and both files share one global
   scope — a top-level `function studentPeriod(){}` here would collide with
   that lexical binding and throw before a single line of this file ran. */
function teacherStudentPeriod(stu, cfg){
  const ov=((cfg||teacherClassConfig)&&(cfg||teacherClassConfig).periodOverrides)||{};
  return ov[stu.uid] || stu.period || '';
}
// Is the shown period the teacher's correction rather than the student's
// own answer? Drives the "set" marker in the Manage table.
function teacherPeriodIsOverride(stu){
  const ov=(teacherClassConfig&&teacherClassConfig.periodOverrides)||{};
  return !!ov[stu.uid];
}
// Small "P4" tag beside a student's name in the Students list and on their
// detail page. Silent when the student has no period yet — an empty pill
// beside every name would read as a rendering bug rather than as "untagged",
// and the Unassigned filter is where you go looking for those.
function teacherPeriodPillHtml(stu){
  const p=teacherStudentPeriod(stu);
  const label=p==='CAS'?'CAS':p?'P'+p:'';
  return p?` <span class="stu-period" title="Class period ${escAttr(p)}">${escHtml(label)}</span>`:'';
}
/* A student's name as a link: opens that student's side panel (teacher-find.js), or their full page on the Students
   roster. One helper for every list that shows a name. */
function teacherNameLinkHtml(stu, label){
  const name=label||stu.name||stu.email||'(no name)';
  return `<button type="button" class="t-name-link" data-open-student data-uid="${escAttr(stu.uid)}" title="${escAttr('Open '+name)}">${escHtml(name)}</button>`;
}
/* The teacher's "Open through Module N" for one student — config/class
   .moduleOpenThrough[uid], set in the Manage view. Returns the validated
   module number (2..12) or 0 for none, the same rule app.js applies when it
   reads the value into its own `moduleOpenThrough`. Named with the teacher
   prefix because both files share one global scope and app.js owns the
   unprefixed name. */
function teacherStudentOpenThrough(stu, cfg){
  const map=((cfg||teacherClassConfig)&&(cfg||teacherClassConfig).moduleOpenThrough)||{};
  const n=Number(map[stu.uid]);
  return (Number.isInteger(n) && n>=2 && n<=12) ? n : 0;
}
/* What is actually in force for the student: their own value or the
   class-wide floor CLASS_OPEN_THROUGH (config-main.js), whichever is higher —
   the same rule as app.js classOpenThrough(). */
function teacherEffectiveOpenThrough(stu, cfg){
  return Math.max(teacherStudentOpenThrough(stu, cfg), (typeof CLASS_OPEN_THROUGH === 'number') ? CLASS_OPEN_THROUGH : 0);
}
// "Open → M4" tag beside a student's name in the Students list. Silent when
// unset, same as the period pill.
function teacherOpenThroughPillHtml(stu){
  const n=teacherStudentOpenThrough(stu);
  return n?` <span class="stu-period" title="Modules up to ${n} opened in Manage">Open &#x2192; M${n}</span>`:'';
}
// "Blocked by N" tag beside a student's name in the Students list — how many
// of today's activities/checks are currently holding them out of the rest of
// the site (see the activity gate, app.js caBlockers). Silent when there's
// nothing blocking, same reasoning as the period pill: an empty badge on
// every row would read as broken, not as "all clear". Defined here (and not
// beside teacherBlockersFor, further down) so it sits next to the pill it
// renders alongside.
function teacherBlockedBadgeHtml(stu){
  const n=teacherBlockersFor(stu, teacherClassConfig).length;
  return n?` <span class="stu-period stu-blocked" title="${n} of today's activities not yet done or cleared — In-Class Activities opens first when they sign in">Pending ${n}</span>`:'';
}
/* 'all' | '4' | '7' | 'CAS' | 'none'. Persisted per-device so a mid-period
   reload comes back to the class the teacher was actually looking at. */
let teacherPeriodFilter=(function(){
  let v=null;
  try{ v=localStorage.getItem('gc-teacher-period'); }catch(e){}
  return (v==='4'||v==='7'||v==='CAS'||v==='none') ? v : 'all';
})();
/* Every dashboard view renders from allStudents, so both roster filters
   are applied in this one place and the whole console — skills grid,
   summary cards, responses, trouble spots, students list — follows. The
   Manage view is the deliberate exception: it renders from allStudentsRaw,
   because it is where you FIX a wrong period and must show everyone. */
/* The archived list of the newest GOOD settings read: a failed read is {}, and filtering by it brought every
   archived student back into every view (a write whose follow-up read failed, a view's own failed read). Kept here and
   by loadAllStudents before its progress read goes out. */
let teacherArchivedKept=null;
function teacherApplyRosterFilter(){
  if(teacherClassConfigReadOk) teacherArchivedKept=(teacherClassConfig&&teacherClassConfig.archived)||{};
  const arch=teacherArchivedKept||{};
  const onRoster = teacherShowArchived ? [...allStudentsRaw] : allStudentsRaw.filter(s=>!arch[s.uid]);
  allStudents = teacherPeriodFilter==='all' ? onRoster
    : teacherPeriodFilter==='none' ? onRoster.filter(s=>!teacherStudentPeriod(s))
    : onRoster.filter(s=>teacherStudentPeriod(s)===teacherPeriodFilter);
  /* A filter onto nobody falls back to All — the last Unassigned student
     just got a period (and that button disappears at zero, so it couldn't
     be switched off), or a period has no one in it. Otherwise the saved
     choice sticks and every view reads "No student data yet". Skipped while
     the roster itself is empty, so a render before the first load can't
     wipe the saved choice. */
  if(teacherPeriodFilter!=='all' && !allStudents.length && onRoster.length){
    teacherPeriodFilter='all';
    try{ localStorage.setItem('gc-teacher-period', 'all'); }catch(e){}
    allStudents=onRoster;
  }
  renderTeacherPeriodFilter(onRoster);
}
/* The segmented control itself. Repainted from teacherApplyRosterFilter so
   the Unassigned count follows every override the teacher sets, and lives
   in the top bar rather than inside one view — the filter is
   class-wide, and burying it in Manage would hide it from the four views
   that actually benefit. */
function renderTeacherPeriodFilter(onRoster){
  const box=document.getElementById('t-period-filter');
  if(!box) return;
  const arch=(teacherClassConfigReadOk ? (teacherClassConfig&&teacherClassConfig.archived) : teacherArchivedKept)||{};
  const list=onRoster||(teacherShowArchived?allStudentsRaw:allStudentsRaw.filter(s=>!arch[s.uid]));
  const unassigned=list.filter(s=>!teacherStudentPeriod(s)).length;
  const seg=(val,label)=>`<button class="tg-seg-btn ${teacherPeriodFilter===val?'on':''}" data-set-period-filter data-period="${val}">${label}</button>`;
  // The Unassigned segment disappears at zero rather than sitting there as a
  // dead "(0)" — once everyone is tagged it is a filter onto an empty room.
  box.innerHTML=seg('all','All')+seg('4','P4')+seg('7','P7')+seg('CAS','CAS')
    +(unassigned?seg('none',`Unassigned (${unassigned})`):'');
}
function teacherSetPeriodFilter(v){
  if(v!=='all'&&v!=='4'&&v!=='7'&&v!=='CAS'&&v!=='none') return;
  teacherPeriodFilter=v;
  try{ localStorage.setItem('gc-teacher-period', v); }catch(e){}
  teacherApplyRosterFilter();
  if(teacherView==='manage') renderTeacherManage();   // Manage shows everyone, but its filter chrome still repaints
  else { renderTeacherBody(); renderTeacherSummary(); }
}
/* "Student view" button in the dashboard header. Opens the site root in a
   new tab with no ?teacher=true and no hash — same browser, same signed-in
   Firebase session, so it lands on the ordinary student app AS the teacher's
   own account. That still isn't a real student session: isGatePreviewer()
   in app.js recognizes TEACHER_EMAIL and skips the sequential set gate and
   the day's-activities gate, and there's no progress on the teacher's own
   account to show — it's for checking layout/copy/flow, not standing in for
   a specific student. */
function teacherOpenStudentView(){
  const url=new URL(window.location.href);
  url.search='';
  url.hash='';
  window.open(url.toString(), '_blank', 'noopener');
}

async function showTeacherApp(user){
  document.getElementById('auth-wall').style.display='none';
  document.getElementById('app').style.display='none';
  if(user.email!==TEACHER_EMAIL){
    document.getElementById('teacher-denied').style.display='block';
    document.getElementById('user-area').innerHTML=userHeaderHtml(user);
    if(window.PM) PM.syncHeader(false);   // the console never shows the practice-minutes strip
    return;
  }
  document.getElementById('teacher-app').style.display='block';
  document.getElementById('user-area').innerHTML=userHeaderHtml(user);
  if(window.PM) PM.syncHeader(false);   // same: hidden on the console (PM_HOST.user() is null there too)
  /* The site's own reload for an update: open the view the console was on,
     not the default one (app.js "Back where you were after an update").
     HERE, before the sidebar below goes live: the module files load for
     several seconds further down, and a click made during that wait must
     stand. Applied after it, the restore put the teacher back on the old
     view a few seconds after they had picked a new one. */
  const resumed=teacherResumeApply(typeof swResumeTake==='function' ? swResumeTake(user, true) : null);
  teacherBuildChrome();
  // Students-view clicks (a roster row, the skills grid's name cell, the
  // detail page's back link) go through data-uid + one delegated listener
  // instead of building onclick="…('uid')" strings, so a Firestore uid is
  // never interpolated into an inline JS string literal. Bound to the
  // stable outer shell, not #t-grid-container — that element's innerHTML
  // gets replaced on every render, but the shell doesn't, so the guard
  // here is obviously correct rather than subtly correct.
  const shell=document.getElementById('teacher-app');
  if(shell && !shell.dataset.delegated) teacherBindShell(shell);
  // The teacher grid spans every set, so load all module data first. Sequential
  // keeps SETS in module order so the week tabs render 1→8 left to right.
  // A module that fails to load silently shrinks the skill universe and
  // inflates every percentage below, so failures are logged and surfaced
  // rather than swallowed.
  const moduleLoadErrors=[];
  for(const m of MODULE_MANIFEST){
    try{ await loadModuleData(m.num); }
    catch(e){ console.warn(`Teacher dashboard: failed to load skill data for Module ${m.num}`, e); moduleLoadErrors.push(m.num); }
  }
  showTeacherLoadWarning(moduleLoadErrors);
  renderTeacherSetTabs();
  const firstSet=SETS.find(w=>!w.locked&&w.skills&&w.skills.length>0);
  if(firstSet){ teacherSetId=firstSet.id; activateTeacherSetTab(firstSet.id); }
  // The skills grid's set from before an update reload: only now do the sets exist to check it against.
  const resumedSet=resumed && typeof resumed.set==='string' && SETS.find(w=>w.id===resumed.set && !w.locked && w.skills && w.skills.length>0);
  if(resumedSet){ teacherSetId=resumedSet.id; renderTeacherSetTabs(); }
  /* Mark the view the console is on in the sidebar: Class activities, the one
     restored above, or one clicked while the modules loaded. An activity
     opened from Songs or a student's page keeps THAT item lit
     (openActivityDetail does the same). */
  applyTeacherViewChrome(teacherView==='activities' && teacherActivityScreen()==='detail' ? (activityDetailFrom==='songs' ? 'songs' : 'students') : teacherView);
  const firstPaint=loadAllStudents();
  /* The scroll position from before an update reload. Its 8 seconds start
     only now that the roster is on screen (the module files and the roster
     can take longer than that on their own); the watcher has
     been running since the top, so a click or scroll during the load has
     already cancelled it. */
  if(resumed && resumed.watch){
    const y=Number(resumed.y)||0, w=resumed.watch;
    Promise.resolve(firstPaint).catch(()=>{}).then(()=>{ if(y>0 && !w.touched) swResumeScroll(()=>window, ()=>y, w, null); else w.off(); });
  }
}

/* showTeacherApp()'s pieces. The console's chrome, built once: the sidebar, the
   top bar's period filter and Refresh, the skills grid's extra legend rows. */
function teacherBuildChrome(){
  // The find box in the purple header (teacher-find.js).
  if(typeof teacherFindBuild==='function') teacherFindBuild();
  // The Students tabs strip and the back link's bar above the page (teacher-nav.js).
  if(typeof teacherNavBuild==='function') teacherNavBuild();
  /* The sidebar (Layout A, 2026-11-08) — one button per view, grouped, built
     from TEACHER_NAV.
     A delegated click on the
     shell (below) does the switching. Guarded so re-entering teacher mode
     doesn't build it twice. Its units tree (#t-side-tree) is empty here and
     is filled by teacherPaintSideTree once the class settings have loaded. */
  const side=document.getElementById('t-side');
  if(side && !side.querySelector('[data-view]')) side.innerHTML=teacherNavHtml();
  /* Class-period filter and Refresh, in the slim top bar beside Student
     view. The filter narrows the roster every view renders from rather than
     switching views; renderTeacherPeriodFilter fills it in once the roster
     has loaded. Refresh re-reads student progress (teacherRefreshStudents)
     and says how old the progress on screen is. */
  const tools=document.getElementById('t-topbar-tools');
  if(tools && !document.getElementById('t-period-filter')){
    tools.insertAdjacentHTML('afterbegin', `<div class="tg-seg t-period-filter" id="t-period-filter" role="group" aria-label="Filter by class period"></div>`
      +`<span id="t-refresh-bar" class="t-refresh-bar">`
      +`<span class="tg-seg"><button type="button" class="tg-seg-btn" data-refresh-students title="Read every student's progress again: Done counts, who hasn't finished, Pending">Refresh</button></span>`
      +`<span data-refresh-when></span></span>`);
  }
  // Two extra legend rows for the skills grid's got-it markers — the plain
  // green check (index.html's static legend) doesn't distinguish a Coach
  // pass or a gate override from a self-declared "I've got it!". Inserted
  // here rather than in index.html so the whole feature stays in this file;
  // guarded the same way as the sidebar above.
  const legend=document.getElementById('t-legend');
  if(legend && !legend.querySelector('[data-leg="coach-verified"]')){
    legend.insertAdjacentHTML('beforeend', `<div class="t-leg" data-leg="coach-verified"><span class="tck yes" style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border:2px solid var(--blue-text)">${TCK_CHECK_SVG}</span> Listening Coach verified</div>`);
  }
  if(legend && !legend.querySelector('[data-leg="deck-verified"]')){
    legend.insertAdjacentHTML('beforeend', `<div class="t-leg" data-leg="deck-verified" title="The skill's shuffle deck was passed at 90% or better within the time limit — the app checked it, not the honor system."><span class="tck yes" style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border:2px solid var(--green-text)">${TCK_CHECK_SVG}</span> Shuffle-deck verified</div>`);
  }
  if(legend && !legend.querySelector('[data-leg="coach-override"]')){
    legend.insertAdjacentHTML('beforeend', `<div class="t-leg" data-leg="coach-override" title="Marked without a passing Listening Coach check or a qualifying deck run — for Coach skills usually a mic or room issue, not a sign the student can't play it."><span class="tck yes" style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border:2px dashed var(--text3)">${TCK_CHECK_SVG}</span> Marked without a Coach pass / deck run</div>`);
  }
}

/* The delegated listeners on the stable console shell, bound once
   (showTeacherApp guards with shell.dataset.delegated). Each handler is a
   named function below. */
function teacherBindShell(shell){
  shell.dataset.delegated='1';
  shell.addEventListener('click', teacherShellClick);
  // Same delegation pattern as the click listener above, on the same stable
  // shell — the date <input> in renderTeacherActivities re-renders often,
  // this listener doesn't need to.
  shell.addEventListener('change', teacherShellChange);
  // The Class activities list's search box: repaint the rows on every key.
  shell.addEventListener('input', teacherShellInput);
  /* An <details> in the board remembers whether it was open across the
     next re-render — the board repaints on every write, and an Archived
     list that snapped shut each time would be unusable. `toggle` doesn't
     bubble, hence the capture phase. */
  shell.addEventListener('toggle', teacherShellToggle, true);
  /* Leaving a release-date box saves what was typed in it (focusout, not
     blur — blur doesn't bubble to this listener). Moving between the
     box's own month/day/year fields stays inside the box and fires
     nothing. A box removed by a repaint is skipped: its half-typed value
     is gone from the screen, and saving it unseen is the bug this fixes. */
  shell.addEventListener('focusout', teacherShellFocusOut);
  /* Coming back to this tab: re-read student progress (on the views that
     redraw cheaply) and the new-reports count, and start or stop the
     once-a-minute timer — it doesn't run while the tab is hidden. Bound
     here, inside the run-once block, so a second showTeacherApp can't
     add a second listener. */
  document.addEventListener('visibilitychange', teacherOnVisibilityChange);
  /* Drag and drop for the board. Bound to the same stable shell for the
     same reason as the click listener — the board's innerHTML is replaced
     on every render, so per-card listeners would have to be re-bound. */
  shell.addEventListener('dragstart', teacherBoardDragStart);
  shell.addEventListener('dragover',  teacherBoardDragOver);
  shell.addEventListener('dragenter', teacherBoardDragOver);
  shell.addEventListener('drop',      teacherBoardDrop);
  shell.addEventListener('dragend',   teacherBoardDragEnd);
  // ...and the dragend that never arrives — see teacherBoardStaleDragCheck.
  document.addEventListener('mousemove', teacherBoardStaleDragCheck, {capture:true, passive:true});
  document.addEventListener('mousedown', teacherBoardStaleDragCheck, true);
  // Enter saves, Escape backs out — the rename box is a one-line field in a
  // table cell, not a form, so there's no submit event to lean on.
  shell.addEventListener('keydown', teacherShellKeydown);
}

/* A click anywhere on the console shell. */
function teacherShellClick(e){
  // A rail row, a Students tab or the back link makes no back link of its own (teacher-nav.js).
  teacherNavClickNote(e);
  const navBack=e.target.closest('[data-nav-back]');
  if(navBack){ teacherNavGoBack(); return; }
  const stuTab=e.target.closest('[data-stu-tab]');
  if(stuTab){ setTeacherView(stuTab.dataset.stuTab); return; }
  // The units tree under Class activities: a row shows that unit, the arrow folds the tree.
  const sideUnit=e.target.closest('#t-side [data-side-unit]');
  if(sideUnit){ teacherOpenUnitFromSide(sideUnit.dataset.sideUnit); return; }
  if(e.target.closest('#t-side [data-side-fold]')){ teacherToggleSideTree(); return; }
  const sideFold=e.target.closest('#t-side [data-side-group-fold]');
  if(sideFold){ teacherToggleSideGroup(sideFold.dataset.sideGroupFold); return; }
  const navBtn=e.target.closest('#t-side [data-view]');
  // A Manage item opens Manage on its section (teacher-manage-layout.js).
  if(navBtn && navBtn.dataset.manageSection){ teacherManageOpen(navBtn.dataset.manageSection); return; }
  if(navBtn){ setTeacherView(navBtn.dataset.view); return; }
  // ── Class activities: the list + tabbed detail ──
  const taPick=e.target.closest('[data-ta-pick]');
  if(taPick){ teacherPickActivity(taPick.dataset.id); return; }
  const taFilter=e.target.closest('[data-ta-filter]');
  if(taFilter){ teacherSetActivityFilter(taFilter.dataset.taFilter); return; }
  const taUnit=e.target.closest('[data-ta-unit]');
  if(taUnit){ teacherToggleUnit(taUnit.dataset.taUnit); return; }
  const taTab=e.target.closest('[data-ta-tab]');
  if(taTab){ teacherSetDetailTab(taTab.dataset.taTab); return; }
  if(e.target.closest('[data-ta-board-open]')){ teacherOpenArrangeBoard(); return; }
  if(e.target.closest('[data-ta-board-back]')){ teacherCloseArrangeBoard(); return; }
  const taGoto=e.target.closest('[data-ta-goto-view]');
  if(taGoto){ setTeacherView(taGoto.dataset.taGotoView); return; }
  const todayGo=e.target.closest('[data-today-go]');
  if(todayGo){ teacherTodayGo(todayGo.dataset.todayGo); return; }
  if(e.target.closest('[data-refresh-students]')){ teacherRefreshStudents({manual:true}); teacherRefreshReportsBadge(); return; }
  if(e.target.closest('[data-back-to-students]')){ backToStudentsRoster(); return; }
  const pmSort=e.target.closest('[data-pm-sort]');
  if(pmSort){ teacherSetMinutesSort(pmSort.dataset.pmSort); return; }
  if(e.target.closest('[data-pm-refresh]')){ if(!teacherPmLoading){ teacherPmError=''; teacherLoadMinutes(); } return; }
  const games=e.target.closest('[data-set-games]');
  if(games){ teacherSetStudentGames(games.dataset.uid, games.dataset.state); return; }
  if(e.target.closest('[data-toggle-archived]')){ teacherToggleShowArchived(); return; }
  if(e.target.closest('[data-open-all-through]')){ teacherOpenAllThrough(); return; }
  const manageSort=e.target.closest('[data-manage-sort]');
  if(manageSort){ teacherSetManageSort(manageSort.dataset.manageSort, manageSort.dataset.value); return; }
  const paused=e.target.closest('[data-set-paused]');
  if(paused){ teacherSetStudentPaused(paused.dataset.uid, paused.dataset.state); return; }
  const archived=e.target.closest('[data-set-archived]');
  if(archived){ teacherSetStudentArchived(archived.dataset.uid, archived.dataset.state); return; }
  // Manage's More… : Start over · Delete this student's data (teacher-remove.js)
  const removeOne=e.target.closest('[data-remove-one]');
  if(removeOne){ teacherRemoveOpen(removeOne.dataset.uid); return; }
  const stuFilter=e.target.closest('[data-stu-filter]');
  if(stuFilter){ teacherSetStudentFilter(stuFilter.dataset.stuFilter); return; }
  const periodFilter=e.target.closest('[data-set-period-filter]');
  if(periodFilter){ teacherSetPeriodFilter(periodFilter.dataset.period); return; }
  const period=e.target.closest('[data-set-period]');
  if(period){ teacherSetStudentPeriod(period.dataset.uid, period.dataset.value); return; }
  // The Songs view's Songs open on switch and its sort buttons (teacher-songs.js).
  const chordDefault=e.target.closest('[data-set-chord-default]');
  if(chordDefault){ teacherSetChordDefault(chordDefault.dataset.state); return; }
  const songsSort=e.target.closest('[data-tsongs-sort]');
  if(songsSort){ teacherSongsSetSort(songsSort.dataset.tsongsSort); return; }
  // Its "Video-only songs (hidden from students)" button and that page's way back (teacher-songs.js).
  const songsVo=e.target.closest('[data-tsongs-videoonly]');
  if(songsVo){ teacherSongsShowVideoOnly(songsVo.dataset.tsongsVideoonly==='open'); return; }
  const actHidden=e.target.closest('[data-set-activity-hidden]');
  if(actHidden){ teacherSetActivityHidden(actHidden.dataset.id, actHidden.dataset.state); return; }
  // Sits inside the section heading, which is the fold toggle — matched
  // here, ahead of data-board-fold below, so it doesn't also fold.
  const modHidden=e.target.closest('[data-set-module-hidden]');
  if(modHidden){ teacherSetModuleHidden(modHidden.dataset.module, modHidden.dataset.state); return; }
  const tvsPick=e.target.closest('[data-tvs-pick]');
  if(tvsPick){ teacherViewSongPick(tvsPick.dataset.id); return; }
  const tvsShare=e.target.closest('[data-tvs-share]');
  if(tvsShare){ teacherSetClassSong(tvsShare.dataset.id, tvsShare.dataset.state==='class'); return; }
  const songPlace=e.target.closest('[data-set-song-place]');
  if(songPlace){ teacherSetSongPlace(songPlace.dataset.id, songPlace.dataset.state); return; }
  const actOpt=e.target.closest('[data-set-activity-optional]');
  if(actOpt){ teacherSetActivityOptional(actOpt.dataset.id, actOpt.dataset.state); return; }
  const actPlay=e.target.closest('[data-set-activity-playalong]');
  if(actPlay){ teacherSetActivityPlayAlong(actPlay.dataset.id, actPlay.dataset.state); return; }
  const actWhole=e.target.closest('[data-activity-whole-class]');
  if(actWhole){ teacherSetActivityWholeClass(actWhole.dataset.id); return; }
  const whoPeriod=e.target.closest('[data-who-period]');
  if(whoPeriod){ teacherWhoTickPeriod(whoPeriod); return; }
  const actPin=e.target.closest('[data-set-activity-pin]');
  if(actPin){ teacherSetActivityPin(actPin.dataset.id, actPin.dataset.state); return; }
  const actArch=e.target.closest('[data-set-activity-archived]');
  if(actArch){ teacherSetActivityArchived(actArch.dataset.id, actArch.dataset.state); return; }
  const actDel=e.target.closest('[data-delete-activity]');
  if(actDel){ teacherDeleteActivity(actDel.dataset.id); return; }
  const actClear=e.target.closest('[data-set-activity-clear]');
  if(actClear){ Promise.resolve(teacherSetActivityClear(actClear.dataset.uid, actClear.dataset.id, actClear.dataset.state)).then(teacherPanelRepaint); return; }
  const focusToggle=e.target.closest('[data-ta-focus-toggle]');
  if(focusToggle){ taFocusPreviewOn[focusToggle.dataset.id]=!taFocusPreviewOn[focusToggle.dataset.id]; renderTeacherActivityDetail(focusToggle.dataset.id); return; }
  const focusGo=e.target.closest('[data-ta-focus-go]');
  if(focusGo){ taFocusPreviewIdx[focusGo.dataset.id]=Number(focusGo.dataset.idx); renderTeacherActivityDetail(focusGo.dataset.id); return; }
  const focusPath=e.target.closest('[data-ta-focus-path]');
  if(focusPath){ taFocusPreviewPath[focusPath.dataset.id]=focusPath.dataset.key; taFocusPreviewIdx[focusPath.dataset.id]=0; renderTeacherActivityDetail(focusPath.dataset.id); return; }
  const clearAll=e.target.closest('[data-clear-all-blockers]');
  if(clearAll){ Promise.resolve(teacherClearAllBlockers(clearAll.dataset.uid)).then(teacherPanelRepaint); return; }   // the page behind repaints in the writer (teacherRepaintBehindClear)
  // ── The activity board (renderTeacherActivities) ──
  const pub=e.target.closest('[data-publish-activity]');
  // Publish now / Unpublish both go through the ordinary date writer —
  // the date IS the publish switch, these are just its two shortcuts.
  if(pub){ teacherSetActivityDate(pub.dataset.id, pub.dataset.state==='now' ? dayStr(new Date()) : ''); return; }
  // "Assign all N to Unit U" on the Built column's "Built for Unit U" group (teacherAssignAllForUnit).
  const assignAll=e.target.closest('[data-board-assign-unit]');
  if(assignAll){ if(!assignAll.disabled) teacherAssignAllForUnit(assignAll.dataset.module); return; }
  const unassign=e.target.closest('[data-unassign-activity]');
  if(unassign){ teacherUnassignActivity(unassign.dataset.id); return; }
  const boardEdit=e.target.closest('[data-board-edit]');
  if(boardEdit){ teacherBoardEditToggle(boardEdit.dataset.foldKey, boardEdit); return; }
  const bump=e.target.closest('[data-board-bump]');
  if(bump){ teacherBoardBump(bump.dataset.id, bump.dataset.dir); return; }
  const fold=e.target.closest('[data-board-fold]');
  if(fold){ teacherBoardFold(fold.dataset.module); return; }
  if(e.target.closest('[data-board-flip]')){ teacherBoardFlipDir(); return; }
  // The sort select is a live input on the board's own chrome — swallow
  // the click so it can't fall through to anything behind it.
  if(e.target.closest('[data-board-sort]')) return;
  // The rename editor sits INSIDE the board's title line, which is itself the
  // data-open-activity link — so its buttons have to be matched before that
  // link below, or Save would navigate away instead of saving.
  const actLink=e.target.closest('[data-copy-activity-link]');
  if(actLink){ teacherCopyActivityLink(actLink.dataset.id, actLink); return; }
  const actRename=e.target.closest('[data-rename-activity]');
  if(actRename){ activityEditId=actRename.dataset.id; teacherRenderRenameView(); return; }
  if(e.target.closest('[data-rename-cancel]')){ activityEditId=null; teacherRenderRenameView(); return; }
  const actSave=e.target.closest('[data-rename-save]');
  if(actSave){ teacherSaveActivityTitle(actSave.dataset.id); return; }
  const actReset=e.target.closest('[data-rename-reset]');
  if(actReset){ teacherSetActivityTitle(actReset.dataset.id, ''); return; }
  // The # box and the Move-to select are live inputs sitting on the same
  // card as the open-detail title — swallow the click so aiming at one
  // doesn't navigate to the detail page out from under the cursor. Their
  // writes happen on 'change', below.
  if(e.target.closest('[data-board-number]') || e.target.closest('[data-move-activity]')) return;
  const openAct=e.target.closest('[data-open-activity]');
  if(openAct){ openActivityDetail(openAct.dataset.id, openAct.dataset.openTab); return; }
  if(e.target.closest('[data-back-to-activities]')){ backToActivitiesList(); return; }
  if(e.target.closest('[data-stupanel-close]')){ teacherPanelClose(); return; }
  if(e.target.closest('[data-stupanel-full]')){ teacherPanelFull(); return; }
  const open=e.target.closest('[data-open-student]');
  if(open){
    // A name anywhere but the Students roster slides the student's page in as a side panel (teacher-find.js).
    if(teacherStudentPanelWanted()) teacherOpenStudentPanel(open.dataset.uid, open); else openStudentDetail(open.dataset.uid);
    return;
  }
}

/* A change on the console shell (selects, date and number boxes, checkboxes). */
function teacherShellChange(e){
  // A release date typed from the keyboard waits for blur or Enter (see
  // teacherCommitActivityDate); a pick from the calendar has no keystroke
  // behind it and saves at once, as it always did.
  const actDate=e.target.closest('[data-set-activity-date]');
  if(actDate){ if(!actDate.dataset.typing) teacherCommitActivityDate(actDate); return; }
  const actNum=e.target.closest('[data-board-number]');
  if(actNum){ teacherMoveActivityToNumber(actNum.dataset.id, actNum.value); return; }
  // The Songs view's Genre drop-down (teacher-songs.js).
  const songsGenre=e.target.closest('[data-tsongs-genre]');
  if(songsGenre){ teacherSongsSetGenre(songsGenre.value); return; }
  // "Assign to…" / "Move to…" — both append at the end of the section
  // they name, same as dropping a card on a section's empty space.
  const moveSel=e.target.closest('[data-move-activity]');
  if(moveSel && moveSel.value!==''){ teacherMoveActivity(moveSel.dataset.id, Number(moveSel.value), null); return; }
  const sortSel=e.target.closest('[data-board-sort]');
  if(sortSel){ teacherBoardSetSort(sortSel.value); return; }
  const openSel=e.target.closest('[data-set-open-through]');
  if(openSel){ teacherSetStudentOpenThrough(openSel.dataset.uid, openSel.value); return; }
  // Practice minutes: "This week's goal (minutes)" saves when Enter blurs the box or it is left.
  const pmGoal=e.target.closest('[data-pm-goal]');
  if(pmGoal){ if(pmGoal.isConnected) teacherSetPmWeekGoal(pmGoal.dataset.week, pmGoal.value); return; }   // a box a repaint removed saves nothing, like the release-date box
  const whoBox=e.target.closest('[data-set-activity-student]');
  if(whoBox){ teacherSetActivityStudent(whoBox.dataset.id, whoBox.dataset.uid, whoBox.checked); return; }
  // "Keep in Today's activities", beside the release date (teacherActivityCtlKit's publishBlock).
  const keepBox=e.target.closest('[data-set-activity-keep-today]');
  if(keepBox){ teacherSetActivityKeepToday(keepBox.dataset.id, keepBox.checked); return; }
  // "Pinned to Keep practicing", the same write as the header's Pin button (teacherActivityCtlKit's pinBtn).
  const pinBox=e.target.closest('[data-set-activity-pin-box]');
  if(pinBox){ teacherSetActivityPin(pinBox.dataset.id, pinBox.checked?'on':'off'); return; }
}

function teacherShellInput(e){
  const q=e.target && typeof e.target.closest==='function' && e.target.closest('[data-ta-search]');
  if(q){ activityListQuery=q.value; teacherPaintActivityList(true); return; }
  // The Songs view's "Find a song" box (teacher-songs.js).
  const f=e.target && typeof e.target.closest==='function' && e.target.closest('[data-tsongs-find]');
  if(f) teacherSongsFindInput(f);
}

function teacherShellToggle(e){
  if(!e.target || typeof e.target.closest!=='function') return;
  // Matched on the target itself, before the Archived check: a done list
  // inside an archived card sits INSIDE a [data-board-arch] details, so
  // closest() from it would find the archive fold instead.
  if(e.target.matches('[data-board-done]')){ boardDoneOpen[e.target.dataset.key]=!!e.target.open; return; }
  if(e.target.matches('[data-board-who]')){
    const id=e.target.dataset.id;
    boardWhoOpen[id]=!!e.target.open;
    // A closed picker is drawn without its student list — fill it now.
    const slot=e.target.open && e.target.querySelector('[data-who-boxes]');
    const a=slot && !slot.childElementCount && (window.CLASS_ACTIVITIES||[]).find(x=>x.id===id);
    if(a) slot.innerHTML=teacherWhoListHtml(a, teacherClassConfig);
    return;
  }
  if(e.target.matches('[data-board-help]')){ boardHelpOpen=!!e.target.open; return; }
  if(e.target.matches('[data-ta-set-help]')){ activitySetHelpOpen=!!e.target.open; return; }
  const arch=e.target.closest('[data-board-arch]');
  if(arch) teacherBoardArchToggle(arch.dataset.module, arch.open);
}

function teacherShellFocusOut(e){
  const dateBox=e.target && typeof e.target.closest==='function' && e.target.closest('[data-set-activity-date]');
  if(dateBox && dateBox.isConnected) teacherCommitActivityDate(dateBox);
}

function teacherOnVisibilityChange(){
  teacherSyncAutoRefresh();
  if(document.hidden) return;
  if(Date.now()-teacherStudentsAt > 15000) teacherRefreshStudents();
  teacherRefreshReportsBadge();
  // Practice minutes left on screen overnight: repainting runs its day check (a read from an earlier day reads again).
  if(teacherView==='minutes') renderTeacherMinutes();
}

function teacherShellKeydown(e){
  // The detail's tab strip: Left / Right / Home / End move between tabs.
  const tabKey=e.target.closest && e.target.closest('[data-ta-tab]');
  if(tabKey && ['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
    e.preventDefault();
    const i=TA_TABS.indexOf(tabKey.dataset.taTab), n=TA_TABS.length;
    const j=e.key==='Home'?0:e.key==='End'?n-1:(i+(e.key==='ArrowRight'?1:n-1))%n;
    teacherSetDetailTab(TA_TABS[j], true);
    return;
  }
  // Release date: Enter saves, Escape puts the saved date back, and any
  // key that edits the value marks the box as being typed in, so the
  // per-keystroke 'change' events above don't save half a date.
  const dateBox=e.target.closest('[data-set-activity-date]');
  if(dateBox){
    if(e.key==='Enter'){ e.preventDefault(); teacherCommitActivityDate(dateBox); }
    else if(e.key==='Escape'){ dateBox.value=teacherSavedActivityDate(dateBox.dataset.id); delete dateBox.dataset.typing; }
    else if(/^\d$/.test(e.key) || ['Backspace','Delete','ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.key)) dateBox.dataset.typing='1';
    return;
  }
  // The Practice minutes goal box: Enter blurs it (which fires the 'change' above), Escape puts the saved value back.
  const pmGoalBox=e.target.closest('[data-pm-goal]');
  if(pmGoalBox){
    if(e.key==='Enter'){ e.preventDefault(); pmGoalBox.blur(); }
    else if(e.key==='Escape'){ e.preventDefault(); pmGoalBox.value=pmGoalBox.defaultValue; pmGoalBox.blur(); }
    return;
  }
  // A number box isn't in a form either, so Enter has nothing to submit —
  // blur it, which fires the 'change' the writer above listens for.
  const numBox=e.target.closest('.t-board-num');
  if(numBox){ if(e.key==='Enter'){ e.preventDefault(); numBox.blur(); } return; }
  const box=e.target.closest('.t-act-title-edit');
  if(!box) return;
  if(e.key==='Enter'){ e.preventDefault(); teacherSaveActivityTitle(box.dataset.id); }
  else if(e.key==='Escape'){ e.preventDefault(); activityEditId=null; teacherRenderRenameView(); }
}
/* ── Back where you were after an update ──────────────────────────────────
   app.js writes a note just before the site reloads itself for a new version
   and hands it back on the next load (swResumeSave / swResumeTake). These two
   are the console's half: which view, which student or activity, which of
   the three Class activities screens, the detail tab, the list filter, the
   skills grid's set, the Teacher view song, and the scroll position (set
   after the first paint, once the page is tall enough again, for up to 8
   seconds, and dropped the moment the teacher clicks or scrolls:
   swResumeScroll in app.js).
   Everything read back is checked against what exists now; anything that
   does not fit is dropped and that part opens as it normally would. It
   restores what is on screen only: nothing here writes to Firestore.
   teacherResumeApply returns the note it used (or null) so showTeacherApp
   can set the skills grid's set once the module data has loaded, and start
   the scroll after the first paint (note.watch: the "did they touch the
   page" watcher, started here so it covers the whole load). */
function teacherResumeSnapshot(){
  return {
    view: teacherView, uid: studentDetailUid,
    act: activityDetailId, pick: activityListPickId, from: activityDetailFrom, fromUid: activityDetailFromUid,
    board: activityBoardMode, tab: activityDetailTab, filter: activityListFilter,
    song: teacherViewSongId, set: teacherSetId, y: Math.round(window.scrollY) || 0
  };
}
function teacherResumeApply(t){
  if(!t || typeof t!=='object') return null;
  const views=TEACHER_NAV.flatMap(g=>g.items.map(i=>i[0])).concat(TEACHER_STUDENT_TABS.map(i=>i[0]));   // Practice minutes, Spot checks and Problem reports are tabs now but still resume
  if(!views.includes(t.view)) return null;
  const acts=window.CLASS_ACTIVITIES||[];
  const actId=id=>(typeof id==='string' && acts.some(a=>a.id===id)) ? id : null;
  const str=v=>(typeof v==='string' && v) ? v : null;
  teacherView=t.view;
  // A student's page. An unknown uid is safe: renderTeacherStudentDetail says so and offers the roster.
  studentDetailUid = t.view==='students' ? str(t.uid) : null;
  if(TA_TABS.includes(t.tab)) activityDetailTab=t.tab;
  if(TA_FILTERS.some(([k])=>k===t.filter)) activityListFilter=t.filter;
  if(t.view==='activities'){
    activityListPickId=actId(t.pick);
    activityDetailId=actId(t.act);
    activityBoardMode=t.board===true;
    /* An activity opened from Songs or from a student's page shows alone with
       a Back button (teacherActivityScreen 'detail'); Back needs to know
       where it came from. Anything that does not add up is the plain list. */
    const from=(t.from==='songs' || (t.from==='student' && str(t.fromUid))) && activityDetailId ? t.from : 'activities';
    activityDetailFrom=from;
    activityDetailFromUid = from==='student' ? str(t.fromUid) : null;
    if(from==='activities' && !activityBoardMode) activityDetailId=activityListPickId || activityDetailId;
  }
  if(str(t.song)) teacherViewSongId=t.song;   // renderTeacherViewSongs falls back to the first song if it is gone
  if(typeof swResumeWatch==='function' && typeof swResumeScroll==='function') t.watch=swResumeWatch();
  return t;
}

// A prior version stacked all 13 modules as one row each — always tall,
// however few sets a module had. This renders a single "Module: [dropdown]"
// row plus a pill row for ONLY the currently-selected module's sets, so the
// student table below starts right after two short rows instead of 13.
function renderTeacherSetTabs(){
  const c=document.getElementById('t-week-tabs'); c.innerHTML='';
  const modsWithSets=MODULE_MANIFEST.filter(m=>SETS.some(w=>w.moduleNum===m.num&&w.skills&&w.skills.length>0));
  if(modsWithSets.length===0) return;
  const curSet=SETS.find(w=>w.id===teacherSetId);
  const curModNum=curSet?curSet.moduleNum:modsWithSets[0].num;

  const selectWrap=document.createElement('div');
  selectWrap.className='module-select-wrap';
  const label=document.createElement('label');
  label.className='module-select-label';
  label.htmlFor='t-module-select';
  label.textContent='Module';
  const select=document.createElement('select');
  select.className='module-select';
  select.id='t-module-select';
  modsWithSets.forEach(m=>{
    const opt=document.createElement('option');
    opt.value=m.num;
    opt.textContent=`M${m.num} · ${m.name}`;
    if(m.num===curModNum) opt.selected=true;
    select.appendChild(opt);
  });
  select.onchange=()=>{
    const modNum=Number(select.value);
    const modSets=SETS.filter(w=>w.moduleNum===modNum&&w.skills&&w.skills.length>0);
    const target=modSets.find(w=>!w.locked)||modSets[0];
    if(target) teacherSetId=target.id;
    renderTeacherSetTabs();
    renderTeacherBody();
  };
  selectWrap.appendChild(label); selectWrap.appendChild(select);
  c.appendChild(selectWrap);

  const group=document.createElement('div');
  group.className='t-week-group';
  const modSets=SETS.filter(w=>w.moduleNum===curModNum&&w.skills&&w.skills.length>0);
  modSets.forEach(w=>{
    const btn=document.createElement('button');
    btn.className='t-wtab'+(w.locked?' locked':'')+(w.id===teacherSetId?' on':'');
    btn.textContent=w.label; btn.dataset.id=w.id;
    if(!w.locked) btn.onclick=()=>{ teacherSetId=w.id; activateTeacherSetTab(w.id); renderTeacherBody(); };
    group.appendChild(btn);
  });
  c.appendChild(group);
}
function activateTeacherSetTab(id){ document.querySelectorAll('.t-wtab').forEach(b=>b.classList.toggle('on',b.dataset.id===id)); }

// Shown above the summary cards when one or more modules failed to load in
// showTeacherApp — a plain sibling node (not inside #t-summary, which
// renderTeacherSummary overwrites wholesale) so it survives every re-render.
function showTeacherLoadWarning(moduleNums){
  const existing=document.getElementById('t-load-warning');
  if(existing) existing.remove();
  if(!moduleNums||!moduleNums.length) return;
  const summaryEl=document.getElementById('t-summary');
  if(!summaryEl) return;
  const label=moduleNums.length===1?`Module ${moduleNums[0]}`:`Modules ${moduleNums.join(', ')}`;
  summaryEl.insertAdjacentHTML('beforebegin', `<div id="t-load-warning" class="t-loading"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="width:1em;height:1em;vertical-align:-0.15em"><path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4"/><circle cx="12" cy="17" r="0.6" fill="currentColor" stroke="none"/></svg> ${escHtml(label)} skill data failed to load — counts and percentages below may be incomplete. Check the browser console for details, or reload.</div>`);
}

/* Every student's progress doc, read once and mapped to the shape every view
   reads. Shared by the first load and by teacherRefreshStudents. Throws on
   a failed read — the callers decide what that means for the screen. */
/* A student-written record (their own progress doc, a mic take) without the two keys that make it unprintable: String(),
   Number() and a template string all THROW on a map that holds its own `toString` or `valueOf`, wherever it sits, and one
   such answer stopped Today, Written answers, the Skills grid and Recordings for the whole class (Friday check,
   2026-12-25). A copy, in memory only. Firestore's own values (a Timestamp, Bytes, a reference) pass through as they are. */
function teacherTame(v){
  if(Array.isArray(v)) return v.map(teacherTame);
  if(!v||typeof v!=='object') return v;
  const proto=Object.getPrototypeOf(v);
  if(proto&&Object.getPrototypeOf(proto)) return v;   // not a plain map
  return Object.fromEntries(Object.keys(v).filter(k=>k!=='toString'&&k!=='valueOf').map(k=>[k,teacherTame(v[k])]));
}
async function teacherFetchStudents(){
  await ensureDb();
  /* Asked of the server, never the tab's cache: with no network a plain get()
     RESOLVES with an empty list (measured, practice-minutes.js), which the
     console took for a class of no students and showed real students as
     "not in the roster". A failed read throws,
     and both callers already handle that. */
  const snap=await db.collection('progress').get({source:'server'});
  const out=[];
  /* Hear It First saves the signed-in account's trainer profile into
     progress/{uid} with mergeFields, which creates the document when it is
     missing. On the teacher's own account that document holds nothing a student
     has, and the roster drew it as a nameless row under Unassigned.
     It is not just {trainer}: Hear It First runs in student
     mode, every student-mode page load runs swap45Commit, and that adds
     `migrations.swap45` to an unmarked document, so from the second visit it is
     {trainer, migrations}. So the test is what the roster would
     DRAW: the signed-in teacher's own document is skipped when it has no name,
     email or period and nothing in skills, responses, games, classActivities or
     exitChecks. A document that holds any of those (a test-student account) is
     still listed, and so is every other account. */
  const myUid=(typeof currentUser!=='undefined'&&currentUser&&currentUser.uid)||'';
  /* A student-written value as plain text: a string stays, a number becomes its digits, anything else (a map, a list)
     is ''. String() on a map that holds its own `toString` key THROWS, and one such record would stop the whole roster. */
  const plainText=v=>typeof v==='string'?v:(typeof v==='number'&&Number.isFinite(v))?String(v):'';
  const rowIsEmpty=d=>!plainText(d.name)&&!plainText(d.email)&&!d.period
    &&['skills','responses','games','classActivities','exitChecks'].every(k=>!Object.keys(d[k]||{}).length);
  snap.forEach(doc=>{ try{
      /* Module 4/5 swap (2026-10-12): a doc whose student has not opened the
         site since the swap is still in the OLD numbering (its Module 4 work
         sits under the ids Module 5 uses now). Read it in the new numbering —
         IN MEMORY ONLY: the console never writes progress/{uid}; the
         student's own browser moves the stored doc (swap45Remap /
         swap45Commit in app.js, which always loads before this file). Remove
         with them. */
      const rawDoc=teacherTame(doc.data());
      const data=swap45Marked(rawDoc)?rawDoc:swap45Remap(rawDoc);
      if(myUid&&doc.id===myUid&&rowIsEmpty(data)) return;
      const raw=data.skills||{};
      const skills={};
      Object.keys(raw).forEach(k=>{
        if(raw[k]===true) skills[k]='gotit';
        else if(raw[k]==='working'||raw[k]==='gotit') skills[k]=raw[k];
        else if(raw[k]==='1'||raw[k]==='2'||raw[k]==='3') skills[k]=raw[k];
        else if((k.endsWith('-reflection')||k.endsWith('-performance')) && raw[k] && typeof raw[k]==='object') skills[k]=raw[k];
        else skills[k]='none';
      });
      const gamesData=data.games||{};
      // name/email are coerced to strings: firestore.rules doesn't type-check
      // progress/{uid}, and the roster sorts call .localeCompare() on them —
      // one student writing a number there would blank every view.
      // songOpens (app.js songsLibraryOpen): student-written, and the rules
      // don't type-check progress/{uid} — keep only whole counts 1..1000 per
      // song, so a doctored doc adds at most 1000 to a song's opens (and 1 to
      // its students).
      const opensRaw=(data.songOpens&&typeof data.songOpens==='object')?data.songOpens:{};
      const songOpens={};
      Object.keys(opensRaw).forEach(k=>{ const n=Math.floor(Number(opensRaw[k])); if(Number.isFinite(n)&&n>0) songOpens[k]=Math.min(n,1000); });
      // toolOpens (the usage counts, written by the student's own page, app/save.js; the Usage view, teacher-usage.js): the same rule, per tool.
      const toolRaw=(data.toolOpens&&typeof data.toolOpens==='object')?data.toolOpens:{};
      const toolOpens={};
      Object.keys(toolRaw).forEach(k=>{ const n=Math.floor(Number(toolRaw[k])); if(Number.isFinite(n)&&n>0) toolOpens[k]=Math.min(n,1000); });
      // songFavs (the Songs page's stars, written by the student's own page, app/save.js songFavSet; the Songs view's
      // Favorites count, teacher-songs.js): the same care as the page's own songFavsClean: only keys of the song-key
      // shape (songsSongKey: a-z 0-9 words, one space between, at most 80 characters) with the value true, at most 200.
      const favRaw=(data.songFavs&&typeof data.songFavs==='object'&&!Array.isArray(data.songFavs))?data.songFavs:{};
      const songFavs={};
      let favN=0;
      Object.keys(favRaw).forEach(k=>{ if(favN<200&&favRaw[k]===true&&k.length<=80&&/^[a-z0-9]+(?: [a-z0-9]+)*$/.test(k)){ songFavs[k]=true; favN++; } });
      // Module steps marked done (completed, `${setId}-…` → true), counted only: the Usage view's "steps done".
      const doneRaw=(data.completed&&typeof data.completed==='object')?data.completed:{};
      const stepsDone=Object.keys(doneRaw).filter(k=>doneRaw[k]===true).length;
      // The last day the student marked ANY skill "I've got it" (streak.lastDay, bumpPracticeStreak in app/save.js), a YYYY-MM-DD string or '': what the Week-later checks view measures a week from (teacher-spotcheck.js).
      const gotItDayRaw=data.streak&&typeof data.streak==='object'?data.streak.lastDay:null;
      const lastGotItDay=(typeof gotItDayRaw==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(gotItDayRaw))?gotItDayRaw:'';
      out.push({uid:doc.id,skills,name:plainText(data.name),email:plainText(data.email),responses:data.responses||{},coachSkill:gamesData.coachSkill||{},drillSkill:gamesData.drillSkill||{},classActivities:data.classActivities||{},exitChecks:data.exitChecks||{},period:(typeof data.period==='string'||typeof data.period==='number')?data.period:'',songOpens,toolOpens,songFavs,stepsDone,lastGotItDay,
        // Step ticks (caSteps, `<id>:<n>`), only to tell "started" from "not started" on an
        // activity's Students tab — keys are tested with startsWith, never shown.
        caSteps:(data.caSteps&&typeof data.caSteps==='object')?data.caSteps:{},
        // When the student's own page applied a Start over (app/save.js progressStartOverAtSignIn): Manage's status (teacher-remove.js).
        startOverApplied:(typeof data.startOverApplied==='number'&&Number.isFinite(data.startOverApplied))?data.startOverApplied:0});
    }catch(e){
      /* One record the console cannot read (a student can write any shape into their own) must not stop the others. */
      console.warn('[guitar-class] roster: skipped one progress record the console could not read', e);
    }
  });
  return out;
}
async function loadAllStudents(opts){
  // auto: the minute timer or a tab return running a failed first load again (teacherRefreshStudents).
  const auto=!!(opts&&opts.auto);
  teacherRefreshing=true; teacherRosterTriedAt=Date.now(); teacherPaintRefreshBar();
  /* Pause/archive flags live in config/class, so it has to be in hand before the roster is filtered — otherwise the
     first paint shows archived students and then blinks them away. It is read here only when the copy in hand is not
     a good read (the first load, or the newest read failed): a retry that read it again replaced the copy the views on
     screen were drawn from without drawing them again, so a click on the older screen passed the version check and
     overwrote another console's change. The same one read is all a retry costs while the settings fail. */
  let readCfg=!teacherClassConfigReadOk;
  try{
    if(readCfg){
      await loadTeacherClassConfig();
      /* A failed read is {} (no archived list): filtering by it would bring archived students back into every view.
         Refuse to draw, as Games and the board do; teacherStudentsAt stays 0, so Refresh runs this whole load again. */
      if(!teacherClassConfigReadOk){
        teacherRefreshing=false; teacherRefreshFailed=true; teacherRosterDenied=false; teacherPaintRefreshBar();
        teacherPaintRosterMissing();
        return;
      }
      /* The read moved the copy while a view, or a failure line, is on screen (a retry, or a view opened while the first
         load was out or the modules loaded): draw it from the new copy now, before the roster read, so nothing drawn
         from an older or failed copy, and no "Could not read the class settings", is left on screen meanwhile. At
         boot with nothing on screen yet, the load draws below. */
      if(teacherBodyDrawn || teacherRosterBoxFailed){ readCfg=false; renderTeacherBody(); }
    }
    /* Kept now, from the good copy in hand: a view's own settings read can fail while the progress read below is out,
       and the roster filter would then have only that failed {} to go by. */
    if(teacherClassConfigReadOk) teacherArchivedKept=(teacherClassConfig&&teacherClassConfig.archived)||{};
    const fresh=await teacherFetchStudents();
    /* An automatic retry that lands while the teacher is mid-drag or typing on a view drawn without the roster is
       thrown away, as a refresh's is; the next tick tries again. Not when this load read the settings and has not
       drawn them yet (the first load): the views must be drawn from the copy now in hand. */
    if(auto && !readCfg && teacherRefreshBlocker()){ teacherRefreshing=false; teacherPaintRefreshBar(); return; }
    allStudentsRaw=fresh;
    teacherApplyRosterFilter();
  } catch(e){
    teacherRefreshing=false; teacherRefreshFailed=true; teacherRosterDenied=!!(e && e.code==='permission-denied'); teacherPaintRefreshBar();
    teacherPaintRosterMissing();
    return;
  }
  teacherRefreshing=false; teacherRefreshFailed=false; teacherRosterDenied=false;
  teacherStudentsAt=Date.now();
  /* A load the teacher does not wait on (Refresh while the roster is down, a blocked view's own read) can land while a
     box is being typed in or a card dragged: the roster is kept, and the view is drawn once that is over (review M5). */
  if(teacherRefreshBlocker()){ teacherPaintRosterNote(); teacherPaintRefreshBar(); teacherRedrawWhenFree(teacherDrawLanded); teacherRefreshReportsBadge(); return; }
  teacherDrawLanded();
  teacherRefreshReportsBadge();
}
/* What a roster that has just landed draws: the view, the summary strip and the refresh bar. */
function teacherDrawLanded(){
  // Rendering is deliberately OUTSIDE the fetch try/catch above — a bug in
  // renderTeacherBody/renderTeacherSummary shouldn't be reported to the
  // teacher as a Firestore permissions problem, which sends debugging in
  // the wrong direction entirely.
  try{
    renderTeacherBody(); renderTeacherSummary();
    /* Class activities draws after its own settings read, which waits for any of this tab's writes still open: what the
       roster fills (the Students tab, an open Who picker) is painted now from the copy in hand, so no "did not load"
       line outlives the roster that just landed; the read then paints the rest as usual. */
    if(teacherView==='activities' && teacherClassConfigReadOk) renderTeacherActivities({cached:true});
  } catch(e){
    console.error('Teacher dashboard render failed:', e);
    document.getElementById('t-grid-container').innerHTML='<div class="t-loading">Something went wrong displaying this data. Check the browser console for details.</div>';
  }
  teacherPaintRefreshBar();
}
/* A draw that would wipe what the teacher is in the middle of (teacherRefreshBlocker: a drag, the rename box, a box
   being typed in, a selection) waits until that is over, looked at every second (review M5). One waits at a time, the
   newest; any draw of the view first (renderTeacherBody) drops it. */
let teacherRedrawWait=null;
function teacherRedrawWhenFree(draw){
  if(teacherRedrawWait) clearTimeout(teacherRedrawWait);
  const tick=()=>{
    if(teacherRefreshBlocker()){ teacherRedrawWait=setTimeout(tick, 1000); return; }
    teacherRedrawWait=null;
    draw();
  };
  teacherRedrawWait=setTimeout(tick, 1000);
}

/* The roster before its first load lands: still out (loading) or failed. Nothing
   worked out from the roster is shown as fact or offered as a write in either state: every such spot says "Loading
   student progress…" or "did not load" instead (teacherRosterMissingLine). A view drawn from the roster alone (the
   Refresh bar's views, Practice minutes with its own lines) says the same in place of the view. While the newest
   class-settings read is good, the views drawn from the class settings (TEACHER_SETTINGS_VIEWS) are still drawn, with
   one line above them once the progress read has failed (teacherPaintRosterNote), so the day's activities can be
   released and games switched on or off; while it failed none is (a failed config read is never drawn as real state).
   What is on screen follows the reads as they are NOW: the box says which one failed or that they
   are still out; a line painted here is drawn over once the state it was painted for is gone; a view the settings draw
   that was drawn while the roster was still loading (its roster spots said "Loading…") is drawn again when the load
   fails. Live In-Class Games and the other tools are drawn as usual: left alone when already on screen (the line used
   to replace #lq-stage), drawn when the box still holds index.html's "Loading student data…" (the console booted on
   one, e.g. the update reload's resume). After a failure the minute timer (teacherSyncAutoRefresh) reads again while
   a roster view is open and the tab is visible, as does a tab return, at most once every 15 s (TEACHER_RETRY_GAP_MS);
   renderTeacherBody reads again when a blocked view is opened. None of these after a read the
   rules refused (teacherRosterDenied): only Refresh. A read that lands draws the view. */
let teacherBodyDrawn=false;       // renderTeacherBody has run: the box no longer holds index.html's loading line
let teacherBodyDrawnDown=false;   // ...and the view on screen was drawn while the roster was already down (not loading)
let teacherRosterBoxFailed=false; // the box holds a line painted by teacherPaintRosterMissing, not a view
let teacherRosterTriedAt=0;       // when the last first load (or retry of it) started
/* The last first load's progress read was REFUSED (permission-denied): the security rules, not the network, so reading
   again changes nothing. No automatic retry (timer, tab return, a blocked view opened) until the Refresh button runs the
   load again; the lines say to check the rules and press Refresh (review M4). */
let teacherRosterDenied=false;
const TEACHER_RETRY_GAP_MS=15000;
const TEACHER_SETTINGS_VIEWS=['activities','games','manage','songs'];
function teacherViewUsesRoster(v){ return !TEACHER_NO_REFRESH_BAR_VIEWS.includes(v) || v==='minutes'; }
function teacherRosterMissing(){ return !teacherStudentsAt; }
function teacherRosterDown(){ return !teacherStudentsAt && teacherRefreshFailed; }
/* What a roster spot shows while the roster is missing: an empty roster read as "No students yet",
   "0 of 0 done" and lists with buttons computed from nobody. */
const TEACHER_ROSTER_DOWN_LINE='Student progress did not load, so no students are shown here. It is read again every minute.';
const TEACHER_ROSTER_DENIED_LINE='Student progress was refused by the database, so no students are shown here. Check your Firebase security rules, then press Refresh.';
const TEACHER_ROSTER_LOADING_LINE='Loading student progress…';
function teacherRosterMissingLine(){ return teacherRosterDown() ? (teacherRosterDenied ? TEACHER_ROSTER_DENIED_LINE : TEACHER_ROSTER_DOWN_LINE) : TEACHER_ROSTER_LOADING_LINE; }
// The Who picker's student list (the board's picker and its open toggle above): nobody to tick while the roster is missing.
function teacherWhoListHtml(a, cfg){
  return teacherRosterMissing() ? `<div class="t-who-note">${teacherRosterMissingLine()}</div>` : teacherWhoBoxesHtml(a, cfg);
}
function teacherRosterBlocks(v){ return teacherRosterMissing() && teacherViewUsesRoster(v) && !(teacherClassConfigReadOk && TEACHER_SETTINGS_VIEWS.includes(v)); }
function teacherPaintRosterMissing(){
  teacherSyncAutoRefresh();
  // Not over a box being typed in or a card dragged: the note now, the box once that is over (review M5).
  if(teacherBodyDrawn && teacherRefreshBlocker()){ teacherPaintRosterNote(); teacherRedrawWhenFree(teacherPaintRosterMissing); return; }
  if(!teacherRosterBlocks(teacherView)){
    // A view the settings draw, drawn while the roster was still loading, is stale once the load has failed: emptied and drawn again.
    const stale=teacherBodyDrawn && !teacherBodyDrawnDown && teacherRosterDown() && TEACHER_SETTINGS_VIEWS.includes(teacherView);
    if(teacherBodyDrawn && !teacherRosterBoxFailed && !stale){ teacherPaintRosterNote(); return; }
    const bx=stale && document.getElementById('t-grid-container');
    if(bx) bx.innerHTML='';
    renderTeacherBody();
    return;
  }
  teacherPaintRosterNote();
  if(teacherView==='minutes'){ renderTeacherMinutes(); return; }
  const box=document.getElementById('t-grid-container');
  if(box){
    /* Which read failed, or that a read is out: no settings read yet, or a retry's progress read after its settings read
       came back (the failure before it may have been the settings', so no progress read has failed yet). */
    box.innerHTML = !teacherClassConfigReadOk && teacherClassConfigLoaded
      ? '<div class="t-loading">Could not read the class settings — check your connection and reload. Nothing would be accurate, so nothing is shown.</div>'
      : teacherRosterDown() && teacherClassConfigReadOk && !teacherRefreshing
        ? `<div class="t-loading">Could not load student data${teacherRosterDenied ? ': the database refused it. Check your Firebase security rules, then press Refresh.' : '. Check your Firebase security rules.'}</div>`
        : '<div class="t-loading">Loading student data…</div>';
    teacherRosterBoxFailed=true;
  }
}
/* The line above a view drawn from the class settings while the progress read is failing. A sibling of
   #t-grid-container, so the view's own repaints keep it; gone once a read lands or another view is opened. It says
   nothing about the class settings: the view's own read can fail after it is painted, and says so itself. */
function teacherPaintRosterNote(){
  const show=teacherRosterDown() && !teacherRosterBlocks(teacherView) && TEACHER_SETTINGS_VIEWS.includes(teacherView);
  const old=document.getElementById('t-roster-note');
  if(!show){ if(old) old.remove(); return; }
  // Refused by the rules (review M4): nothing reads it again by itself, so the note does not say it does.
  const say=teacherRosterDenied
    ? 'Student progress was refused by the database, so this page shows no students and no counts. Check your Firebase security rules, then press Refresh.'
    : 'Student progress did not load, so this page shows no students and no counts. It is read again every minute; Refresh tries now.';
  if(old){ if(old.textContent!==say) old.textContent=say; return; }
  const box=document.getElementById('t-grid-container');
  if(box) box.insertAdjacentHTML('beforebegin', `<div id="t-roster-note" class="t-loading" role="status" style="padding:var(--sp-10) var(--sp-20)">${say}</div>`);
}

/* ── Keeping student progress current ───────────────────────────────────
   loadAllStudents ran once, at page load, so every Done count, "who hasn't
   finished" list and Pending badge was as old as the tab — a console opened
   before the bell said nobody had finished anything all period. Now the
   roster is read again:
     - by the Refresh button beside the period filter, on any view that
       shows student progress;
     - when this tab comes back to the front (visibilitychange), on the
       views that redraw cheaply (TEACHER_AUTO_REFRESH_VIEWS);
     - about once a minute while Class activities (the board or an
       activity's page) is open and the tab is visible — the screen that is
       up during class — and every 5 minutes on Today
       (TEACHER_TODAY_REFRESH_MS). The timer stops on every other view and
       while the tab is hidden;
     - and, while the FIRST load has failed, about once a minute on any view
       drawn from the roster: each tick runs that load again;
       not when the rules refused the read (teacherRosterDenied).
       It reads config/class only while the newest read of it failed, and
       the progress docs only once that one is good, so a failure that lasts
       costs one read a tick, and tab returns add at most one every 15 s.
   One read at a time. A read that lands while the teacher is mid-drag,
   typing in a box, has the rename box open or is selecting text is thrown
   away rather than painted over that work; the next tick tries again. The
   activity board repaints from the config already in hand (no extra
   config read, nothing written), and an activity's page repaints only its
   Students block, so a song or drill playing in its Preview keeps going.

   Cost: each refresh reads every progress doc once (one read per student),
   so the timer is about 60 reads a minute per 60 students, only while the
   board is on screen. */
const TEACHER_REFRESH_MS=60000;
/* The Today page is the one left in front all day: every 5 minutes there (about 12 reads a minute per 60 students), since
   the free plan's 50,000 reads a day are the students' too. */
const TEACHER_TODAY_REFRESH_MS=5*60000;
const TEACHER_AUTO_REFRESH_VIEWS=['today','activities','students','skills','responses','trouble'];
// Views where student progress isn't on screen at all — no Refresh bar.
const TEACHER_NO_PERIOD_VIEWS=['songbuilder','manage','mic','errors','reports','songs','songrequests','tsongs'];   // pages that never read the period filter (songs, songrequests: count every period, allStudentsRaw): applyTeacherViewChrome hides it there
const TEACHER_NO_REFRESH_BAR_VIEWS=['livequiz','mic','reports','tsongs','minutes','errors','songrequests','songbuilder'];   // minutes, errors, songrequests: their own Refresh (renderTeacherMinutes, renderTeacherErrors, renderTeacherSongRequests); songbuilder reads its drafts itself
let teacherStudentsAt=0;          // when the roster on screen was read (ms); 0 = not yet
let teacherRefreshing=false;      // a read is out — no overlapping fetches
let teacherRefreshFailed=false;   // the last read failed; the screen shows the older roster
let teacherAutoRefreshTimer=null;
/* Would repainting now throw away something the teacher is in the middle
   of? A drag, the rename box, focus in any input/select (a release date
   half typed, a # box, a Move-to list), or a text selection in the body
   (copying names out of a "who hasn't finished" list). Returns what is in
   the way, '' for nothing, so the Refresh button can say why it did nothing. */
function teacherRefreshBlocker(){
  if(boardDragId) return 'a card is being dragged';
  // The rename box only while it is on screen: a box left open on a tab that
  // is hidden would block every refresh, the button's too, unseen.
  const edit=activityEditId ? document.querySelector('#t-grid-container .t-act-title-edit') : null;
  if(edit && edit.getClientRects().length) return 'a rename is open (Save or Cancel it)';
  const ae=document.activeElement;
  // The list's search box is the exception: a refresh repaints the rows
  // under it, never the box itself.
  if(ae && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName) && ae.closest('#teacher-app') && !ae.matches('[data-ta-search]')) return 'a box is being typed in (click outside it)';
  const sel=window.getSelection ? window.getSelection() : null;
  const grid=document.getElementById('t-grid-container');
  if(sel && !sel.isCollapsed && grid && sel.anchorNode && grid.contains(sel.anchorNode)) return 'text is selected';
  return '';
}
/* A Refresh click that was held back says why, in the bar, for a few
   seconds. The minute timer is held back silently, as before. */
let teacherRefreshHeld='', teacherRefreshHeldTimer=null;
function teacherNoteRefreshHeld(why){
  teacherRefreshHeld=why;
  clearTimeout(teacherRefreshHeldTimer);
  teacherRefreshHeldTimer=setTimeout(()=>{ teacherRefreshHeld=''; teacherPaintRefreshBar(); }, 8000);
  teacherPaintRefreshBar();
}
async function teacherRefreshStudents(opts){
  const manual=!!(opts&&opts.manual);
  if(teacherRefreshing) return;
  // A roster view whose first load failed refreshes on its own too, not only the views listed.
  if(!manual && (document.hidden || !(TEACHER_AUTO_REFRESH_VIEWS.includes(teacherView) || (teacherRosterDown() && teacherViewUsesRoster(teacherView))))) return;
  /* The first load never landed (it painted an error) — run it again, whole: the button, and the timer or a tab return
     after a failed one, so a read that lands later draws the view by itself. Not while the teacher
     is mid-drag or typing: a view drawn from the class settings may be on screen; the next tick tries.
     The timer and tab returns start one at most every 15 s: a tab switched to and fro read on every return (24 reads a
     minute). */
  if(!teacherStudentsAt){
    if(manual) loadAllStudents();
    else if(teacherRefreshFailed && !teacherRosterDenied && !teacherRefreshBlocker() && Date.now()-teacherRosterTriedAt>=TEACHER_RETRY_GAP_MS) loadAllStudents({auto:true});
    return;
  }
  const why=teacherRefreshBlocker();
  if(why){ if(manual) teacherNoteRefreshHeld(why); return; }
  teacherRefreshing=true; teacherPaintRefreshBar();
  let fresh=null;
  try{ fresh=await teacherFetchStudents(); }
  catch(e){ console.warn('[guitar-class] student progress refresh failed', e); }
  teacherRefreshing=false;
  teacherRefreshFailed=!fresh;
  // Failed, or something started while the read was out: keep the screen
  // (and its "as of" time) exactly as it is.
  const whyAfter = fresh ? teacherRefreshBlocker() : '';
  if(!fresh || whyAfter){ if(manual && whyAfter) teacherNoteRefreshHeld(whyAfter); else teacherPaintRefreshBar(); return; }
  allStudentsRaw=fresh;
  teacherApplyRosterFilter();
  teacherStudentsAt=Date.now();
  // A refresh that landed (the button's or the timer's) ends any "Not refreshed" note.
  teacherRefreshHeld=''; clearTimeout(teacherRefreshHeldTimer);
  try{
    renderTeacherSummary();
    if(teacherView==='activities'){
      // The board repaints whole. The list and an activity repaint the
      // list's rows and the Students boxes only — never the Preview, where a
      // song or drill may be playing. The button re-reads the class
      // settings too, like any write's repaint; the timer and tab-return
      // paint over the config already in hand.
      if(activityBoardMode) renderTeacherActivities(manual ? undefined : {cached:true});
      else if(manual) renderTeacherActivities();
      else { teacherPaintActivityList(false); if(activityDetailId) teacherRepaintActivityStudents(activityDetailId); }
    } else if(!TEACHER_NO_REFRESH_BAR_VIEWS.includes(teacherView)){
      // A student's page scrolls to the top when it's drawn (it's built for
      // opening one); a refresh keeps the teacher's place.
      const y=window.scrollY;
      renderTeacherBody();
      window.scrollTo({top:y});
    }
  }catch(e){ console.error('Teacher dashboard refresh render failed:', e); }
  if(typeof teacherPaintRailCounts==='function') teacherPaintRailCounts();   // Class activities repaints in pieces, not through renderTeacherBody, so its rail counts need this
  teacherPanelRepaint();
  teacherPaintRefreshBar();
}
/* An activity's page: repaint the [data-ta-live] boxes only — the Students
   tab's counts, its block (teacherActivityGridHtml) and its
   Optional banner, and for an exit check its turned-in line too
   (teacherCheckLiveParts) — plus the count on
   the Students tab itself. The Preview is left alone. */
function teacherRepaintActivityStudents(id){
  const box=document.getElementById('t-grid-container');
  const a=(window.CLASS_ACTIVITIES||[]).find(x=>x.id===id);
  if(!box || !a) return;
  /* Drawn while the roster was missing, the tab holds one line (teacherDetailFrameHtml): once a roster is
     in hand its boxes go back, in renderTeacherActivityDetail's order, and are filled below. Not from a failed settings
     read (its Clear buttons would be worked out from nothing): what is on screen stays. */
  if(!teacherClassConfigReadOk) return;
  const downLine=box.querySelector('[data-ta-roster-down]');
  if(downLine && !teacherRosterMissing()){
    downLine.insertAdjacentHTML('beforebegin', `${a.kind==='check'?'<div class="tg-note" data-ta-live="note"></div>':''}<div data-ta-live="counts"></div><div data-ta-live="optional"></div><div data-ta-live="grid"></div>`);
    downLine.remove();
  }
  const parts = a.kind==='check' ? teacherCheckLiveParts(a) : {grid: teacherActivityGridHtml(a)};
  parts.counts=teacherActivityCountsHtml(a);
  parts.optional=teacherOptionalBanner(a.id);
  Object.keys(parts).forEach(k=>{
    const el=box.querySelector(`[data-ta-live="${k}"]`);
    if(el) el.innerHTML=parts[k];
  });
  const lab=box.querySelector('[data-ta-students-label]');
  if(lab) lab.innerHTML=teacherStudentsTabLabelHtml(a);
}
/* The page a Clear was made on, repainted: an activity's Students part, the Students page or a student's page, or Today's
   "Students falling behind". Also the page UNDER the student side panel (its Clear buttons), which the panel's own repaint
   does not reach. */
function teacherRepaintBehindClear(){
  if(teacherView==='activities' && activityDetailId) teacherRepaintActivityStudents(activityDetailId);
  else if(teacherView==='students') studentDetailUid ? renderTeacherStudentDetail(studentDetailUid) : renderTeacherStudents();
  else if(teacherView==='today') renderTeacherToday();
}
/* Start or stop the once-a-minute timer to match the view and the tab's
   visibility, and repaint the bar. Called from renderTeacherBody (every view
   change goes through it), from the visibilitychange listener and from a
   failed first load (teacherPaintRosterMissing). */
function teacherSyncAutoRefresh(){
  // Also any roster view while the first load has failed: its tick runs that load again.
  const want = (teacherView==='activities' || teacherView==='today' || (teacherRosterDown() && !teacherRosterDenied && teacherViewUsesRoster(teacherView))) && !document.hidden;
  if(want && !teacherAutoRefreshTimer){
    teacherAutoRefreshTimer=setInterval(()=>{
      // A Refresh click or a tab return a moment ago already did this tick's work.
      if(Date.now()-teacherStudentsAt < (teacherView==='today' ? TEACHER_TODAY_REFRESH_MS : TEACHER_REFRESH_MS)-5000) return;
      teacherRefreshStudents();
      teacherRefreshReportsBadge();
    }, TEACHER_REFRESH_MS);
  } else if(!want && teacherAutoRefreshTimer){
    clearInterval(teacherAutoRefreshTimer);
    teacherAutoRefreshTimer=null;
  }
  teacherPaintRefreshBar();
}
// The bar beside the period filter: Refresh, and how old the progress on screen is.
function teacherPaintRefreshBar(){
  const bar=document.getElementById('t-refresh-bar');
  if(!bar) return;
  bar.style.display = TEACHER_NO_REFRESH_BAR_VIEWS.includes(teacherView) ? 'none' : 'inline-flex';
  const btn=bar.querySelector('[data-refresh-students]');
  if(btn) btn.disabled=teacherRefreshing;
  const when=bar.querySelector('[data-refresh-when]');
  if(!when) return;
  const at=teacherStudentsAt ? new Date(teacherStudentsAt).toLocaleTimeString([], {hour:'numeric', minute:'2-digit', second:'2-digit'}) : '';
  when.textContent = !teacherStudentsAt
    ? (teacherRefreshing ? 'Loading student progress…' : teacherRefreshFailed ? (teacherRosterDenied ? 'Student progress was refused: check the security rules, then press Refresh.' : 'Could not load student progress.') : '')
    : teacherRefreshing ? `Student progress as of ${at} · refreshing…`
    : teacherRefreshHeld ? `Not refreshed: ${teacherRefreshHeld} · showing progress as of ${at}`
    : teacherRefreshFailed ? `Could not refresh — showing progress as of ${at}`
    : `Student progress as of ${at}` + (teacherView==='activities' ? ' · refreshes every minute' : teacherView==='today' ? ' · refreshes every 5 minutes' : '');
}

/* ── Reports: how many are new ──────────────────────────────────────────
   A badge on the Reports button counting reports filed since the newest one
   this console has shown. "Seen" is that report's createdAt, kept in
   localStorage as exact {seconds, nanoseconds} — milliseconds would round
   the newest report down and count it as new forever. Storage can throw
   (blocked site data, some private windows), so every touch is wrapped and
   an in-memory copy stands in for the rest of the session. Never stored
   ⇒ every report counts as new, until Reports is opened once.

   The count is a query for createdAt > seen, so it costs one read per NEW
   report (a minimum of one), not one per report. */
const TEACHER_REPORTS_SEEN_KEY='gc-teacher-reports-seen';
const TEACHER_REPORTS_BADGE_MAX=100;   // shown as "99+" at this many
let teacherReportsSeenMem=null;
let teacherReportsBadgeReq=0;          // a newer count (or opening Reports) drops an older one in flight
function teacherReportsSeen(){
  let v=null;
  try{ v=JSON.parse(localStorage.getItem(TEACHER_REPORTS_SEEN_KEY)||'null'); }catch(e){ v=null; }
  v=v||teacherReportsSeenMem;
  return (v && Number.isInteger(v.s) && Number.isInteger(v.n)) ? v : null;
}
function teacherMarkReportsSeen(ts){
  if(!ts || typeof ts.seconds!=='number' || typeof ts.nanoseconds!=='number') return;
  /* A report dated in the future (createdAt is student-written) must not become the seen mark, or every later report would count as already seen. */
  if(ts.seconds>Date.now()/1000+86400) return;
  const cur=teacherReportsSeen();
  if(cur && (cur.s>ts.seconds || (cur.s===ts.seconds && cur.n>=ts.nanoseconds))) return;   // never moves backwards
  const v={s:ts.seconds, n:ts.nanoseconds};
  teacherReportsSeenMem=v;
  try{ localStorage.setItem(TEACHER_REPORTS_SEEN_KEY, JSON.stringify(v)); }catch(e){}
}
async function teacherRefreshReportsBadge(){
  // The "asking to join" count (teacher-accounts.js) refreshes at the same moments.
  if(typeof teacherRefreshAccessBadge==='function') teacherRefreshAccessBadge();
  // The Song requests badge refreshes at the same moments (teacher-songrequests.js).
  if(typeof teacherRefreshSongRequestsBadge==='function') teacherRefreshSongRequestsBadge();
  const req=++teacherReportsBadgeReq;
  let n;
  try{
    await ensureDb();
    const seen=teacherReportsSeen();
    let q=db.collection('issueReports');
    if(seen) q=q.where('createdAt','>',new firebase.firestore.Timestamp(seen.s, seen.n));
    const snap=await q.orderBy('createdAt','desc').limit(TEACHER_REPORTS_BADGE_MAX).get({source:'server'});
    /* A report dated in the future (createdAt is student-written) can never be marked seen, so it is not counted as new either. */
    n=snap.docs.filter(x=>{ const c=x.data().createdAt; return !(c&&c.seconds>Date.now()/1000+86400); }).length;
  }catch(e){
    console.warn('[guitar-class] could not count new reports', e);
    return;   // leave whatever badge is up
  }
  if(req!==teacherReportsBadgeReq) return;
  teacherPaintReportsBadge(n);
}
function teacherPaintReportsBadge(n){
  // The "Needs you" line (teacher-accounts.js) first: the rail no longer has a Problem reports row, the Students page's tab carries the count.
  if(typeof teacherSetNeedsYou==='function') teacherSetNeedsYou('reports', !n ? '' : n>=TEACHER_REPORTS_BADGE_MAX ? `${TEACHER_REPORTS_BADGE_MAX-1}+` : String(n));
  teacherReportsNew=n||0;
  if(typeof teacherPaintStuTabs==='function') teacherPaintStuTabs();
}

function renderTeacherSummary(){
  // No roster yet: "Students 0 · All done 0 …" would be counts of nobody.
  if(teacherRosterMissing()){ const el=document.getElementById('t-summary'); if(el) el.innerHTML=''; return; }
  const w=SETS.find(x=>x.id===teacherSetId); if(!w||!w.skills||!w.skills.length) return;
  const total=allStudents.length;
  const complete=allStudents.filter(s=>w.skills.every(sk=>s.skills[sk.id]==='gotit')).length;
  const none=allStudents.filter(s=>w.skills.every(sk=>!s.skills[sk.id]||s.skills[sk.id]==='none')).length;
  const inprog=total-complete-none;
  document.getElementById('t-summary').innerHTML=`
    <div class="t-scard"><div class="t-scard-lbl">Students</div><div class="t-scard-val">${total}</div></div>
    <div class="t-scard"><div class="t-scard-lbl">All done</div><div class="t-scard-val">${complete}</div></div>
    <div class="t-scard"><div class="t-scard-lbl">In progress</div><div class="t-scard-val">${inprog}</div></div>
    <div class="t-scard"><div class="t-scard-lbl">Not started</div><div class="t-scard-val">${none}</div></div>`;
}

/* Shared tck icon markup (✓ / ○ / –) for a skill status — used by the skills
   grid below and by the Students detail page's skill list, so both render
   identical DOM instead of two copies of the same three SVGs drifting apart. */
const TCK_CHECK_SVG=`<svg width="11" height="11" viewBox="0 0 12 12" fill="none"><path d="M2 6l3 3 5-5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const TCK_WORK_SVG=`<svg width="9" height="9" viewBox="0 0 12 12" fill="none"><circle cx="6" cy="6" r="4" stroke="currentColor" stroke-width="1.8"/></svg>`;
const TCK_MINUS_SVG=`<svg width="11" height="11" viewBox="0 0 12 12" fill="none"><path d="M3 6h6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`;
// games.coachSkill[id].level / .last are 1/2/3 — same three tiers coach.js
// shows the student (coach.level.needsWork/gettingIt/great in i18n.js; level
// 1 reads "Not yet" there, and here too).
// Mirrored here in plain English rather than through t(): the teacher
// dashboard has no i18n wiring anywhere else in this file (it's gated to a
// single TEACHER_EMAIL account), so adding it just for these two tooltips
// would be new, inconsistent scope rather than following existing pattern.
const COACH_LEVEL_LABEL={1:'Not yet',2:'You’re getting it',3:'Great'};
function coachLevelLabel(n){ return COACH_LEVEL_LABEL[n]||null; }
/* A "gotit" cell can mean three different things underneath — plain
   self-declared (no Coach data), a Listening Coach pass, or a checklist-gate
   override (student clicked "Mark it anyway" because the mic/room wasn't
   cooperating). All three still read as a normal green checkmark — the
   distinction is a border treatment plus a tooltip, not a different color,
   so an override never LOOKS like a failure or a lesser checkmark; it's
   informational for the teacher, not a mark against the student (see
   coachGateMarkAnyway in app.js). coachRec is the student's
   games.coachSkill[skillId] record, or undefined/null for a plain self-check.

   `level` is best-ever, never downgraded (coach.js: Math.max(prev.level||0,
   overallLevel)) — but `override` IS a one-way flag that coachGateMarkAnyway
   sets and nothing ever clears, even once a later real Coach pass updates
   level/last/at on the same record (Object.assign keeps the old override
   key). So a stale override must never outrank a qualifying level: check
   level against the same COACH_GATE_MIN_LEVEL (2 = "Good") app.js uses to
   let a skill past the gate FIRST, and only fall back to the override
   marker when the record hasn't reached that bar. */
/* Same one-way-override caveat applies to games.drillSkill records (app.js
   drillGateMarkAnyway / sdRecordSkillBest): `best` only ever goes up, but
   `override` is never cleared even after a later qualifying run. So a
   qualifying best must outrank a stale override — check best FIRST.

   Both thresholds are READ FROM app.js (loaded first) rather than copied
   here. app.js scales DRILL_GATE_PCT (0.9) by each drill's own `rounds`, so
   a copied constant of 9 would agree only while every shuffle drill uses
   rounds:10, and the first drill with a different count would verify for
   the student and still read as unverified on this dashboard. */
function teacherDrillGate(sid){
  const hit = skillDrillStep(sid);
  const rounds = (hit && hit.drill && hit.drill.rounds) || SD_ROUNDS;
  return { min: drillGateThreshold(sid), rounds };
}
function tckSpanHtml(status, coachRec, drillRec, sid){
  /* Lazy: skillDrillStep() walks every set, and this function runs once per
     student per skill (30 students x ~25 skills on the grid). Only a skill
     that actually HAS a drill record ever needs the numbers. */
  let _gate = null;
  const drillGate = () => (_gate || (_gate = teacherDrillGate(sid)));
  if(status==='gotit'){
    if(coachRec && coachRec.level>=COACH_GATE_MIN_LEVEL){
      const lvl=coachLevelLabel(coachRec.level)||'checked';
      const dateStr=coachRec.at||'';
      const title=`Listening Coach verified — ${lvl}${dateStr?(' · '+dateStr):''}`;
      return `<span class="tck yes" style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border:2px solid var(--blue-text)" title="${escAttr(title)}">${TCK_CHECK_SVG}</span>`;
    }
    if(drillRec && (drillRec.best||0)>=drillGate().min){
      const dateStr=drillRec.at||'';
      const title=`Shuffle-deck verified — ${drillRec.best} of ${drillGate().rounds} within the time limit${dateStr?(' · '+dateStr):''}`;
      return `<span class="tck yes" style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border:2px solid var(--green-text)" title="${escAttr(title)}">${TCK_CHECK_SVG}</span>`;
    }
    if(coachRec && coachRec.override){
      const dateStr=coachRec.overrideAt||coachRec.at||'';
      const priorLevel=coachLevelLabel(coachRec.level);
      const priorPart=priorLevel?` Last Listening Coach attempt: ${priorLevel}.`:'';
      const title=`Marked "I’ve got it!" without a passing Listening Coach check${dateStr?(' on '+dateStr):''}.${priorPart} This usually means the mic or the room wasn’t cooperating, not that the student can’t play it — worth a quick check-in if you’re not sure.`;
      return `<span class="tck yes" style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border:2px dashed var(--text3)" title="${escAttr(title)}">${TCK_CHECK_SVG}</span>`;
    }
    if(drillRec && drillRec.override){
      const dateStr=drillRec.overrideAt||drillRec.at||'';
      const priorPart=(drillRec.best||0)?` Best deck run so far: ${drillRec.best} of ${drillGate().rounds}.`:' No deck run recorded.';
      const title=`Marked "I’ve got it!" without a ${drillGate().min}-of-${drillGate().rounds} shuffle-deck run${dateStr?(' on '+dateStr):''}.${priorPart} The deck takes under a minute — worth a quick check-in if you’re not sure.`;
      return `<span class="tck yes" style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border:2px dashed var(--text3)" title="${escAttr(title)}">${TCK_CHECK_SVG}</span>`;
    }
    return `<span class="tck yes" style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px">${TCK_CHECK_SVG}</span>`;
  }
  if(status==='working') return `<span class="tck" style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;background:var(--amber-bg);color:var(--amber-text)">${TCK_WORK_SVG}</span>`;
  return `<span class="tck no" style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px">${TCK_MINUS_SVG}</span>`;
}

function renderTeacherGrid(){
  renderTeacherSummary();
  const w=SETS.find(x=>x.id===teacherSetId);
  if(!w||!w.skills||w.skills.length===0){ document.getElementById('t-grid-container').innerHTML='<div class="t-loading">No skills for this set yet.</div>'; return; }
  if(allStudents.length===0){ document.getElementById('t-grid-container').innerHTML='<div class="t-loading">No student data yet — students need to sign in and check off skills first.</div>'; return; }
  // Decorate-sort-undecorate: computing each student's "gotit" count inside
  // the comparison would cost O(n log n) skill-filters on a table redrawn on
  // essentially every teacher-console navigation. Compute it once per
  // student, reused for both the ordering and the Progress pill.
  const doneCounts=new Map(allStudents.map(stu=>[stu.uid, w.skills.filter(s=>stu.skills[s.id]==='gotit').length]));
  const sorted=[...allStudents].sort((a,b)=>doneCounts.get(b.uid)-doneCounts.get(a.uid));
  const headerCells=w.skills.map(s=>`<th title="${escAttr(s.text)}"><span class="t-skill-head">${escHtml(s.text)}</span></th>`).join('');
  const rows=sorted.map(stu=>{
    const done=doneCounts.get(stu.uid);
    const total=w.skills.length;
    const pct=Math.round(done/total*100);
    const pillClass=pct===100?'pp-hi':pct>=50?'pp-mid':'pp-lo';
    const displayName=stu.name||stu.email||stu.uid.slice(0,8)+'…';
    const cells=w.skills.map(s=>`<td>${tckSpanHtml(stu.skills[s.id]||'none', stu.coachSkill&&stu.coachSkill[s.id], stu.drillSkill&&stu.drillSkill[s.id], s.id)}</td>`).join('');
    // The name cell doubles as a link into the Students detail page — handled
    // by the delegated data-uid listener in showTeacherApp. cursor:pointer is
    // the only visual cue, by design: a restrained "clickable row", not a link.
    return `<tr><td class="nc" data-open-student data-uid="${escAttr(stu.uid)}" style="cursor:pointer" title="${escAttr(displayName)}">${teacherNameLinkHtml(stu, displayName)}</td>${cells}<td><span class="ppill ${pillClass}">${done} / ${total}</span></td></tr>`;
  }).join('');
  document.getElementById('t-grid-container').innerHTML=`<div class="t-grid-wrap"><table><thead><tr><th class="nc">Student</th>${headerCells}<th>Progress</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function abbreviate(text){ const words=text.split(' '); if(words.length<=4) return text; return words.slice(0,3).join(' ')+'…'; }

/* ── Teacher views: skill grid ⇄ responses ⇄ games ⇄ trouble ⇄ Students
   (Session 6.2, extended for the Students view; one sidebar since Layout A,
   2026-11-08) ── Read-only. Uses
   the same one-shot student fetch (no extra reads). Students has two
   screens (roster / one student's detail); studentDetailUid tracks which
   one renderTeacherBody shows, kept separate from teacherView so a name
   click in the skills grid can jump straight to a student's detail without
   a view flag of its own. */
/* The console opens on Today (teacher-today.js, 2026-12-20): what is current, who has not finished, what is new.
   Class activities — the list and an activity's preview — is one click away on the first rail row under it; the
   skills grid is a look-back. showTeacherApp marks it in the sidebar
   (applyTeacherViewChrome) once the sidebar is built. */
let teacherView='today';
let studentDetailUid=null;
// Which activity's detail is showing in the Class activities view — same
// "list vs. one detail page" split as studentDetailUid above, its own flag
// so a title click in the activities table can drill in without a view
// flag of its own either.
let activityDetailId=null;
// Which row (if any) currently has its rename box open. Purely local view
// state, cleared on every save/cancel and whenever the tab is re-entered. It
// stays open, typed text and all, while another detail tab is up.
let activityEditId=null;
/* Focus-view activities (view:'focus') default their preview to a full step
   list — a fast pre-class read of everything at once. "Preview as student"
   switches THIS SAME detail page to the real one-step-at-a-time shape
   instead: numbered step buttons, one step on screen, a Next button. Purely
   local view state (id -> on/off, id -> current step index), never
   persisted and never touching caStepDone/classActivities — a teacher
   stepping through a preview marks nothing done for real. */
let taFocusPreviewOn={};
let taFocusPreviewIdx={};
let taFocusPreviewPath={};   // id -> path key picked in the preview (paths activities); first path when unset
/* ── Archive / Delete (Class activities view) ──────────────────────────
   Two console-only ways to take an activity out of circulation, both stored
   on config/class like every other knob in this view:

     archivedActivities  id -> true   Tucked away. Students stop seeing it
                                      (In-Class Activities, both groups) and it stops
                                      gating the site, but its release date,
                                      rename, teaching-order number and
                                      per-student clears are all kept, so
                                      Restore puts it back exactly as it was,
                                      except a pin: Archive unpins.
     deletedActivities   id -> true   Gone. Same student-side effect, plus
                                      everything this console ever set for
                                      it is wiped on the way out. Restore
                                      brings back a BLANK activity: undated,
                                      un-renamed, at its shipped number —
                                      i.e. invisible until it's published
                                      again from scratch.

   What neither can touch, and the note in the table says so: the card
   itself ships in class-activities.js, so only a git push really removes
   it; and students' completion records live on their own progress docs,
   which the teacher cannot write (firestore.rules) and which are grade
   data worth keeping regardless — archive a semester's work and the Done
   counts are still there when you restore it.

   The two are mutually exclusive by construction — each writer clears the
   other flag — so a row is live, archived or deleted, never two at once.

   On the board, an ARCHIVED card stays inside its own module, folded into
   that section's "Archived (N)" disclosure — it still holds its place, so
   Restore puts it back where it was. A DELETED one is taken off the board
   as well, so it lands back in Built with everything else unplaced. */
/* ── The sidebar ─────────────────────────────────────────────────────────
   Four groups, in Jonathan's order. Every entry is a view renderTeacherBody
   already knows; nothing here decides what a view shows. There is no
   "Modules" item (his call). The icons are the ones the old top-bar buttons
   carried; Skills grid had none and got a small grid. Class activities
   alone has a tree of units under it (teacherSideTreeRows, 2026-11-09).
   The Manage group (2026-12-07, was "Set up" with one Manage item): one item
   per Manage section, each [view, label, section] with view 'manage', then
   Games; its heading folds it (teacherToggleSideGroup, open by default,
   remembered per browser). 2026-12-13 (the console review's new left panel): five groups, In class / Songs /
   Students / Manage / Behind the scenes; Behind the scenes is a second fold that starts folded and opens by itself
   when the page shown is in it (teacherRevealShownRow). The sections: teacher-manage-layout.js. */
const TEACHER_NAV_ICON={
  today:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  activities:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3h6v2a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1z"/><path d="m9 13 2 2 4-4"/>',
  songs:'<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  songbuilder:'<path d="M4 20 15 9"/><path d="m14 4 1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/><path d="m19 11 .7 1.3L21 13l-1.3.7L19 15l-.7-1.3L17 13l1.3-.7z"/>',
  tsongs:'<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/><path d="m10 8 5 2.5-5 2.5z"/>',
  livequiz:'<path d="M13 2 4 14h6l-1 8 9-12h-6z"/>',
  students:'<circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 4-6 8-6s8 2 8 6"/>',
  skills:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="m14.5 17.5 2 2 4-4"/>',
  trouble:'<path d="M5 3v18"/><path d="M5 4h11l-3 4 3 4H5"/>',
  minutes:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/><path d="M9 2h6"/>',
  usage:'<path d="M4 20h16"/><path d="M7 16v-5"/><path d="M12 16V6"/><path d="M17 16v-8"/>',
  spotcheck:'<circle cx="12" cy="12" r="9"/><path d="m8.5 12.2 2.4 2.4 4.6-4.8"/><path d="M12 3v2"/>',
  responses:'<path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/>',
  'manage-accounts':'<circle cx="10" cy="8" r="4"/><path d="M2 20c0-4 4-6 8-6s8 2 8 6"/><path d="M19 8v6M16 11h6"/>',
  'manage-songs':'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M14 10.5v5"/><circle cx="12.3" cy="15.5" r="1.7"/>',
  'manage-built':'<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 12.5 9 5 9-5"/>',
  'manage-sheets':'<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 12h7M9 16h7"/>',
  'manage-backup':'<path d="M12 3v11"/><path d="m7.5 9.5 4.5 4.5 4.5-4.5"/><path d="M4 20h16"/>',
  manage:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  games:'<rect x="2.5" y="6.5" width="19" height="11" rx="5.5"/><path d="M7 9.5v3M5.5 11h3"/><circle cx="15.7" cy="10.7" r="0.95" fill="currentColor" stroke="none"/><circle cx="17.6" cy="12.6" r="0.95" fill="currentColor" stroke="none"/>',
  mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  errors:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6"/><circle cx="12" cy="16.5" r="0.6" fill="currentColor" stroke="none"/>',
  songrequests:'<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><path d="M15 9h6"/><path d="M18 6v6"/>',
  reports:'<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4"/><circle cx="12" cy="17" r="0.6" fill="currentColor" stroke="none"/>',
};
const TEACHER_NAV=[
  {group:'In class', items:[['today','Today'],['activities','Class activities'],['livequiz','Live In-Class Games'],['tsongs','Teacher-only songs']]},
  {group:'Songs', items:[['songs','Songs'],['songrequests','Song requests'],['songbuilder','Song builder'],['manage','Lyric sheets','sheets']]},
  {group:'Students', fold:'students', items:[['students','Students'],['skills','Skills grid'],['trouble','Trouble spots'],['responses','Written answers']]},
  {group:'Manage', fold:'manage', items:[['manage','Roster','students'],['manage','Who gets in','accounts'],['games','Games on/off'],['manage','Backup','backup']]},
  {group:'Behind the scenes', fold:'backstage', items:[['manage','Song files','songs'],['manage','Import a song','built'],['usage','What students use'],['mic','Mic recordings'],['errors','Error log']]},
];
/* Practice minutes, Spot checks and Problem reports are TABS on the Students page now (2026-12-20, the rail was too
   tall for a Chromebook): each is still its own view (setTeacherView('minutes') and the old links keep working), and
   the Students rail row stays lit on all four. teacherRailView() maps a view to the rail row that shows it. */
const TEACHER_STUDENT_TABS=[['students','Students'],['minutes','Practice minutes'],['spotcheck','Spot checks'],['reports','Problem reports']];
function teacherRailView(v){ return (v==='minutes' || v==='spotcheck' || v==='reports') ? 'students' : v; }
/* The units tree under Class activities (2026-11-09). One row per group the
   Class activities list shows: "Built, not assigned" first, then the units
   newest first, then Unsorted. A click shows that unit in the list
   (teacherOpenUnitFromSide). It is the only item with a tree and it writes
   nothing. Open or folded is remembered per browser; it starts open. */
let teacherSideTreeOpen=true;
try{ teacherSideTreeOpen=localStorage.getItem('teacherSideTree')!=='0'; }catch(e){}
/* A group that folds (Manage; Behind the scenes, 2026-12-13): Manage is open unless this browser folded it. */
let teacherSideGroupOpen=true;
try{ teacherSideGroupOpen=localStorage.getItem('gc-teacher-side-manage')!=='0'; }catch(e){}
/* Behind the scenes starts FOLDED unless this browser opened it ('1' = open). */
let teacherSideBackstageOpen=false;
try{ teacherSideBackstageOpen=localStorage.getItem('gc-teacher-side-backstage')==='1'; }catch(e){}
/* Students folds like Manage (2026-12-20): open unless this browser folded it. */
let teacherSideStudentsOpen=true;
try{ teacherSideStudentsOpen=localStorage.getItem('gc-teacher-side-students')!=='0'; }catch(e){}
const TEACHER_SIDE_FOLD_KEYS={manage:'gc-teacher-side-manage', backstage:'gc-teacher-side-backstage', students:'gc-teacher-side-students'};
function teacherSideFoldOpen(fold){ return fold==='backstage' ? teacherSideBackstageOpen : fold==='students' ? teacherSideStudentsOpen : teacherSideGroupOpen; }
function teacherSideFoldSet(fold, open){ if(fold==='backstage') teacherSideBackstageOpen=open; else if(fold==='students') teacherSideStudentsOpen=open; else teacherSideGroupOpen=open; }
function teacherNavItemHtml(v, label, sec){
  const icon=TEACHER_NAV_ICON[sec && sec!=='students' ? v+'-'+sec : v]||'';
  const btn=`<button type="button" class="t-vt t-side-item" data-view="${v}"${sec?` data-manage-section="${sec}"`:''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg><span class="t-side-label">${escHtml(label)}</span></button>`;
  if(v!=='activities') return btn;
  // The fold arrow sits beside the item, never inside it (a button in a button is invalid).
  return `<div class="t-side-row">${btn}<button type="button" class="t-side-fold" data-side-fold aria-controls="t-side-tree" aria-expanded="${teacherSideTreeOpen}" aria-label="${teacherSideTreeOpen?'Hide units':'Show units'}" title="${teacherSideTreeOpen?'Hide units':'Show units'}"><span class="t-side-caret" aria-hidden="true"></span></button></div>`
    +`<div class="t-side-tree" id="t-side-tree" role="group" aria-label="Units"${teacherSideTreeOpen?'':' hidden'}></div>`;
}
function teacherNavHtml(){
  return TEACHER_NAV.map(g=>{
    const items=g.items.map(([v,label,sec])=>teacherNavItemHtml(v, label, sec)).join('');
    if(!g.fold) return `<div class="t-side-group" role="group" aria-label="${escAttr(g.group)}"><div class="t-side-head" aria-hidden="true">${escHtml(g.group)}</div>${items}</div>`;
    // The heading is the fold button; the items sit in one box under it.
    const o=teacherSideFoldOpen(g.fold);
    return `<div class="t-side-group" role="group" aria-label="${escAttr(g.group)}"><button type="button" class="t-side-head t-side-head-fold" data-side-group-fold="${g.fold}" aria-expanded="${o}" aria-controls="t-side-items-${g.fold}" title="${o?'Fold':'Show'} ${escAttr(g.group)}"><span class="t-side-head-name">${escHtml(g.group)}</span><span class="t-side-caret" aria-hidden="true"></span></button>`
      +`<div class="t-side-items" id="t-side-items-${g.fold}"${o?'':' hidden'}>${items}</div></div>`;
  }).join('');
}
/* Sets one folding group open or shut on screen (the rows, the heading's state). */
function teacherPaintSideGroup(fold, open){
  const box=document.getElementById('t-side-items-'+fold); if(box) box.hidden=!open;
  const f=document.querySelector('#t-side [data-side-group-fold="'+fold+'"]');
  const g=TEACHER_NAV.find(x=>x.fold===fold);
  if(f){ f.setAttribute('aria-expanded', String(open)); f.title=(open?'Fold':'Show')+' '+(g?g.group:''); }
  if(typeof teacherPaintRailCounts==='function') teacherPaintRailCounts();   // a folded group shows its rows' counts on its heading (teacher-nav.js)
}
/* A click on a group's heading: fold or show that group, remembered per browser. */
function teacherToggleSideGroup(fold){
  if(fold!=='backstage' && fold!=='students') fold='manage';
  const open=!teacherSideFoldOpen(fold);
  teacherSideFoldSet(fold, open);
  try{ localStorage.setItem(TEACHER_SIDE_FOLD_KEYS[fold], open?'1':'0'); }catch(e){}
  teacherPaintSideGroup(fold, open);
}
/* The page shown sits inside a folded group: open that group so the lit row is visible. Writes nothing to
   localStorage (the teacher's own fold choice stays as it was). Called from applyTeacherViewChrome and
   teacherManagePaintSide. */
let teacherRevealLast='';   // the page last revealed: a repaint of the same page never reopens a group the teacher folded (review R1-1)
function teacherRevealShownRow(){
  if(typeof document==='undefined' || !document.getElementById) return;
  const sec=(teacherView==='manage' && typeof teacherManageSection!=='undefined') ? teacherManageSection : null;
  const key=teacherView+'|'+(sec||'');
  if(key===teacherRevealLast) return;
  teacherRevealLast=key;
  for(const g of TEACHER_NAV){
    if(!g.fold || teacherSideFoldOpen(g.fold)) continue;
    const hit=g.items.some(([v,,s])=>v===teacherRailView(teacherView) && (v!=='manage' || s===sec));
    if(!hit) continue;
    teacherSideFoldSet(g.fold, true);
    teacherPaintSideGroup(g.fold, true);
  }
}
/* The tree's rows, from the list's own groups so the two cannot disagree:
   Built first, then every other group in the list's order, each with the
   count the list's heading shows. */
function teacherSideTreeRows(model){
  const groups=model.groups;
  return groups.filter(g=>g.key==='built').concat(groups.filter(g=>g.key!=='built')).map(g=>({
    key:g.key,
    label:g.key==='built' ? 'Built, not assigned' : String(g.label).replace(' — ', ' · '),
    title:g.label,
    n:g.ids.length,
  }));
}
let teacherSideTreeLast=null;
/* Repaints the rows. Cheap to call often: it writes only when the HTML
   changed. The highlighted row is the one group the list shows open on its
   Units screen with nothing typed in the search box. */
function teacherPaintSideTree(model){
  const host=document.getElementById('t-side-tree');
  if(!host || !teacherClassConfigLoaded || !teacherClassConfig) return;
  if(!model) model=teacherActivityListModel(teacherClassConfig);
  let on=null;
  if(teacherView==='activities' && teacherActivityScreen()==='split' && activityListFilter==='units' && !activityListQuery.trim()){
    const open=teacherUnitOpenMap(model, '');
    const shown=model.groups.filter(g=>open[g.key]);
    if(shown.length===1) on=shown[0].key;
    // Several open: the picked card's unit, if it is one of them.
    else { const pg=activityDetailId && shown.find(g=>g.ids.includes(activityDetailId)); if(pg) on=pg.key; }
  }
  const html=teacherSideTreeRows(model).map(r=>`<button type="button" class="t-side-sub${r.key===on?' on':''}" data-side-unit="${escAttr(r.key)}" title="${escAttr(r.title)}"${r.key===on?' aria-current="true"':''}><span class="t-side-sub-name">${escHtml(r.label)}</span><span class="t-side-sub-n">${r.n}</span></button>`).join('');
  if(html===teacherSideTreeLast && host.childNodes.length) return;
  teacherSideTreeLast=html;
  host.innerHTML=html;
}
function teacherPaintSideTreeShown(onActivities){
  const tree=document.getElementById('t-side-tree'); if(tree) tree.hidden=!(onActivities && teacherSideTreeOpen);
  const fb=document.querySelector('#t-side [data-side-fold]'); if(fb) fb.hidden=!onActivities;
}
function teacherToggleSideTree(){
  teacherSideTreeOpen=!teacherSideTreeOpen;
  try{ localStorage.setItem('teacherSideTree', teacherSideTreeOpen?'1':'0'); }catch(e){}
  const tree=document.getElementById('t-side-tree'); if(tree) tree.hidden=!(teacherSideTreeOpen && teacherView==='activities');
  const f=document.querySelector('#t-side [data-side-fold]');
  if(f){
    f.setAttribute('aria-expanded', String(teacherSideTreeOpen));
    f.setAttribute('aria-label', teacherSideTreeOpen?'Hide units':'Show units');
    f.title=teacherSideTreeOpen?'Hide units':'Show units';
  }
}
/* Marks the sidebar item for view v: .on for the look, aria-current="page"
   for screen readers (only the current item carries it). */
function applyTeacherViewChrome(v){
  document.querySelectorAll('.t-vt').forEach(b=>{
    if(b.dataset.manageSection) return;   // Manage's items: teacherManagePaintSide, below
    const on=b.dataset.view===teacherRailView(v);
    b.classList.toggle('on',on);
    if(on) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current');
  });
  const legend=document.getElementById('t-legend'); if(legend) legend.style.display = v==='skills' ? '' : 'none';
  // Only the skills grid and Responses are per-set: every other view hides the
  // set tabs (Responses got them 2026-12-13, the console review: it had no way
  // to pick a set), and only the skills grid shows the skill summary.
  const classWide = v!=='skills';
  const tabs=document.getElementById('t-week-tabs'); if(tabs) tabs.style.display = (classWide && v!=='responses') ? 'none' : '';
  const summ=document.getElementById('t-summary'); if(summ) summ.style.display = classWide ? 'none' : '';
  // The All / P4 / P7 / CAS filter only where it changes what is shown (2026-12-13, the console review). The
  // filter keeps its value on the pages that hide it.
  const pf=document.getElementById('t-period-filter'); if(pf) pf.style.display = TEACHER_NO_PERIOD_VIEWS.includes(v) ? 'none' : '';
  // The units tree and its fold arrow belong to Class activities alone (2026-12-20): on every other page they are
  // hidden, so the rail fits a Chromebook screen without scrolling. The teacher's open/shut choice is kept.
  teacherPaintSideTreeShown(v==='activities');
  // Which tree row is lit depends on the view.
  teacherPaintSideTree();
  teacherRevealShownRow();
  if(typeof teacherManagePaintSide==='function') teacherManagePaintSide();
  teacherPaintPageTitle();
}
/* The page title names the page that is open (2026-12-13, the console review: every page used to say "Class
   progress"). The label comes from the sidebar item, so the two always agree; on Manage, the section's tab label
   (teacherManagePaintSide calls this again when the section changes). */
function teacherPageTitle(v){
  if(v==='manage' && typeof TEACHER_MANAGE_SECTIONS!=='undefined' && typeof teacherManageSection!=='undefined'){
    const s=TEACHER_MANAGE_SECTIONS.find(x=>x[0]===teacherManageSection);
    if(s) return s[1];
  }
  const tab=TEACHER_STUDENT_TABS.find(x=>x[0]===v);
  if(tab) return tab[1];
  for(const g of TEACHER_NAV) for(const it of g.items) if(it[0]===v) return it[1];
  return 'Teacher console';
}
function teacherPaintPageTitle(){
  const t=document.querySelector('#teacher-app .t-title');
  if(!t) return;
  const label=teacherPageTitle(teacherView);
  if(t.textContent!==label) t.textContent=label;
}
function setTeacherView(v){
  teacherPanelClose(true);   // the student side panel (teacher-find.js) never outlives its page
  teacherNavNoteJump(v);     // a jump from another page leaves a "← Back to …" line (teacher-nav.js)
  // The New song page with changes not published (teacher-quicksong.js; only a practice card keeps a draft, written at Publish) asks before the Song builder is left.
  if(teacherView==='songbuilder' && v!=='songbuilder' && typeof tqsLeaveOk==='function' && !tqsLeaveOk()) return;
  // A jump to a unit that never got painted must not fire on a later visit.
  if(v!=='activities') activityListJump=null;
  // The Teacher view songs card plays the record — leaving the tab stops it.
  // So does an activity's Preview (a song, a snippet, a TAB sequence).
  // So does the detail screen (opened from Songs or a student's page) when
  // the sidebar or a tree row brings back the list.
  const leavingDetail = teacherView==='activities' && teacherActivityScreen()==='detail';
  if(((teacherView==='tsongs' && v!=='tsongs') || (teacherView==='activities' && v!=='activities') || leavingDetail) && typeof stopCardAudio==='function') stopCardAudio();
  // The Song builder's sounds, its encoder and any write in flight stop when its view is left (teacher-sb-core.js).
  if(teacherView==='songbuilder' && v!=='songbuilder' && typeof teacherSbLeave==='function') teacherSbLeave();
  // The Live In-Class Games play their songs, notes and strums from that view; leaving it stops every one (lqStopGameAudio, live-quiz-teacher.js).
  if(teacherView==='livequiz' && v!=='livequiz' && typeof lqStopGameAudio==='function') lqStopGameAudio();
  if(teacherView==='livequiz' && v!=='livequiz' && typeof lqMusicStop==='function') lqMusicStop();   // the games' music (teacher-livemusic.js)
  teacherView=v;
  if(v==='students') studentDetailUid=null; // clicking the tab always starts back at the roster
  // Songs always starts back at its list, nothing mid-rename. An activity
  // picked in the Class activities list stays picked for the way back.
  if(v==='songs'){ if(activityDetailFrom!=='activities') activityDetailId=null; activityEditId=null; if(typeof teacherSongsVideoOnly!=='undefined') teacherSongsVideoOnly=false; }
  /* Class activities opens on its list + detail split. The activity picked
     there stays picked when you come back to the tab; one opened from
     somewhere else (Songs, a student's page) does not — the list's own pick
     (activityListPickId) comes back instead. */
  if(v==='activities'){
    activityDetailId=activityListPickId;
    activityDetailFrom='activities'; activityBoardMode=false; activityEditId=null;
  }
  applyTeacherViewChrome(v);
  renderTeacherBody();
}
// Jumps straight to a student's detail page — from a roster row or a name
// cell in the skills grid — without going through the Students tab click.
function openStudentDetail(uid){
  teacherPanelClose(true);
  teacherNavNoteJump('students');
  // Back from an activity opened on this student's page: its Preview may be playing.
  if(teacherView==='activities' && typeof stopCardAudio==='function') stopCardAudio();
  teacherView='students'; studentDetailUid=uid;
  applyTeacherViewChrome('students');
  renderTeacherBody();
}
function backToStudentsRoster(){ studentDetailUid=null; renderTeacherBody(); }   // renderTeacherBody repaints the Students tabs
/* ── Class activities: which screen is up ────────────────────────────────
   Three screens share teacherView 'activities':
     'split'  the list (left) and the picked activity (right, in tabs) — the
              default, and what the tab always opens on;
     'board'  "Arrange board": the full drag-and-drop board, unchanged,
              with a Back to list button;
     'detail' the tabbed detail alone, with a Back button — an activity
              opened from somewhere else (a Songs row, a student's "Blocked
              by" row), so Back returns there.
   activityDetailId is the picked activity in 'split' and the one shown in
   'detail'. It survives a trip to the board, so Back to list lands on it.
   activityListPickId is the split's pick alone: opening a card from Songs
   or a student's page overwrites activityDetailId, not this, so the list
   still has its pick when the teacher comes back to it. */
let activityBoardMode=false;
let activityListPickId=null;
let activityDetailFromUid=null;    // the student page an activity was opened from
/* Which list the detail page was opened from: 'activities' (the list or the
   board), 'songs' (the Songs view) or 'student' (a "Blocked by" row on
   activityDetailFromUid's page). Back returns there and that tab stays lit. */
let activityDetailFrom='activities';
function teacherActivityScreen(){
  if(activityBoardMode) return 'board';
  return (activityDetailId && activityDetailFrom!=='activities') ? 'detail' : 'split';
}
/* Where the board was scrolled when a card on it was opened, so Arrange
   board lands back there. */
let activityListScrollY = 0;
let restoreActivityScroll = false;
/* Opens one activity — from a card on the board (its title or Preview), a
   Songs row, or a "Blocked by" row on a student's page. From the board it
   lands in the split view with that card picked; from anywhere else on the
   tabbed detail alone, with Back. Opening is the one moment the window
   scrolls to the top: the detail pages re-render in place (a tab, a
   Preview-as-student toggle, a Clear), and jumping mid-grid is its own bug.
   window, not a scroll pane: the dashboard is a plain long page. */
function openActivityDetail(id, tab){
  teacherPanelClose(true);
  // Opened from Songs or a student's page it has its own Back; from any other page it leaves the back link.
  if(!(teacherView==='songs' || (teacherView==='students' && studentDetailUid))) teacherNavNoteJump('activities');
  /* A newly opened activity starts on Students if it is current, else on Settings (teacherActivityOpenTab); a "Preview" button
     (data-open-tab="preview") opens the card as a student sees it. */
  if(tab && TA_TABS.includes(tab)) activityDetailTab=tab;
  else if(id!==activityDetailId) activityDetailTab=teacherActivityOpenTab(id);
  const from = teacherView==='songs' ? 'songs' : (teacherView==='students' && studentDetailUid) ? 'student' : 'activities';
  if(teacherView==='activities' && activityBoardMode) activityListScrollY=window.scrollY;
  activityDetailFrom=from;
  activityDetailFromUid = from==='student' ? studentDetailUid : null;
  activityBoardMode=false; activityEditId=null;
  teacherView='activities'; activityDetailId=id;
  if(from==='activities'){
    activityListPickId=id;
    /* From the board's Preview: the list shows the card's unit, the way a
       sidebar tree click shows one unit (every unit set, only this one open),
       so a fold the tree or the teacher set can't hide the card's row and the
       tree's lit row follows it. */
    if(teacherClassConfigLoaded && teacherClassConfig){
      const groups=teacherActivityListModel(teacherClassConfig).groups, g=groups.find(x=>x.ids.includes(id));
      if(g){ groups.forEach(x=>{ activityUnitOpen[x.key]=(x.key===g.key); }); }
    }
  }
  applyTeacherViewChrome(from==='songs' ? 'songs' : from==='student' ? 'students' : 'activities');
  renderTeacherBody();
  window.scrollTo({top:0});
}
function backToActivitiesList(){
  const from=activityDetailFrom, uid=activityDetailFromUid;
  activityDetailFrom='activities'; activityDetailFromUid=null;
  // The activity's own Back is not a jump: no "Back to Class activities" line on the page it returns to (teacher-nav.js).
  if(from==='songs'){ activityDetailId=null; teacherNavQuiet(()=>setTeacherView('songs')); window.scrollTo({top:0}); return; }
  if(from==='student' && uid){ activityDetailId=null; teacherNavQuiet(()=>openStudentDetail(uid)); return; }
  activityBoardMode=false;
  renderTeacherBody();
}
/* Arrange board / Back to list. The board is today's full board, drawn by
   renderTeacherActivities exactly as before; the list's picked activity is
   kept for the way back. */
function teacherOpenArrangeBoard(){
  // The board has no Preview: whatever the picked card was playing stops.
  if(typeof stopCardAudio==='function') stopCardAudio();
  // From an activity opened elsewhere (Songs, a student): the board belongs to Class activities.
  if(activityDetailFrom!=='activities'){ activityDetailFrom='activities'; activityDetailFromUid=null; activityDetailId=activityListPickId; applyTeacherViewChrome('activities'); }
  activityBoardMode=true; activityEditId=null;
  if(activityListScrollY) restoreActivityScroll=true;
  renderTeacherActivities();
}
function teacherCloseArrangeBoard(){
  activityBoardMode=false; activityEditId=null;
  activityListScrollY=window.scrollY;
  renderTeacherActivities({cached:true});
  window.scrollTo({top:0});
}
function renderTeacherBody(){
  /* The console stays at its normal size on a big screen; only Live In-Class Games, the projector's
     view, fills it like the student site (site-fill.js). Before the view paints. */
  if(typeof siteFillStage==='function') siteFillStage(teacherView==='livequiz');
  teacherSyncAutoRefresh();   // the progress timer runs on Class activities, and on a roster view after a failed first load
  // This draw is the one a waiting draw was for (review M5).
  if(teacherRedrawWait){ clearTimeout(teacherRedrawWait); teacherRedrawWait=null; }
  teacherBodyDrawn=true; teacherRosterBoxFailed=false; teacherBodyDrawnDown=teacherRosterDown();
  /* No roster yet (still loading, or the first read failed): a view drawn from it would say "No student data yet".
     Say what is going on instead; after a failure read again, and one that lands draws this view.
     While loading the first load is already on its way (or starts once the modules are in). The views drawn from the
     class settings are drawn while those are good, with the line above them once the roster failed. */
  if(teacherRosterBlocks(teacherView)){
    // The read first, so the line says a read is out ("Loading student data…"): the failure before it may have been the settings'.
    if(teacherRosterDown() && !teacherRefreshing && !teacherRosterDenied) loadAllStudents();
    teacherPaintRosterMissing();
    teacherNavRepaint();
    return;
  }
  teacherPaintRosterNote();
  if(teacherView==='games') renderTeacherGames();
  else if(teacherView==='today') renderTeacherToday({read:true});
  else if(teacherView==='responses'){ renderTeacherResponses(); teacherWrittenMarkSeen(); }
  else if(teacherView==='trouble') renderTeacherTrouble();
  else if(teacherView==='students') studentDetailUid ? renderTeacherStudentDetail(studentDetailUid) : renderTeacherStudents();
  else if(teacherView==='minutes') renderTeacherMinutes();
  else if(teacherView==='usage') renderTeacherUsage();
  else if(teacherView==='spotcheck') renderTeacherSpotcheck();
  else if(teacherView==='manage') renderTeacherManage();
  else if(teacherView==='activities') renderTeacherActivities();
  else if(teacherView==='songs') renderTeacherSongs();
  else if(teacherView==='tsongs') renderTeacherViewSongs();
  else if(teacherView==='reports') renderTeacherReports();
  else if(teacherView==='mic') renderTeacherMic();
  else if(teacherView==='errors') renderTeacherErrors();
  else if(teacherView==='songrequests') renderTeacherSongRequests();
  else if(teacherView==='songbuilder') renderTeacherSongBuilder();
  else if(teacherView==='livequiz'){ if(typeof renderTeacherLiveQuiz==='function') renderTeacherLiveQuiz(); }
  else renderTeacherGrid();
  teacherNavRepaint();     // the Students tabs, the rail's counts and the back link (teacher-nav.js)
  teacherPanelRepaint();   // a student side panel that is open follows the roster that was just drawn
}

/* ── Trouble spots (class-wide, all loaded modules) ──────────────────────
   Uses only allStudents (already fully loaded for the skills grid) — no new
   Firestore reads. Ranks skills by lowest percent-of-class-has-it-as-gotit,
   skipping skills no student has touched yet (nothing to spotlight there),
   plus a per-module average completion bar. */
/* Every skill someone has started, with the share of the class that has it as got-it, lowest first. The Trouble spots page
   lists the first 20. */
function teacherTroubleSkillRows(){
  const total=allStudents.length;
  if(!total || typeof SETS==='undefined') return [];
  const skillRows=[];
  SETS.forEach(w=>{
    if(!w.skills||!w.skills.length) return;
    const modName=(MODULE_MANIFEST.find(m=>m.num===w.moduleNum)||{}).name||('Module '+w.moduleNum);
    w.skills.forEach(sk=>{
      let gotit=0, started=0;
      allStudents.forEach(s=>{
        const st=s.skills[sk.id];
        if(st==='gotit') gotit++;
        if(st==='gotit'||st==='working') started++;
      });
      if(started===0) return; // no one has touched it yet — not a trouble spot
      skillRows.push({ text:sk.text, where:`${modName} · ${w.label}`, pct:Math.round(gotit/total*100) });
    });
  });
  skillRows.sort((a,b)=>a.pct-b.pct);
  return skillRows;
}
function renderTeacherTrouble(){
  const box=document.getElementById('t-grid-container');
  if(allStudents.length===0){ box.innerHTML='<div class="t-loading">No student data yet — students need to sign in and check off skills first.</div>'; return; }
  const total=allStudents.length;

  const modBars=MODULE_MANIFEST.map(m=>{
    const ids=[];
    SETS.forEach(w=>{ if(w.moduleNum===m.num && w.skills) w.skills.forEach(sk=>ids.push(sk.id)); });
    if(!ids.length) return '';
    let gotit=0, touched=0;
    allStudents.forEach(s=>ids.forEach(id=>{ const st=s.skills[id]; if(st==='gotit') gotit++; if(st==='gotit'||st==='working') touched++; }));
    if(!touched) return '';   // a module nobody has started: no bar (2026-12-13, the console review)
    const pct=Math.round(gotit/(ids.length*total)*100);
    const pillClass=pct>=70?'pp-hi':pct>=40?'pp-mid':'pp-lo';
    const fill=pct>=70?'var(--green-text)':pct>=40?'var(--amber-text)':'#a32d2d';
    return `<div class="t-scard" style="margin-bottom:8px">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:6px">
        <div class="t-scard-lbl" role="heading" aria-level="3" style="margin-bottom:0" title="${escAttr(m.name)}">Module ${m.num} — ${escHtml(abbreviate(m.name))}</div>
        <span class="ppill ${pillClass}">${pct}%</span>
      </div>
      <div style="height:6px;border-radius:4px;background:var(--bg2);overflow:hidden">
        <div style="height:100%;width:${pct}%;background:${fill};border-radius:4px"></div>
      </div>
    </div>`;
  }).join('');

  const skillRows=teacherTroubleSkillRows();
  const worst=skillRows.slice(0,20);
  const skillTable = worst.length
    ? `<div class="t-grid-wrap"><table><thead><tr><th class="nc">Skill</th><th>Where</th><th>Class has it</th></tr></thead><tbody>${
        worst.map(r=>{
          const pillClass=r.pct>=70?'pp-hi':r.pct>=40?'pp-mid':'pp-lo';
          return `<tr><td class="nc nc-wrap">${escHtml(r.text)}</td><td>${escHtml(r.where)}</td><td><span class="ppill ${pillClass}">${r.pct}%</span></td></tr>`;
        }).join('')
      }</tbody></table></div>`
    : '<div class="t-loading">No skills have been started by anyone yet.</div>';

  /* The skills first, the module bars under them (2026-12-13, the console review: the list is why the page is opened,
     and it used to start under 13 bars). */
  box.innerHTML = `
    <div class="tr-meta">The class's least-mastered skills (lowest first), then each started module's average. Skills and modules no one has started yet are left out.</div>
    <div class="t-scard-lbl" role="heading" aria-level="3" style="margin:8px 0 8px">Least-mastered skills</div>
    ${skillTable}
    ${modBars ? `<div class="t-scard-lbl" role="heading" aria-level="3" style="margin:16px 0 8px">By module</div>${modBars}` : ''}`;
}

