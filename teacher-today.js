/* ════════════════════════════════════════════════════════════════════
   Guitar Class — TEACHER CONSOLE: the Today page (2026-12-20)

   The console's opening view and the first row under IN CLASS. One screen at 1366x657 that answers "what is
   going on today?" and links each answer into the page that already does the job:
     - Today's activities: every CURRENT activity (dated today, ticked "Keep in Today's activities", or on the
       Keep practicing row; teacherActivityIsCurrent, teacher-activities.js) with its done bar and how many students
       have not finished. A row opens that activity on its Students tab.
     - The "Needs you" line is the one above every page (teacher-accounts.js); it is not drawn again here.
     - Written answers: how many are NEW (not yet shown by Written answers in this browser), then a link there. Written
       answers carry no date, so "new" = not yet drawn by Written answers in this browser (a per-answer record in
       localStorage: only the set and period on screen are marked seen; the first time the console reads the roster after this
       shipped, every answer already there counts as seen, so nothing floods).
       "Read written answers" opens the set with the most new ones.
     - Students falling behind: the top five of the Students page's "Behind the class" list (teacherBehindFor,
       teacher-students.js), most behind first; a name opens that student's side panel (teacher-find.js). The Trouble spots page ranks
       SKILLS, not students, so it is linked beside it.
   It follows the console's period filter (allStudents) like every roster view, reads nothing of its own and writes
   nothing (no Firestore write, no config/class write). Every student-written value goes through escHtml/escAttr.
   Loads after teacher-activities-2.js; a console part, never in sw.js.
   ════════════════════════════════════════════════════════════════════ */

/* ── Written answers: the count, and how many this browser has not had on screen yet ── */
/* The record is a JSON list of "uid|answer slot key" (the slot key carries its set id), one per answer that
   Written answers DREW in this browser: only the set and the students (period) on screen are marked, so an answer in
   another set or period stays new, and archiving a student or deleting an answer cannot hide a new one (a plain count
   could). An old record (one number) or none is replaced, the first time the roster is read, by one that holds every answer
   there is then (teacherWrittenSeed): nothing is new until an answer arrives after that. */
const TEACHER_WRITTEN_SEEN_KEY='gc-teacher-written-seen';
let teacherWrittenCache={stamp:'', keys:[]};
function teacherWrittenKey(stu, sl){ return stu.uid+'|'+sl.key; }
/* Every written answer the class has (every non-archived student, every set, every answer slot the Written answers
   page can show, retired ones too), as keys, per set. Counted from the roster in hand, cached until the roster is read
   again. One copy of "is there an answer here": teacherResponseItemHtml (teacher-manage.js) draws '' for an empty slot. */
function teacherWrittenKeys(){
  if(typeof SETS==='undefined' || !Array.isArray(allStudentsRaw) || typeof setShortResponses!=='function') return [];
  const arch=(teacherClassConfig&&teacherClassConfig.archived)||{};
  const stamp=teacherStudentsAt+'|'+SETS.length+'|'+allStudentsRaw.length+'|'+Object.keys(arch).filter(u=>arch[u]).length;
  if(teacherWrittenCache.stamp===stamp) return teacherWrittenCache.keys;
  const roster=allStudentsRaw.filter(s=>!arch[s.uid]);
  const keys=[];
  SETS.forEach(w=>{
    const slots=setShortResponses(w);
    if(!slots.length) return;
    roster.forEach(stu=>{ slots.forEach(sl=>{ if(teacherResponseItemHtml(stu, sl)) keys.push({set:w.id, k:teacherWrittenKey(stu, sl)}); }); });
  });
  teacherWrittenCache={stamp, keys};
  return keys;
}
function teacherWrittenTotal(){ return teacherWrittenKeys().length; }
function teacherWrittenSeen(){
  try{ const v=JSON.parse(localStorage.getItem(TEACHER_WRITTEN_SEEN_KEY)); return Array.isArray(v) ? new Set(v) : null; }catch(e){ return null; }
}
/* The record is kept small: a key whose student is no longer on the roster is dropped, the list never passes
   TEACHER_WRITTEN_SEEN_MAX (the oldest go first), and a write the browser refuses (a full store) is tried once more with
   only the answers that exist now, so the counts never stay stuck on a record that cannot be saved. */
const TEACHER_WRITTEN_SEEN_MAX=30000;
function teacherWrittenSave(seen){
  const write=list=>{ try{ localStorage.setItem(TEACHER_WRITTEN_SEEN_KEY, JSON.stringify(list)); return true; }catch(e){ return false; } };
  let list=[...seen];
  const roster=new Set((Array.isArray(allStudentsRaw) ? allStudentsRaw : []).map(s=>s.uid));
  if(roster.size) list=list.filter(k=>roster.has(String(k).split('|')[0]));
  if(list.length>TEACHER_WRITTEN_SEEN_MAX) list=list.slice(list.length-TEACHER_WRITTEN_SEEN_MAX);
  if(write(list)) return true;
  const live=new Set(teacherWrittenKeys().map(x=>x.k));
  return write(list.filter(k=>live.has(k)));
}
/* No record in the new form yet (the first run after this shipped, or only the old one-number record): every answer
   there is now counts as seen and no count shows; from then on the count is the answers that arrive after. Not before the
   roster has been read (an empty roster would seed nothing and the next read would flood). A roster read with no answers
   yet still seeds, an empty list, so the first answers that arrive after it are new. */
function teacherWrittenSeed(keys){
  if(!Array.isArray(allStudentsRaw) || !allStudentsRaw.length || typeof SETS==='undefined' || typeof setShortResponses!=='function') return null;
  const seen=new Set(keys.map(x=>x.k));
  teacherWrittenSave(seen);
  return seen;
}
/* { total, fresh, first, bySet }: fresh = answers not yet drawn by Written answers in this browser; first = no record
   and the roster not read yet (so nothing could be seeded); bySet = fresh per set id. */
function teacherWrittenNew(){
  const keys=teacherWrittenKeys();
  let seen=teacherWrittenSeen();
  if(!seen) seen=teacherWrittenSeed(keys);
  const bySet={}; let fresh=0;
  if(seen) keys.forEach(x=>{ if(!seen.has(x.k)){ fresh++; bySet[x.set]=(bySet[x.set]||0)+1; } });
  return {total:keys.length, fresh, first: seen===null, bySet};
}
// Written answers is on screen: what it DREW is seen (the picked set, the students the period filter shows), nothing else.
// Called from renderTeacherBody's Written answers branch, after renderTeacherResponses.
function teacherWrittenMarkSeen(){
  try{
    const w=SETS.find(x=>x.id===teacherSetId);
    let seen=teacherWrittenSeen();
    if(!seen) seen=teacherWrittenSeed(teacherWrittenKeys())||new Set();
    if(w && typeof setShortResponses==='function') setShortResponses(w).forEach(sl=>{
      allStudents.forEach(stu=>{ if(teacherResponseItemHtml(stu, sl)) seen.add(teacherWrittenKey(stu, sl)); });
    });
    teacherWrittenSave(seen);
  }catch(e){}
}

/* ── The page ── */
// The current activities, in the order the page lists them: dated today, then kept in Today, then Keep practicing.
function teacherTodayRows(cfg){
  const today=dayStr(new Date());
  const R=teacherActivityListModel(cfg).rows;
  const live=Object.values(R).filter(r=>r.assigned && !r.hidden && !r.archived && !r.deleted);
  const byNum=(x,y)=>(x.num||0)-(y.num||0) || String(x.id).localeCompare(String(y.id), undefined, {numeric:true});
  // A Semester 1 card is never in a student's Today, whatever its date (inToday, app/activities-list.js).
  const dated=live.filter(r=>r.date===today && !r.s1).sort(byNum);
  const seen=new Set(dated.map(r=>r.id));
  // A kept card with no date, or a date still to come, is not in any student's Today yet.
  const kept=live.filter(r=>r.kept && r.date && r.date<=today && !seen.has(r.id)).sort((x,y)=>(y.date||'').localeCompare(x.date||'') || byNum(x,y));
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
  const sub = w.first ? 'New answers are counted once the class has loaded.' : `${w.total} in all, every period. New = not yet shown in Written answers in this browser.`;
  return `<div class="tdy-big">${head}</div><div class="tdy-note">${escHtml(sub)}</div>`
    +`<button type="button" class="tg-seg-btn" data-today-go="written">Read written answers</button>`;
}
let teacherTodayDrawn='';   // the HTML the page was last drawn with
/* opts.read (renderTeacherBody: opening the page, Refresh, the 5-minute timer): the page is drawn from the settings in
   hand at once, then the class settings are read again and drawn if they changed, so a date or a Keep practicing tick
   set on another computer shows here. A read that fails keeps the page. */
function renderTeacherToday(opts){
  const box=document.getElementById('t-grid-container');
  if(!box) return;
  const cfg=teacherClassConfig;
  if(!teacherClassConfigLoaded || !teacherClassConfigReadOk){
    const drawn=()=>!!box.querySelector('[data-tdy]');   // a page already up stays up while the read is tried again
    if(!drawn()) box.innerHTML='<div class="t-loading">Loading…</div>';
    teacherReadConfigAndRoster().then(()=>{
      if(teacherView!=='today') return;
      if(teacherClassConfigLoaded && teacherClassConfigReadOk) renderTeacherToday();
      else if(!drawn()) box.innerHTML='<div class="t-loading">Could not read the class settings — check your connection and reload.</div>';
    });
    return;
  }
  const d=new Date();
  const dateLine=d.toLocaleDateString('en-US', {weekday:'long', month:'long', day:'numeric'});
  const html=`<div class="tdy" data-tdy>`
    +`<section class="tdy-card tdy-main" aria-labelledby="tdy-h-act"><h2 class="tdy-h" id="tdy-h-act">Today's activities <span class="tdy-date">${escHtml(dateLine)}</span></h2>${teacherTodayActivitiesHtml(cfg)}</section>`
    +`<div class="tdy-side">`
    +`<section class="tdy-card" aria-labelledby="tdy-h-wr"><h2 class="tdy-h" id="tdy-h-wr">Written answers</h2>${teacherTodayWrittenHtml()}</section>`
    +`<section class="tdy-card" aria-labelledby="tdy-h-stu"><h2 class="tdy-h" id="tdy-h-stu">Students falling behind</h2>${teacherTodayStuckHtml(cfg)}`
    +`<button type="button" class="tdy-more" data-ta-goto-view="trouble">Class-wide trouble spots (skills) &#x2192;</button></section>`
    +`</div></div>`;
  // Nothing new: the page stays as it is, so a button keeps the keyboard's focus.
  if(!(html===teacherTodayDrawn && box.querySelector('[data-tdy]'))){ box.innerHTML=html; teacherTodayDrawn=html; }
  if(opts && opts.read) teacherReadConfigAndRoster().then(()=>{
    if(teacherView==='today' && teacherClassConfigReadOk && !teacherRefreshBlocker()) renderTeacherToday();
  });
}
// The Today page's own buttons that need more than a view switch.
function teacherTodayGo(what){
  if(what==='behind'){ setTeacherView('students'); teacherSetStudentFilter('behind'); }
  // Written answers draws one set: open the one with the most new answers (a tie keeps the picked set), so the count it clears is what was shown.
  if(what==='written'){
    const by=teacherWrittenNew().bySet;
    let best=null, n=by[teacherSetId]||0;
    SETS.forEach(w=>{ if(!w.locked && (by[w.id]||0)>n){ best=w.id; n=by[w.id]; } });
    // The set tabs and the module picker follow the set, or they would light the old one over this list.
    if(best){ teacherSetId=best; if(typeof renderTeacherSetTabs==='function') renderTeacherSetTabs(); }
    setTeacherView('responses');
  }
}
