/* ════════════════════════════════════════════════════════════════════
   Guitar Class — TEACHER CONSOLE: the find box and the student side panel (2026-12-20)

   1. ONE FIND BOX in the console's purple header (teacherFindBuild, called by teacherBuildChrome). Type a few letters
      and it lists, under four headings, what matches: students (name or email), activities (#26, a title word, ca-46),
      songs (title or artist) and console pages (the sidebar's labels). Arrow keys and Enter, or a click, jump there;
      Esc closes it; "/" focuses it from anywhere on the console that is not a typing box. A student opens that
      student's full page, an activity opens (on Students if it is current, else Settings, teacherActivityOpenTab),
      a song fills the Songs page's own "Find a song" box, a page opens that page. It reads what the console already
      holds (allStudentsRaw, teacherClassConfig, CLASS_ACTIVITIES, TEACHER_NAV) and writes nothing anywhere.
   2. THE STUDENT SIDE PANEL. A student's name anywhere in the console but the Students roster (an activity's Students
      tab, Written answers, the Skills grid, Today) slides that student's page in from the right. It is the SAME
      renderer as the full page (renderTeacherStudentDetail(uid, host), teacher-students.js), drawn into the panel;
      the page underneath is not redrawn, so its list keeps its scroll. Esc or the X closes it, "Open full page"
      turns it into the Students page, another name replaces the student in it. Closed by every view change.
   Every student-written value (name, email, period) goes through escHtml/escAttr; no inline handlers.
   Loads after teacher-today.js; a console part, never in sw.js.
   ════════════════════════════════════════════════════════════════════ */

/* ── The find box ── */
const TEACHER_FIND_MAX={student:6, activity:6, song:5, page:5};
/* Pages that are no longer (or never were) a sidebar row, so the box still finds them. */
const TEACHER_FIND_EXTRA_PAGES=[['minutes','Practice minutes'],['spotcheck','Spot checks'],['reports','Problem reports'],['usage','What students use']];
let teacherFindItems=[];    // what the list shows now: { kind, label, sub, go }
let teacherFindSel=-1;
function teacherFindFold(s){ return String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase(); }
function teacherFindPages(){
  const out=[], seen=new Set();
  const add=(v,label,sec,group)=>{ const k=v+'|'+(sec||''); if(seen.has(k)) return; seen.add(k); out.push({v, label, sec:sec||'', group:group||''}); };
  TEACHER_NAV.forEach(g=>g.items.forEach(([v,label,sec])=>add(v, label, sec && v==='manage' ? sec : '', g.group)));
  TEACHER_FIND_EXTRA_PAGES.forEach(([v,label])=>add(v, label, '', 'Students'));
  return out;
}
function teacherFindGoPage(p){
  if(p.v==='manage' && p.sec) teacherManageOpen(p.sec); else setTeacherView(p.v);
}
function teacherFindStudents(q){
  const arch=(teacherClassConfig&&teacherClassConfig.archived)||{};
  const out=[];
  (allStudentsRaw||[]).forEach(s=>{
    if(!s || !s.uid || arch[s.uid] || (typeof teacherPmIsTeacher==='function' && teacherPmIsTeacher(s))) return;
    const name=s.name||s.email||s.uid.slice(0,8)+'…';
    if(!teacherFindFold(name+' '+(s.email||'')).includes(q)) return;
    const p=teacherStudentPeriod(s);
    out.push({kind:'student', label:name, sub:p ? (p==='CAS'?'CAS':'Period '+p) : 'no period yet', go:()=>openStudentDetail(s.uid), key:teacherFindFold(name)});
  });
  // Names that start with the words first, then the rest by name.
  return out.sort((x,y)=>(Number(y.key.startsWith(q))-Number(x.key.startsWith(q))) || x.key.localeCompare(y.key)).slice(0, TEACHER_FIND_MAX.student);
}
function teacherFindActivities(q, raw){
  if(!teacherClassConfigLoaded || !teacherClassConfig) return [];
  const cfg=teacherClassConfig, R=teacherActivityListModel(cfg).rows;
  const t=raw.trim().toLowerCase();
  const rows=Object.values(R).filter(r=>!r.deleted && (teacherActivityMatches(r, raw.trim()) || (/^ca-\d/.test(t) && r.id.toLowerCase().startsWith(t))));
  const num=/^#?\s*(\d+)$/.exec(raw.trim());
  rows.sort((x,y)=>(num ? Number(y.num===Number(num[1])||y.id==='ca-'+num[1]) - Number(x.num===Number(num[1])||x.id==='ca-'+num[1]) : 0)
    || Number(x.archived)-Number(y.archived) || ((y.num||0)-(x.num||0)) || String(y.id).localeCompare(String(x.id), undefined, {numeric:true}));
  return rows.slice(0, TEACHER_FIND_MAX.activity).map(r=>({kind:'activity', label:(r.isCheck?'Check':(r.num?'#'+r.num:'—'))+' · '+r.title,
    sub:(r.assigned ? teacherUnitName(r.unit) : 'Not assigned')+(r.archived?' · archived':'')+' · '+r.id, go:()=>openActivityDetail(r.id)}));
}
function teacherFindSongs(q){
  if(!teacherClassConfigLoaded || !teacherClassConfig) return [];
  const cfg=teacherClassConfig, out=[], seen=new Set();
  const nameOf=a=>teacherActivityTitle(a, cfg).split(' — ')[0];
  (window.CLASS_ACTIVITIES||[]).forEach(a=>{
    const lib=caIsLibraryCard(a, cfg.songLibrary||{}), mine=a.teacherOnly===true;
    if(!lib && !mine) return;
    const name=nameOf(a);
    if(!teacherFindFold(name).includes(q)) return;
    const k=(mine?'t|':'s|')+teacherFindFold(name);
    if(seen.has(k)) return; seen.add(k);
    out.push({kind:'song', label:name, sub:mine ? 'Teacher-only songs' : 'Songs page',
      go:()=>{ if(mine){ teacherViewSongId=a.id; setTeacherView('tsongs'); } else { const m=/^["“](.+?)["”]/.exec(name); teacherSongsFind=(m ? m[1] : name).slice(0,100); teacherSongsGenre='all'; setTeacherView('songs'); } }});
  });
  return out.slice(0, TEACHER_FIND_MAX.song);
}
function teacherFindPagesFor(q){
  return teacherFindPages().filter(p=>teacherFindFold(p.label+' '+p.group).includes(q)).slice(0, TEACHER_FIND_MAX.page)
    .map(p=>({kind:'page', label:p.label, sub:p.group, go:()=>teacherFindGoPage(p)}));
}
const TEACHER_FIND_HEADS={student:'Students', activity:'Activities', song:'Songs', page:'Pages'};
function teacherFindRun(raw){
  const q=teacherFindFold(raw).trim();
  // "#" or "-" alone has nothing to look for (every title contains the empty rest): a letter or a digit is needed.
  if(!q || !/[\p{L}\p{N}]/u.test(raw)) return [];
  const t=raw.trim().replace(/^#\s*/, '');
  return [].concat(teacherFindStudents(q), teacherFindActivities(q, raw), teacherFindSongs(q), teacherFindPagesFor(teacherFindFold(t) || q));
}
function teacherFindPaint(){
  const input=document.getElementById('t-find-input'), list=document.getElementById('t-find-list');
  if(!input || !list) return;
  const raw=input.value;
  teacherFindItems=teacherFindRun(raw);
  if(teacherFindSel>=teacherFindItems.length) teacherFindSel=teacherFindItems.length-1;
  if(teacherFindSel<0 && teacherFindItems.length) teacherFindSel=0;
  if(!raw.trim()){ teacherFindClose(); return; }
  let html='', last='';
  teacherFindItems.forEach((it,i)=>{
    if(it.kind!==last){ last=it.kind; html+=`<div class="t-find-head" role="presentation">${TEACHER_FIND_HEADS[it.kind]}</div>`; }
    html+=`<div class="t-find-item${i===teacherFindSel?' on':''}" role="option" id="t-find-opt-${i}" data-find-i="${i}" aria-selected="${i===teacherFindSel}"><span class="t-find-label">${escHtml(it.label)}</span><span class="t-find-sub">${escHtml(it.sub)}</span></div>`;
  });
  if(!html) html=`<div class="t-find-none" role="presentation">Nothing matches “${escHtml(raw.trim().slice(0, 40))}”.</div>`;
  list.innerHTML=html;
  list.hidden=false;
  input.setAttribute('aria-expanded','true');
  if(teacherFindSel>=0) input.setAttribute('aria-activedescendant','t-find-opt-'+teacherFindSel); else input.removeAttribute('aria-activedescendant');
}
function teacherFindClose(){
  const input=document.getElementById('t-find-input'), list=document.getElementById('t-find-list');
  if(list){ list.hidden=true; list.innerHTML=''; }
  if(input){ input.setAttribute('aria-expanded','false'); input.removeAttribute('aria-activedescendant'); }
  teacherFindItems=[]; teacherFindSel=-1;
}
function teacherFindOpen(){ const l=document.getElementById('t-find-list'); return !!(l && !l.hidden); }
function teacherFindMove(d){
  if(!teacherFindItems.length) return;
  teacherFindSel=(teacherFindSel+d+teacherFindItems.length)%teacherFindItems.length;
  teacherFindPaint();
  const on=document.querySelector('#t-find-list .t-find-item.on'); if(on && on.scrollIntoView) on.scrollIntoView({block:'nearest'});
}
// Jump to result i: the box empties and closes, the page opens.
function teacherFindGo(i){
  const it=teacherFindItems[i];
  if(!it) return;
  const input=document.getElementById('t-find-input');
  if(input){ input.value=''; input.blur(); }
  teacherFindClose();
  it.go();
}
function teacherFindKey(e){
  if(e.key==='ArrowDown'){ e.preventDefault(); if(!teacherFindOpen()) teacherFindPaint(); else teacherFindMove(1); }
  else if(e.key==='ArrowUp'){ e.preventDefault(); teacherFindMove(-1); }
  else if(e.key==='Enter'){ if(teacherFindOpen() && teacherFindSel>=0){ e.preventDefault(); teacherFindGo(teacherFindSel); } }
  else if(e.key==='Escape'){ if(teacherFindOpen() || e.target.value){ e.preventDefault(); e.stopPropagation(); e.target.value=''; teacherFindClose(); } else { e.stopPropagation(); e.target.blur(); } }   // Esc closes the innermost thing only: an empty box leaves the open panel alone
}
// Builds the box in the header, once. Teacher mode only (teacherBuildChrome).
function teacherFindBuild(){
  if(document.getElementById('t-find')) return;
  const anchor=document.getElementById('btn-translate');
  if(!anchor || !anchor.parentNode) return;
  anchor.insertAdjacentHTML('beforebegin',
    `<div class="t-find" id="t-find" role="search"><span class="t-find-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M20 20l-4.7-4.7"/></svg></span>`
    +`<input type="text" id="t-find-input" class="t-find-input" role="combobox" aria-expanded="false" aria-controls="t-find-list" aria-autocomplete="list" aria-label="Find a student, activity, song or page" placeholder="Find a student, activity, song, page" autocomplete="off" spellcheck="false" maxlength="80">`
    +`<div class="t-find-list" id="t-find-list" role="listbox" aria-label="Matches" hidden></div></div>`);
  const input=document.getElementById('t-find-input'), list=document.getElementById('t-find-list');
  input.addEventListener('input', ()=>{ teacherFindSel=-1; teacherFindPaint(); });
  input.addEventListener('focus', ()=>{ if(input.value.trim()) teacherFindPaint(); });
  input.addEventListener('keydown', teacherFindKey);
  // mousedown, not click: the input must keep focus until the jump has happened.
  list.addEventListener('mousedown', e=>{ const it=e.target.closest('[data-find-i]'); e.preventDefault(); if(it) teacherFindGo(Number(it.dataset.findI)); });
  document.addEventListener('mousedown', e=>{ if(teacherFindOpen() && !e.target.closest('#t-find')) teacherFindClose(); });
  // "/" from anywhere that is not a typing box, while the console is up.
  document.addEventListener('keydown', e=>{
    if(e.key!=='/' || e.ctrlKey || e.metaKey || e.altKey) return;
    const tg=e.target, tag=tg && tg.tagName;
    if(tag==='INPUT' || tag==='TEXTAREA' || tag==='SELECT' || (tg && tg.isContentEditable)) return;
    const app=document.getElementById('teacher-app');
    if(!app || app.style.display==='none') return;
    e.preventDefault(); input.focus(); input.select();
  });
}

/* ── The student side panel ── */
let teacherPanelUid=null;       // the student shown in the panel; null = closed
let teacherPanelOpener=null;    // the name that opened it, focused again on close
let teacherPanelKeyOn=false;
function teacherPanelEl(){ return document.getElementById('t-stupanel'); }
// Which name clicks open the panel: every one but the Students roster's own rows (that page IS the student list).
function teacherStudentPanelWanted(){ return !(teacherView==='students' && !studentDetailUid); }
function teacherPanelPaint(){
  const p=teacherPanelEl(), body=document.getElementById('t-stupanel-body');
  if(!p || !body || !teacherPanelUid) return;
  const y=body.dataset.uid===teacherPanelUid ? body.scrollTop : 0;
  // A repaint (the refresh, a Clear) replaces every control: the one with focus is found again by WHAT it is (its data
  // attributes, or its tag and words), never by its place among the others. A Clear that removes its own row must not hand
  // the focus to the next row's Clear; when the control is gone the panel itself keeps the focus.
  const act=document.activeElement, key=(act && body.contains(act) && body.dataset.uid===teacherPanelUid) ? teacherPanelFocusKey(act) : null;
  renderTeacherStudentDetail(teacherPanelUid, body);
  body.dataset.uid=teacherPanelUid;
  body.scrollTop=y;
  if(key){
    const again=teacherPanelFocusFind(body, key);
    if(again) again.focus({preventScroll:true});
    else p.focus({preventScroll:true});
  }
}
const TEACHER_PANEL_FOCUS_KEYS='button, a[href], input, select, textarea, summary, [tabindex]';
// What a control IS: its tag, its data-*, id and name attributes (data-state aside: a toggle keeps its identity); a control with
// none of those is told apart by its words.
function teacherPanelFocusKey(el){
  const at=[...el.attributes].filter(a=>(a.name.indexOf('data-')===0 && a.name!=='data-state') || a.name==='id' || a.name==='name').map(a=>a.name+'='+a.value).sort().join('&');
  return {tag:el.tagName, at, text: at ? '' : (el.textContent||'').trim()};
}
function teacherPanelFocusFind(body, key){
  return [...body.querySelectorAll(TEACHER_PANEL_FOCUS_KEYS)].find(el=>{ const k=teacherPanelFocusKey(el); return k.tag===key.tag && k.at===key.at && k.text===key.text; }) || null;
}
// A write or a refresh changed the numbers the panel shows: draw it again, keeping its place.
function teacherPanelRepaint(){
  const p=teacherPanelEl();
  if(teacherPanelUid && p && p.classList.contains('on')) teacherPanelPaint();
}
function teacherPanelKey(e){
  if(e.key!=='Escape' || !teacherPanelUid) return;
  if(teacherFindOpen && teacherFindOpen()) return;   // the find box's own Esc first
  e.preventDefault();
  teacherPanelClose();
}
function teacherOpenStudentPanel(uid, opener){
  const shell=document.getElementById('teacher-app');
  if(!shell || !uid) return;
  let p=teacherPanelEl();
  if(!p){
    shell.insertAdjacentHTML('beforeend',
      `<aside class="t-stupanel" id="t-stupanel" role="complementary" aria-label="Student details" tabindex="-1">`
      +`<div class="t-stupanel-bar"><button type="button" class="tg-seg-btn t-stupanel-full" data-stupanel-full>Open full page</button>`
      +`<button type="button" class="t-stupanel-x" data-stupanel-close aria-label="Close student panel" title="Close (Esc)">&#x2715;</button></div>`
      +`<div class="t-stupanel-body" id="t-stupanel-body"></div></aside>`);
    p=teacherPanelEl();
  }
  const wasOpen=p.classList.contains('on');
  // A name's cell: the link inside it is what takes focus back.
  if(!wasOpen) teacherPanelOpener=(opener && opener.querySelector && opener.querySelector('button')) || opener || null;
  teacherPanelUid=uid;
  teacherPanelPaint();
  // Not modal (the page behind stays usable, Tab walks on into it): a landmark named for the student, not a dialog.
  const who=(allStudentsRaw||[]).find(s=>s.uid===uid);
  p.setAttribute('aria-label', who ? 'Student details: '+(who.name||who.email||'student') : 'Student details');
  if(!wasOpen){
    // Painted off-screen first, then the class that slides it in.
    requestAnimationFrame(()=>{ p.classList.add('on'); const x=p.querySelector('[data-stupanel-close]'); if(x) x.focus({preventScroll:true}); });
  }
  if(!teacherPanelKeyOn){ document.addEventListener('keydown', teacherPanelKey); teacherPanelKeyOn=true; }
}
function teacherPanelClose(quiet){
  const p=teacherPanelEl();
  if(!p || !teacherPanelUid) return;
  p.classList.remove('on');
  const uid=teacherPanelUid;
  teacherPanelUid=null;
  if(teacherPanelKeyOn){ document.removeEventListener('keydown', teacherPanelKey); teacherPanelKeyOn=false; }
  let op=teacherPanelOpener; teacherPanelOpener=null;
  // The page under the panel repaints too, and that replaces the name that opened it: its twin for the same student (the
  // name BUTTON: a Skills-grid cell is a td that cannot take focus) takes the focus. A Clear can take the student off the
  // list the name was in (Today's "Students falling behind"): then the page's own heading takes it, never the page's end.
  if(!(op && document.contains(op))) op=document.querySelector('button[data-open-student][data-uid="'+(window.CSS&&CSS.escape ? CSS.escape(uid) : uid)+'"]');
  if(!(op && document.contains(op))) op=document.querySelector('#t-grid-container .tdy-h, #t-grid-container h1, #t-grid-container h2') || document.querySelector('.t-title');
  if(!quiet && op && op.focus){ if(op.tabIndex<0 && !op.hasAttribute('tabindex')) op.setAttribute('tabindex','-1'); op.focus({preventScroll:true}); }
  // Emptied once it has slid out, so no id on the student's page exists twice and no name is kept on screen.
  setTimeout(()=>{ if(!teacherPanelUid){ const b=document.getElementById('t-stupanel-body'); if(b){ b.innerHTML=''; delete b.dataset.uid; } } }, 260);
}
function teacherPanelFull(){
  const uid=teacherPanelUid;
  if(!uid) return;
  teacherPanelClose(true);
  openStudentDetail(uid);
}
