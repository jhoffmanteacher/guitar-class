/* ════════════════════════════════════════════════════════════════════
   Guitar Class — TEACHER CONSOLE: rail navigation (2026-12-20)

   The left rail has to fit a Chromebook (1366x657) without scrolling, so (teacher-core.js TEACHER_NAV):
   1. THE STUDENTS TABS. Practice minutes, Spot checks and Problem reports are tabs along the top of the Students page
      (TEACHER_STUDENT_TABS), not rail rows. Each is still its own view (setTeacherView('minutes') keeps working, so
      old links, "Needs you" and the find box all land), and the rail's Students row stays lit on all four.
      The strip is #t-stutabs, drawn here; it is hidden on a single student's page.
   2. RAIL COUNTS. Written answers shows how many answers this browser has not had on screen yet (teacher-today.js), in the
      same little badge Song requests wears (.t-reports-badge). Trouble spots has NO count (Jonathan 2026-12-21: it is
      almost never 0 in a real class); a repaint clears any badge, title or name left on its row. While the Students group
      is folded its rows are hidden, so the heading wears the Written answers count.
   3. THE BACK LINK. A jump from one page to another that is not a rail click (a Today row, "Needs you", the find box,
      "Open full page") leaves a "← Back to <page>" line above the new page. It puts the old page back, scroll and all
      (teacherResumeSnapshot, teacher-core.js). One step only; a rail click or a tab click clears it; it shows only
      while the page it led to is still the one open.
   Reads what the console already holds; writes nothing but the one browser-local key of Written answers (teacher-today.js).
   Loads after teacher-find.js; a console part, never in sw.js.
   ════════════════════════════════════════════════════════════════════ */

/* ── The Students tabs ── */
let teacherReportsNew=0;   // the Problem reports count the rail's badge used to carry (teacherPaintReportsBadge)
function teacherStuTabsShown(){
  if(!TEACHER_STUDENT_TABS.some(t=>t[0]===teacherView)) return false;
  return !(teacherView==='students' && studentDetailUid);
}
function teacherStuTabsHtml(){
  const tabs=TEACHER_STUDENT_TABS.map(([v,label])=>{
    const on=v===teacherView;
    const n=(v==='reports' && teacherReportsNew>0) ? (teacherReportsNew>=TEACHER_REPORTS_BADGE_MAX ? `${TEACHER_REPORTS_BADGE_MAX-1}+` : String(teacherReportsNew)) : '';
    const badge=n ? `<span class="stu-period stu-blocked t-reports-badge" aria-hidden="true" title="${n} new since you last opened Problem reports">${n}</span>` : '';
    return `<button type="button" role="tab" class="ta-tab${on?' on':''}" data-stu-tab="${v}" aria-selected="${on}" aria-controls="t-grid-container" tabindex="${on?0:-1}"${n?` aria-label="${escAttr(label)}, ${n} new"`:''}>${escHtml(label)}${badge}</button>`;
  }).join('');
  return `<div class="ta-tabs t-stutabs-strip" role="tablist" aria-label="Students pages">${tabs}</div>`;
}
let teacherStuTabsLast=null;
let teacherStuTabsHost=null;   // the element last painted: a rebuilt #t-stutabs is painted again
function teacherPaintStuTabs(){
  const host=document.getElementById('t-stutabs'); if(!host) return;
  const show=teacherStuTabsShown();
  host.hidden=!show;
  const html=show ? teacherStuTabsHtml() : '';
  if(html===teacherStuTabsLast && host===teacherStuTabsHost) return;
  teacherStuTabsLast=html;
  teacherStuTabsHost=host;
  host.innerHTML=html;
}

/* ── Rail counts (Written answers only; the Trouble spots row never wears one) ── */
const TEACHER_RAIL_COUNT_MAX=99;
function teacherPaintRailCount(view, n, name, what){
  const btn=document.querySelector('#t-side [data-view="'+view+'"]');
  if(!btn) return;
  let b=btn.querySelector('.t-reports-badge');
  if(!n){ if(b) b.remove(); btn.removeAttribute('aria-label'); return; }
  const label=n>TEACHER_RAIL_COUNT_MAX ? TEACHER_RAIL_COUNT_MAX+'+' : String(n);
  if(!b){
    b=document.createElement('span');
    b.className='stu-period stu-blocked t-reports-badge';
    b.setAttribute('aria-hidden','true');   // the button's aria-label says it in words
    btn.appendChild(b);
  }
  if(b.textContent!==label) b.textContent=label;
  b.title=`${label} ${what}`;
  btn.setAttribute('aria-label', `${name}, ${label} ${what}`);
}
function teacherPaintRailCounts(){
  if(typeof document==='undefined' || !document.querySelector) return;
  let written=0;
  try{ written=teacherWrittenNew().fresh; }catch(e){}
  teacherPaintRailCount('responses', written, 'Written answers', 'new, not opened yet');
  teacherPaintRailCount('trouble', 0, 'Trouble spots', '');   // no count on this row: clears any leftover badge and name
  const tr=document.querySelector('#t-side [data-view="trouble"]'); if(tr) tr.removeAttribute('title');
  teacherPaintFoldCount('students', written, `${written} written answers not opened yet`);
}
/* The counts sit on rows inside a fold; folded, the rows are hidden, so the heading shows the Written answers count (only while folded).
   The badge is for the eye; the heading's own name says it in words (aria-label), and when there is nothing to show (or the
   group is open) the heading gets its plain title and name back. */
function teacherPaintFoldCount(fold, n, what){
  const head=document.querySelector('#t-side [data-side-group-fold="'+fold+'"]');
  if(!head) return;
  const name=head.querySelector('.t-side-head-name').textContent;
  let b=head.querySelector('.t-reports-badge');
  const folded=head.getAttribute('aria-expanded')==='false';
  if(!n || !folded){
    if(b) b.remove();
    head.removeAttribute('aria-label');
    head.title=(folded?'Show ':'Fold ')+name;
    return;
  }
  if(!b){
    b=document.createElement('span');
    b.className='stu-period stu-blocked t-reports-badge';
    b.setAttribute('aria-hidden','true');
    head.appendChild(b);
  }
  const label=n>TEACHER_RAIL_COUNT_MAX ? TEACHER_RAIL_COUNT_MAX+'+' : String(n);
  if(b.textContent!==label) b.textContent=label;
  head.title=`Show ${name}: ${what}`;
  head.setAttribute('aria-label', `Show ${name}: ${what}`);
}

/* ── The back link ── */
let teacherNavBack=null;          // { snap, to, label } or null
let teacherNavSuppress=false;     // true during the click that is a rail row, a tab or the back link itself
function teacherNavBackClear(){ teacherNavBack=null; }
/* A page's own Back button (an activity's Back to Songs or to a student) is not a jump: run it with no back link made. */
function teacherNavQuiet(fn){
  teacherNavBackClear(); teacherNavSuppress=true;
  try{ fn(); }finally{ teacherNavSuppress=false; }
}
/* Called first by setTeacherView / openStudentDetail / openActivityDetail with the page the jump leads to. */
function teacherNavNoteJump(to){
  if(teacherNavSuppress || !teacherBodyDrawn) return;
  if(to===teacherView) return;   // inside one page: that page's own Back button does it
  const snap=teacherResumeSnapshot();
  if(teacherView==='manage' && typeof teacherManageSection!=='undefined') snap.ms=teacherManageSection;
  const label=(teacherView==='students' && studentDetailUid) ? 'student page' : teacherPageTitle(teacherView);
  teacherNavBack={snap, to, label};
}
function teacherPaintBackBar(){
  const host=document.getElementById('t-backbar'); if(!host) return;
  const e=teacherNavBack;
  if(e && e.to!==teacherView){ teacherNavBack=null; }
  if(!teacherNavBack){ if(!host.hidden){ host.hidden=true; host.innerHTML=''; } return; }
  const html=`<button type="button" class="stu-back" data-nav-back>← Back to ${escHtml(teacherNavBack.label)}</button>`;
  if(host.innerHTML!==html) host.innerHTML=html;
  host.hidden=false;
}
function teacherNavGoBack(){
  const e=teacherNavBack; if(!e) return;
  teacherNavBack=null;
  const s=e.snap;
  teacherNavSuppress=true;
  try{
    if(s.view==='manage' && s.ms && typeof teacherManageOpen==='function') teacherManageOpen(s.ms);
    else setTeacherView(s.view);
    if(teacherView!==s.view){ teacherNavBack=e; return; }   // a guard in setTeacherView (the Song builder's unsaved draft) said no: the button stays good
    if(s.view==='students' && s.uid) openStudentDetail(s.uid);
    else if(s.view==='activities' && teacherResumeApply(s)){ applyTeacherViewChrome(teacherView); renderTeacherBody(); }
    if(s.watch && s.watch.off) s.watch.off();   // the snapshot started a scroll watcher (swResumeWatch) nobody here uses
  }finally{ teacherNavSuppress=false; }
  teacherPaintBackBar();
  // The page may draw in pieces (the roster, the settings): put the scroll back a few times, each only while it differs.
  const y=Number(s.y)||0;
  [0,120,400].forEach(ms=>setTimeout(()=>{ if(Math.abs(window.scrollY-y)>2) window.scrollTo({top:y}); }, ms));
}

/* ── One repaint for all of it, and the build ── */
function teacherNavRepaint(){
  teacherPaintStuTabs();
  teacherPaintRailCounts();
  teacherPaintBackBar();
}
/* A click that is the rail, a Students tab or the back link: no back link for the jump it makes. Called first by teacherShellClick. */
function teacherNavClickNote(e){
  const t=e && e.target && e.target.closest ? e.target : null;
  if(!t) return;
  teacherNavSuppress=!!t.closest('#t-side, [data-stu-tab], [data-nav-back]');
  // The back link's own click keeps its entry for teacherNavGoBack to read.
  if(teacherNavSuppress && !t.closest('[data-nav-back]')) teacherNavBackClear();
  if(teacherNavSuppress){ Promise.resolve().then(()=>{ teacherNavSuppress=false; }); }
}
function teacherNavStuTabKey(e){
  const t=e.target && e.target.closest ? e.target.closest('[data-stu-tab]') : null;
  if(!t || (e.key!=='ArrowRight' && e.key!=='ArrowLeft')) return;
  const tabs=[...document.querySelectorAll('#t-stutabs [data-stu-tab]')];
  const i=tabs.indexOf(t); if(i<0) return;
  const next=tabs[(i+(e.key==='ArrowRight'?1:tabs.length-1))%tabs.length];
  e.preventDefault();
  teacherNavSuppress=true; teacherNavBackClear();
  try{ setTeacherView(next.dataset.stuTab); }finally{ teacherNavSuppress=false; }
  const again=document.querySelector('#t-stutabs [data-stu-tab="'+next.dataset.stuTab+'"]'); if(again) again.focus();
}
function teacherNavBuild(){
  const grid=document.getElementById('t-grid-container');
  if(!grid || document.getElementById('t-stutabs')) return;
  grid.insertAdjacentHTML('beforebegin', '<div id="t-stutabs" class="t-stutabs" hidden></div><div id="t-backbar" class="t-backbar" hidden></div>');
  const strip=document.getElementById('t-stutabs');
  if(strip) strip.addEventListener('keydown', teacherNavStuTabKey);
}
