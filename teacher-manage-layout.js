/* ── Manage: one section at a time ───────────────────────────────────────
   Manage (data-view="manage") holds six sections, ONE shown at a time
   (labels since 2026-12-13; keys unchanged):
     students  Roster: the roster table and its controls (renderTeacherManage,
               teacher-manage.js; each row's "⋯" is teacher-remove.js)
     accounts  Who gets in (teacher-accounts.js, #t-access-block)
     songs     Song files (teacher-songfiles.js, #t-songfiles-block)
     built     Import a song (teacher-builtsongs.js, #t-builtsongs-block)
     sheets    Lyric sheets: a play-along's lyric sheet, edited as text
               (teacher-sheets.js, #t-sheets-block)
     backup    Backup: Download a backup (teacher-backup.js, #t-backup)
   Only Roster, Who gets in and Backup carry the tab strip; Song files,
   Import a song and Lyric sheets are pages of their own from the rail
   (Behind the scenes, Behind the scenes, Songs) with no strip, their pane a
   named region.

   LAYOUT ONLY. Every section is still drawn on every Manage paint, by the
   same functions, with the same ids, reads and handlers as before; the
   sections not chosen are only `hidden`. So a job that runs in one section
   (an upload, a backup read) goes on while another section is shown: those
   still stop on leaving Manage (teacherView !== 'manage'), as before.
   Choosing a section draws nothing and reads or writes nothing in
   Firestore.

   The chosen section is remembered for this browser (localStorage, a
   convenience only: it can come back empty, and then the default shows).
   The default is Roster (checks.mjs 1el pins it and renders the tabs).
   Counts on the tabs: Who gets in = the requests to join waiting (the same
   number as the sidebar badge: teacherPaintAccessBadge passes it here);
   Backup = "due" while the Backup row's reminder is (teacherBackupLastLine).
   Jumps: the "Needs you" line's accounts button opens Who gets in
   (teacherManageOpen).

   THE SIDEBAR (2026-12-07, then 2026-12-13). Each section is a rail item
   (data-view="manage" data-manage-section="<k>", from TEACHER_NAV in
   teacher-core.js): the Manage group holds Roster, Who gets in, Games on/off
   (its own view) and Backup; Lyric sheets sits in Songs; Song files and Import
   a song in Behind the scenes. An item opens Manage on its section
   (teacherManageOpen); the item of the section shown is lit
   (teacherManagePaintSide). A group heading folds its group (teacher-core.js,
   teacherToggleSideGroup); a page shown inside a folded group opens it once
   (teacherRevealShownRow).
   The Students section is "Roster" so it is not mistaken for the Students view.

   2026-12-13 (Jonathan picked the console review's new left panel; this REVERSES the 2026-12-07 layout where the
   three song pages lived under Manage): the labels are Roster, Who gets in, Song files, Import a song, Lyric
   sheets, Backup. The tab strip shows only the set-up sections (Roster | Who gets in | Backup, with their waiting
   count / "due"). Song files, Import a song and Lyric sheets are pages of their own reached from the rail (Behind
   the scenes, Behind the scenes, Songs), so NO strip is drawn above them. Still LAYOUT ONLY: every section is drawn
   and hidden as before; keys and order of TEACHER_MANAGE_SECTIONS are unchanged. */
const TEACHER_MANAGE_SECTIONS = [['students', 'Roster'], ['accounts', 'Who gets in'], ['songs', 'Song files'], ['built', 'Import a song'], ['sheets', 'Lyric sheets'], ['backup', 'Backup']];
const TEACHER_MANAGE_TABBED = ['students', 'accounts', 'backup'];   // the sections that carry the tab strip
function teacherManageHasStrip(k){ return TEACHER_MANAGE_TABBED.includes(k); }
const TEACHER_MANAGE_DEFAULT = 'students';
const TEACHER_MANAGE_KEY = 'gc-teacher-manage-section';
function teacherManageIsSection(k){ return TEACHER_MANAGE_SECTIONS.some(s => s[0] === k); }
let teacherManageSection = (function(){ let v = null; try{ v = localStorage.getItem(TEACHER_MANAGE_KEY); }catch(e){} return teacherManageIsSection(v) ? v : TEACHER_MANAGE_DEFAULT; })();
let teacherManageWaiting = '';   // the Accounts tab's count, as the sidebar badge words it ('' = none)
let teacherManageBound = false;

/* A tab's label: its name, plus the waiting count (Accounts) or "due" (Backup). */
function teacherManageTabLabelHtml(k, label){
  let extra = '';
  if(k === 'accounts' && teacherManageWaiting) extra = ` <span class="ta-tab-count">(${escHtml(teacherManageWaiting)} waiting)</span>`;
  if(k === 'backup' && typeof teacherBackupLastLine === 'function' && teacherBackupLastLine().due) extra = ' <span class="ta-tab-count" style="color:var(--amber-text);font-weight:600">due</span>';
  return escHtml(label) + extra;
}
/* The tab strip (set-up sections only) and the six sections. panes: {accounts, songs, built, sheets, backup} as
   renderTeacherManage builds them; students: the roster part. */
function teacherManageLayoutHtml(panes, students){
  teacherManageBind();
  const on = teacherManageSection;
  const html = Object.assign({}, panes, {students});
  return teacherManageTabsHtml(on)
    // A song page has no tab to name it: it is a region named by its own label (review R1-2).
    + TEACHER_MANAGE_SECTIONS.map(([k, label]) => `<div ${teacherManageHasStrip(k) ? `role="tabpanel" id="tm-pane-${k}" aria-labelledby="tm-tab-${k}"` : `role="region" id="tm-pane-${k}" aria-label="${escAttr(label)}"`} data-manage-pane="${k}"${k === on ? '' : ' hidden'}>${html[k] || ''}</div>`).join('');
}
/* The tab strip for section `on`: three tabs for a set-up section, nothing for the three song pages. */
function teacherManageTabsHtml(on){
  if(!teacherManageHasStrip(on)) return '';
  const tabs = TEACHER_MANAGE_SECTIONS.filter(([k]) => teacherManageHasStrip(k)).map(([k, label]) => `<button type="button" role="tab" class="ta-tab${k === on ? ' on' : ''}" id="tm-tab-${k}" data-manage-tab="${k}" aria-selected="${k === on}" aria-controls="tm-pane-${k}" tabindex="${k === on ? 0 : -1}">${teacherManageTabLabelHtml(k, label)}</button>`).join('');
  return `<div class="ta-tabs" role="tablist" aria-label="Manage" data-manage-tabs>${tabs}</div>`;
}
/* Puts the strip above the panes or takes it away, to match section k (a rail item can switch to a song page). */
function teacherManageSyncStrip(k){
  const strip = document.querySelector('#t-grid-container [data-manage-tabs]');
  if(teacherManageHasStrip(k)){
    if(strip) return;
    const first = document.querySelector('#t-grid-container [data-manage-pane]');
    if(first && first.parentNode) first.insertAdjacentHTML('beforebegin', teacherManageTabsHtml(k));
  } else if(strip) strip.remove();
}
/* Shows section k (already drawn), remembers it, and moves focus to its tab when asked. */
function teacherManageShow(k, focus){
  if(!teacherManageIsSection(k)) return;
  teacherManageSection = k;
  try{ localStorage.setItem(TEACHER_MANAGE_KEY, k); }catch(e){}
  if(typeof document === 'undefined' || !document.querySelectorAll) return;
  teacherManageSyncStrip(k);
  document.querySelectorAll('#t-grid-container [data-manage-tab]').forEach(b => {
    const is = b.dataset.manageTab === k;
    b.classList.toggle('on', is); b.setAttribute('aria-selected', String(is)); b.tabIndex = is ? 0 : -1;
    if(is && focus) b.focus();
  });
  document.querySelectorAll('#t-grid-container [data-manage-pane]').forEach(p => { p.hidden = p.dataset.managePane !== k; });
  teacherManagePaintSide();
}
/* A jump into Manage at section k, from anywhere in the console. */
function teacherManageOpen(k){
  if(!teacherManageIsSection(k)) k = TEACHER_MANAGE_DEFAULT;
  if(teacherView === 'manage'){ teacherManageShow(k, false); return; }
  teacherManageSection = k;
  try{ localStorage.setItem(TEACHER_MANAGE_KEY, k); }catch(e){}
  setTeacherView('manage');
}
/* Repaints the tab labels in place (a count or "due" changed). */
function teacherManagePaintTabs(){
  if(typeof document === 'undefined' || !document.querySelectorAll) return;
  document.querySelectorAll('#t-grid-container [data-manage-tab]').forEach(b => {
    const s = TEACHER_MANAGE_SECTIONS.find(x => x[0] === b.dataset.manageTab);
    if(s) b.innerHTML = teacherManageTabLabelHtml(s[0], s[1]);
  });
  teacherManagePaintSide();
}
/* Called by teacherPaintAccessBadge with the badge's own wording ('' when nobody waits). */
function teacherManageSetWaiting(label){
  teacherManageWaiting = label ? String(label) : '';
  teacherManagePaintTabs();
}
/* One click and one keydown listener on the view's box, for the tab strip
   only (Left / Right / Home / End move between tabs, as on an activity's
   tabs). The box outlives every view; the strip exists only on Manage. */
function teacherManageBind(){
  if(teacherManageBound || typeof document === 'undefined' || !document.getElementById) return;
  const box = document.getElementById('t-grid-container');
  if(!box || !box.addEventListener) return;
  teacherManageBound = true;
  box.addEventListener('click', e => {
    const t = e.target && e.target.closest ? e.target.closest('[data-manage-tab]') : null;
    if(t) teacherManageShow(t.dataset.manageTab, false);
  });
  box.addEventListener('keydown', e => {
    const t = e.target && e.target.closest ? e.target.closest('[data-manage-tab]') : null;
    if(!t || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const keys = TEACHER_MANAGE_TABBED, n = keys.length, i = keys.indexOf(t.dataset.manageTab);
    const j = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : (i + (e.key === 'ArrowRight' ? 1 : n - 1)) % n;
    teacherManageShow(keys[j], true);
  });
}

/* Lights the sidebar item of the section shown while Manage is the view (the
   others are plain), and puts "due" on Backup's item as on its tab. The
   Accounts item's waiting badge is teacherPaintAccessBadge's
   (teacher-accounts.js). */
function teacherManagePaintSide(){
  if(typeof document === 'undefined' || !document.querySelectorAll) return;
  if(typeof teacherPaintPageTitle === 'function') teacherPaintPageTitle();
  if(typeof teacherRevealShownRow === 'function') teacherRevealShownRow();   // a shown page inside a folded group opens it (once per page change: teacher-core.js)
  document.querySelectorAll('#t-side [data-manage-section]').forEach(b => {
    const k = b.dataset.manageSection, on = teacherView === 'manage' && k === teacherManageSection;
    b.classList.toggle('on', on);
    if(on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    if(k !== 'backup') return;
    const due = typeof teacherBackupLastLine === 'function' && !!teacherBackupLastLine().due;
    if(typeof teacherSetNeedsYou === 'function') teacherSetNeedsYou('backup', due);   // the "Needs you" line (teacher-accounts.js)
    let d = b.querySelector('.t-side-due');
    if(due && !d){ d = document.createElement('span'); d.className = 't-side-due'; d.textContent = 'due'; b.appendChild(d); }
    if(!due && d) d.remove();
  });
}
