/* ════════════════════════════════════════════════════════════════════
   Guitar Class — TEACHER CONSOLE: the Today page (2026-12-20)

   The console's opening view and the first row under IN CLASS. One screen at 1366x657 that answers "what is
   going on today?" and links each answer into the page that already does the job:
     - Today's activities: every CURRENT activity (dated today, ticked "Keep in Today's activities", or on the
       Keep practicing row; teacherActivityIsCurrent, teacher-activities.js) with its done bar and how many students
       have not finished. A row opens that activity on its Students tab.
     - The "Needs you" line is the one above every page (teacher-accounts.js); it is not drawn again here.
     - Written answers: how many are NEW since this browser last opened Written answers, then a link there. Written
       answers carry no date, so "new" is a count against the total this browser saw when the page was last open
       (localStorage, per browser; the first time there is nothing to compare, and the page says the total only).
     - Students falling behind: the top five of the Students page's "Behind the class" list (teacherBehindFor,
       teacher-students.js), most behind first; a name opens that student's page. The Trouble spots page ranks
       SKILLS, not students, so it is linked beside it.
   It follows the console's period filter (allStudents) like every roster view, reads nothing of its own and writes
   nothing (no Firestore write, no config/class write). Every student-written value goes through escHtml/escAttr.
   Loads after teacher-activities-2.js; a console part, never in sw.js.
   ════════════════════════════════════════════════════════════════════ */

/* ── Written answers: the count, and how many are new since this browser last opened that page ── */
const TEACHER_WRITTEN_SEEN_KEY='gc-teacher-written-seen';
let teacherWrittenCache={stamp:'', n:0};
/* How many written answers the whole class has (every non-archived student, every set, every answer slot the Written
   answers page can show, retired ones too). Counted from the roster in hand, cached until the roster is read again.
   One copy of "is there an answer here": teacherResponseItemHtml (teacher-manage.js) draws '' for an empty slot. */
function teacherWrittenTotal(){
  if(typeof SETS==='undefined' || !Array.isArray(allStudentsRaw) || typeof setShortResponses!=='function') return 0;
  const stamp=teacherStudentsAt+'|'+SETS.length+'|'+allStudentsRaw.length;
  if(teacherWrittenCache.stamp===stamp) return teacherWrittenCache.n;
  const arch=(teacherClassConfig&&teacherClassConfig.archived)||{};
  const roster=allStudentsRaw.filter(s=>!arch[s.uid]);
  let n=0;
  SETS.forEach(w=>{
    const slots=setShortResponses(w);
    if(!slots.length) return;
    roster.forEach(stu=>{ slots.forEach(sl=>{ if(teacherResponseItemHtml(stu, sl)) n++; }); });
  });
  teacherWrittenCache={stamp, n};
  return n;
}
function teacherWrittenSeen(){
  try{ const v=localStorage.getItem(TEACHER_WRITTEN_SEEN_KEY); if(v===null) return null; const n=Number(v); return Number.isFinite(n)&&n>=0 ? n : null; }catch(e){ return null; }
}
/* { total, fresh, first }: fresh = answers added since the page was last opened in this browser; first = never opened here. */
function teacherWrittenNew(){
  const total=teacherWrittenTotal(), seen=teacherWrittenSeen();
  return {total, fresh: seen===null ? 0 : Math.max(0, total-seen), first: seen===null};
}
// Written answers is on screen: what it shows is seen. Called from renderTeacherBody's Written answers branch.
function teacherWrittenMarkSeen(){
  try{ localStorage.setItem(TEACHER_WRITTEN_SEEN_KEY, String(teacherWrittenTotal())); }catch(e){}
}

/* ── The page ── */
// The current activities, in the order the page lists them: dated today, then kept in Today, then Keep practicing.
function teacherTodayRows(cfg){
  const today=dayStr(new Date());
  const R=teacherActivityListModel(cfg).rows;
  const live=Object.values(R).filter(r=>r.assigned && !r.hidden && !r.archived && !r.deleted);
  const byNum=(x,y)=>(x.num||0)-(y.num||0) || String(x.id).localeCompare(String(y.id), undefined, {numeric:true});
  const dated=live.filter(r=>r.date===today).sort(byNum);
  const seen=new Set(dated.map(r=>r.id));
  const kept=live.filter(r=>r.kept && !seen.has(r.id)).sort((x,y)=>(y.date||'').localeCompare(x.date||'') || byNum(x,y));
  kept.forEach(r=>seen.add(r.id));
  const pinned=live.filter(r=>r.pin>=0 && !seen.has(r.id)).sort((x,y)=>x.pin-y.pin);
  return [['Dated today', dated], ['Kept in Today', kept], ['Keep practicing', pinned]].filter(g=>g[1].length);
}
function teacherTodayActHtml(r){
  const c=teacherActivityDoneCounts(r.a, teacherClassConfig);
  const pct=c.total ? Math.round(c.done/c.total*100) : 0;
  const left=c.total-c.done;
  const word=r.isCheck ? 'turned in' : 'done';
  const num=r.isCheck ? '<span class="ta-row-num ta-row-check">Check</span>' : `<span class="ta-row-num">${r.num?'#'+r.num:'—'}</span>`;
  const tags=[];
  if(r.optional) tags.push('Optional');
  if(r.pin>=0 && r.date===dayStr(new Date())) tags.push('Keep practicing');
  const state = !c.total ? `<span class="tdy-left tdy-left-none">no students</span>`
    : left ? `<span class="tdy-left tdy-left-open"><b>${left}</b> not ${r.isCheck?'turned in':'done'}</span>`
    : `<span class="tdy-left tdy-left-done">All ${word}</span>`;
  return `<button type="button" class="tdy-act" data-open-activity data-open-tab="students" data-id="${escAttr(r.id)}" title="Open ${escAttr(r.title)}: who has not finished">`
    +num+`<span class="ta-row-main"><span class="ta-row-title">${escHtml(r.title)}</span>`
    +(tags.length?`<span class="ta-row-top">${tags.map(t=>`<span class="ta-tag">${escHtml(t)}</span>`).join('')}</span>`:'')+`</span>`
    +`<span class="tdy-act-done"><span class="ta-bar" aria-hidden="true"><i style="width:${pct}%"></i></span><span class="tdy-count">${c.done}/${c.total} ${word}</span>${state}</span></button>`;
}
function teacherTodayActivitiesHtml(cfg){
  const groups=teacherTodayRows(cfg);
  if(!groups.length) return `<div class="tdy-empty">Nothing is dated today, kept in Today or on the Keep practicing row.<br><button type="button" class="tg-seg-btn" data-ta-goto-view="activities">Open Class activities</button></div>`;
  return groups.map(([label, rows])=>`<div class="tdy-sub">${escHtml(label)}</div>${rows.map(teacherTodayActHtml).join('')}`).join('');
}
function teacherTodayStuckHtml(cfg){
  const today=dayStr(new Date());
  const nameOf=s=>s.name||s.email||s.uid;
  const list=allStudents.filter(s=>!teacherPmIsTeacher(s)).map(stu=>({stu, b:teacherBehindFor(stu, cfg, today)})).filter(x=>x.b)
    .sort((x,y)=>(y.b.n-x.b.n) || (x.b.oldest<y.b.oldest?-1:x.b.oldest>y.b.oldest?1:0) || nameOf(x.stu).localeCompare(nameOf(y.stu), undefined, {sensitivity:'base'}));
  const top=list.slice(0, 5);
  const rows=top.map(({stu, b})=>{
    const name=stu.name||stu.email||stu.uid.slice(0,8)+'…';
    return `<button type="button" class="tdy-stu" data-open-student data-uid="${escAttr(stu.uid)}" title="${escAttr(`${name}: ${b.n} required activities not done, the oldest from ${teacherShortDay(b.oldest)}`)}"><span class="tdy-stu-name">${escHtml(name)}</span>${teacherPeriodPillHtml(stu)}`
      +`<span class="tdy-stu-sub">${b.n} not done since ${escHtml(teacherShortDay(b.oldest))}</span></button>`;
  }).join('');
  const more=list.length>top.length ? `<button type="button" class="tdy-more" data-today-go="behind">See all ${list.length} who are behind &#x2192;</button>` : '';
  return (rows || `<div class="tdy-empty">Nobody is ${TEACHER_BEHIND_MIN} or more required activities behind.</div>`)+more;
}
function teacherTodayWrittenHtml(){
  const w=teacherWrittenNew();
  const head = w.first ? `<b>${w.total}</b> written answer${w.total===1?'':'s'} in all`
    : w.fresh ? `<b>${w.fresh}</b> new written answer${w.fresh===1?'':'s'}`
    : 'No new written answers';
  const sub = w.first ? 'New ones will be counted from the next time you open Written answers.' : `${w.total} in all. New = added since you last opened Written answers in this browser.`;
  return `<div class="tdy-big">${head}</div><div class="tdy-note">${escHtml(sub)}</div>`
    +`<button type="button" class="tg-seg-btn" data-ta-goto-view="responses">Read written answers</button>`;
}
function renderTeacherToday(){
  const box=document.getElementById('t-grid-container');
  if(!box) return;
  const cfg=teacherClassConfig;
  if(!teacherClassConfigLoaded || !teacherClassConfigReadOk){
    box.innerHTML='<div class="t-loading">Loading…</div>';
    teacherReadConfigAndRoster().then(()=>{
      if(teacherView!=='today') return;
      if(teacherClassConfigLoaded && teacherClassConfigReadOk) renderTeacherToday();
      else box.innerHTML='<div class="t-loading">Could not read the class settings — check your connection and reload.</div>';
    });
    return;
  }
  const d=new Date();
  const dateLine=d.toLocaleDateString('en-US', {weekday:'long', month:'long', day:'numeric'});
  box.innerHTML=`<div class="tdy" data-tdy>`
    +`<section class="tdy-card tdy-main" aria-labelledby="tdy-h-act"><h2 class="tdy-h" id="tdy-h-act">Today's activities <span class="tdy-date">${escHtml(dateLine)}</span></h2>${teacherTodayActivitiesHtml(cfg)}</section>`
    +`<div class="tdy-side">`
    +`<section class="tdy-card" aria-labelledby="tdy-h-wr"><h2 class="tdy-h" id="tdy-h-wr">Written answers</h2>${teacherTodayWrittenHtml()}</section>`
    +`<section class="tdy-card" aria-labelledby="tdy-h-stu"><h2 class="tdy-h" id="tdy-h-stu">Students falling behind</h2>${teacherTodayStuckHtml(cfg)}`
    +`<button type="button" class="tdy-more" data-ta-goto-view="trouble">Class-wide trouble spots (skills) &#x2192;</button></section>`
    +`</div></div>`;
}
// The Today page's own buttons that need more than a view switch.
function teacherTodayGo(what){
  if(what==='behind'){ setTeacherView('students'); teacherSetStudentFilter('behind'); }
}
