/* ── Songs view (Jonathan, 2026-10-20: "manage these songs from a different
   area of the teacher console instead of the class activities part") ──
   ONE LIST (Jonathan, 2026-12-13: "put all songs in one menu in teacher console too. the current songs console is very
   hard to navigate", "the file names make reading it hard", "make them both sortable by genre"): every song on the
   site, one row each, as the student Songs page lists it (songsAllSongs in app/explore.js merges by title and artist
   the same way, songsSongKey: teacherSongsRows). A row comes from up to three places:
     - a Play Along card on the Songs list (caIsLibraryCard with THIS console's songLibrary; Hidden, Archived and
       Deleted ones too, so they can come back). Each such card is its own row (two cards of one title show their part
       names), with its controls: Visible / Hidden (the same hiddenActivities flag the board writes), the pencil
       (rename), Preview, Copy link and Move to Class activities. Only these cards are managed here: they are on no
       board (caBoardOrder skips them);
     - a class card also on Songs (alsoOnSongs) or a Core song (core: true, not Focus; its Play Along is its
       highest-layer whole-song card): Preview and Copy link; the card is managed in Class activities;
     - a song in the module data that joins no card's row: none here since 2026-12-14. It is not on the students'
       Songs page any more (VIDEO-ONLY SONGS in app/explore.js); the button above the list, "Video-only songs (hidden
       from students)", opens the page that lists them (teacherSongsShowVideoOnly, below).
   Plain Song and Artist columns (no quotes, no ids, no file names) and a Genre (songGenreFor, SONG_GENRES in
   app/explore.js: the same genres as the Songs page). Done and Opened count the row's card. An archived or deleted
   card (from before this view existed) shows Restore.
   FAVORITES (Jonathan, 2026-12-13: "a favorites button for students to build a favorites menu of their own"): every
   row counts the students on the roster (archived ones left out, as everywhere here) who
   starred the song on their Songs page: progress/{uid}.songFavs, read by teacherFetchStudents through songFavsClean,
   keyed by the song's English title, or a built song's id (songsFavKeyOf in app/explore.js: the student page's own
   key). Two Songs-list cards of one song show the same count, a built song of a listed song's title and artist too
   (the page shows them as one song, under its key: teacherSongsRows); so does a card that is a link on a Core song's
   row (coreTile: the Watchtower Strum Pattern, which has no star of its own). A song of the same title by another
   artist is a song of its own, with its own count. Display only: nothing here writes it. */
/* SORT, GENRE AND FIND (Jonathan, 2026-12-10: "songs page should also be sortable better"; 2026-12-13 "sortable by
   genre"): the list sorts by song title (the default), artist, genre (SONG_GENRE_ORDER, then title), difficulty (Easy first, SONG_LEVELS), newest added
   (the "Added" date students see on the Songs page, songAddedOf, or SONG_ADDED_DEFAULT when a song has none), most
   opened (students, then opens), most favorited (students who starred it, 2026-12-13), or hidden first (Hidden,
   Archived and Deleted songs at the top). The sort is kept in
   this browser (TEACHER_SONGS_SORT_KEY); a stored value that is not a sort opens on Song title. The Genre drop-down
   keeps one genre (this tab only). "Find a song" keeps only the songs whose title, artist, genre, id or kind ("chord
   sheet", "practice card", both "song builder", "core") hold every word typed (accents and capitals
   ignored), for this tab only; typing repaints only the list, so the box keeps its focus. checks.mjs 1ch pins the
   eight orders, the default, the genre and the find. Display only: Visible / Hidden, rename and the moves write what
   they always wrote. */
const TEACHER_SONGS_SORTS = [['title', 'Song title'], ['artist', 'Artist'], ['genre', 'Genre'], ['level', 'Easiest first'], ['newest', 'Newest added'], ['opened', 'Most opens'], ['fav', 'Most favorited'], ['hidden', 'Hidden first']];
const TEACHER_SONGS_SORT_KEY = 'gc-teacher-songs-sort';
let teacherSongsSort = (() => { try{ const v = localStorage.getItem(TEACHER_SONGS_SORT_KEY); return TEACHER_SONGS_SORTS.some(x => x[0] === v) ? v : 'title'; }catch(e){ return 'title'; } })();
let teacherSongsFind = '';      // "Find a song": the words typed (this tab only)
let teacherSongsGenre = 'all';  // the Genre drop-down (this tab only)
let teacherSongsDrawn = null;   // what the last draw read: { cfg, songs, roster }
let teacherSongsModulesAsked = false;   // the module data (the module songs' rows) asked for once
/* VIDEO-ONLY SONGS (Jonathan, 2026-12-14: "Move them to a different page but hide it"). The module data's songs that
   join no card's row are not on the students' Songs page (app/explore.js) and not in this list. One button above the
   list opens their page in place of the list: the students' own page renderer (songsVideoOnlyHtml, which draws only
   for the teacher in the console), fed this view's rows with no card, so it lists exactly the songs this list leaves
   out. "Back to all songs" and the Songs item in the menu bring the list back (setTeacherView). Display only. */
let teacherSongsVideoOnly = false;
function teacherSongsFold(s){ return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
function renderTeacherSongs(){
  const box=document.getElementById('t-grid-container');
  /* EASIER TO GET AROUND (Jonathan, 2026-12-20: "make ux of songs page easier to navigate", "make it sortable by number
     of opens", "can we not count opens by my account"): the two long explanations fold shut under a line each, the
     sort / genre / find bar stays under the header while the list scrolls, every column head but Students sorts the
     list (the same sorts as the bar), Preview and Copy link share a line, "Most opened" sorts by opens, and the
     teacher's own account (teacherSongsIsMe) never counts as an opener. */
  const intro=`<details class="t-songs-about"><summary>About this page</summary><div class="t-songs-intro">Every song on the students&rsquo; Songs page, one row each, as they find it there. The songs with videos and no card to play along with are not on that page: <strong>Video-only songs</strong>, after Find a song, lists them. <strong>Visible / Hidden</strong>, the pencil and <strong>Move to activities</strong> work on the Play Along songs; Core songs and class songs are managed in Class activities. Under <strong>Students</strong>, &ldquo;opened&rdquo; counts clicks on the Songs page since Nov 1, 2026 (Core songs with no song-list card of their own since Dec 19, 2026): how many students, and how many times in all. Its last line, <strong>favorites</strong>, counts the students who starred the song on their Songs page. Opens by your own account (${escHtml(typeof TEACHER_EMAIL!=='undefined'?TEACHER_EMAIL:'the teacher')}) are not counted.</div></details>`;
  if(!box.querySelector('.t-songs')) box.innerHTML='<div class="t-loading">Loading…</div>';
  loadTeacherClassConfig().then(cfg=>{
    if(teacherView!=='songs') return;   // switched views mid-flight
    if(!cfg) return;                    // superseded by a newer read
    /* A failed read is {} (loadTeacherClassConfig's catch): every song would show Visible and the moved songs would
       swap places. Refuse to draw, as Games and the board do. */
    if(!teacherClassConfigReadOk){
      box.innerHTML='<div class="t-loading">Could not read the class settings — check your connection and reload. Nothing below would be accurate, so it isn\'t shown.</div>';
      return;
    }
    // Moving a song here or back changes the tree's counts.
    teacherPaintSideTree();
    const songs=(window.CLASS_ACTIVITIES||[]).filter(a=>caIsLibraryCard(a, cfg.songLibrary||{}));
    const roster=allStudentsRaw.filter(s=>!((cfg.archived||{})[s.uid]));
    teacherSongsDrawn={ cfg, songs, roster };
    const folds=()=>[...box.querySelectorAll('details.t-songs-about')], wasOpen=folds().map(d=>d.open);   // the two explanations stay as they were over the redraw
    box.innerHTML=teacherSongsVideoOnly ? teacherSongsVideoOnlyPageHtml()
      : intro+`<div data-tsongs-chords>${teacherSongsChordHtml(cfg)}</div>`+teacherSongsToolsHtml()+`<div data-tsongs-list>${teacherSongsListHtml()}</div>`;
    folds().forEach((d,i)=>{ if(wasOpen[i]) d.open=true; });
    // Opening the editor is a full re-render — put the cursor in the box.
    if(activityEditId){
      const inp=box.querySelector('.t-act-title-edit');
      if(inp){ inp.focus(); inp.select(); }
    }
    /* The module songs' rows need every module's data (the Songs page loads it the same way); the list is drawn again
       once it is in. Asked for once: a later draw has it. */
    if(!teacherSongsModulesAsked && typeof ensureAllModuleData==='function'){
      teacherSongsModulesAsked=true;
      ensureAllModuleData().then(()=>{ if(teacherView==='songs') teacherSongsListPaint(); }, ()=>{});
    }
  });
}
/* SONGS OPEN ON (Jonathan, 2026-12-12: "the teacher console could have a switch to turn on which of either full and
   power chords are default for all songs ... next year i can toggle it on to show power chords"). One class-wide
   switch, config/class.chordDefault ('full' | 'power'; absent reads as Full, the default): what every card with the
   Full chords / Power chords switch opens on until a student picks (caChordMode, app/activities.js, which reads this
   console's teacherClassConfig too, so the previews here follow at once, except a card this browser picked a version of
   under the current setting). A pick holds only under the setting it was made under: after a change, every card opens
   the new way until the student picks again (review R1-5). A card whose own data pins it to power chords
   keeps them (chordStart, SONGS OPEN ON in app/activities.js); the note names those cards, read from the data. A
   student page reads the setting when it loads config/class. Written only here, through teacherWriteConfig,
   cell-checked on its one cell like the Games switch; nothing else of the class settings or a student's progress. */
function teacherSongsChordHtml(cfg){
  const cur=cfg && cfg.chordDefault==='power' ? 'power' : 'full';
  const seg=(v,label)=>`<button type="button" class="tg-seg-btn${cur===v?' on':''}" data-set-chord-default data-state="${v}" aria-pressed="${cur===v}">${label}</button>`;
  const pinned=v=>(window.CLASS_ACTIVITIES||[]).filter(a=>a && a.chordStart===v && typeof caHasChordVersions==='function' && caHasChordVersions(a))
    .map(a=>teacherActivityTitle(a,cfg||{}).split(' — ')[0].replace(/^["“](.+?)["”](?:\s+-\s+.+)?$/,'$1')).sort((x,y)=>x.localeCompare(y));
  const own=['power','full'].map(v=>{ const p=pinned(v); return p.length ? ` ${p.length===1?'One song always opens':`${p.length} songs always open`} on ${v} chords, as ${p.length===1?'it was':'they were'} made: ${escHtml(p.join(', '))}.` : ''; }).join('');
  return `<div class="tg-class">`
    +`<div class="tg-class-lbl" id="t-songs-chords-lbl">Songs open on</div>`
    +`<div class="tg-seg" role="group" aria-labelledby="t-songs-chords-lbl">${seg('full','Full chords')}${seg('power','Power chords')}</div></div>`
    +`<details class="t-songs-about"><summary>How Songs open on works</summary><div class="tg-note">Every song card with a Full chords / Power chords switch, Core songs and Play Along songs, opens this way until a student picks one. A student&rsquo;s own pick lasts until you change this setting; then their cards open the new way until they pick again.${own} A student sees a change the next time they load the site or come back to its tab.</div></details>`;
}
async function teacherSetChordDefault(v){
  if(v!=='full' && v!=='power') return;
  const prev=teacherClassConfig.chordDefault;
  if((prev==='power'?'power':'full')===v) return;
  teacherClassConfig.chordDefault=v;
  teacherSongsChordPaint();   // shown now, as the Games switch does
  try{
    await teacherWriteConfig({chordDefault:v}, {chordDefault:prev});
  }catch(e){
    if(prev===undefined) delete teacherClassConfig.chordDefault; else teacherClassConfig.chordDefault=prev;
    teacherSongsChordPaint();
    teacherConfigSaveFailed(e, 'Could not save that change — check your connection and Firestore rules.');
  }
}
function teacherSongsChordPaint(){
  const blk=teacherView==='songs' ? document.querySelector('#t-grid-container [data-tsongs-chords]') : null;
  if(!blk) return;
  const open=!!blk.querySelector('details[open]');   // "How Songs open on works" stays open over the redraw
  blk.innerHTML=teacherSongsChordHtml(teacherClassConfig);
  const how=blk.querySelector('details');
  if(how) how.open=open;
}
function teacherSongsToolsHtml(){
  const btns=TEACHER_SONGS_SORTS.map(([k, label])=>`<button type="button" class="tg-seg-btn${k===teacherSongsSort?' on':''}" data-tsongs-sort="${k}" aria-pressed="${k===teacherSongsSort}">${label}</button>`).join('');
  const order=typeof SONG_GENRE_ORDER!=='undefined' ? SONG_GENRE_ORDER : [];
  const genres=`<label class="t-songs-genre">Genre <select data-tsongs-genre><option value="all"${teacherSongsGenre==='all'?' selected':''}>All genres</option>`
    +order.map(g=>`<option value="${g}"${teacherSongsGenre===g?' selected':''}>${escHtml(teacherSongsGenreName(g))}</option>`).join('')+`</select></label>`;
  return `<div class="t-songs-tools"><span class="t-songs-tools-lbl" id="t-songs-sort-lbl">Sort by</span><span role="group" aria-labelledby="t-songs-sort-lbl">${btns}</span>`
    +genres
    +`<label class="t-songs-find">Find a song <input type="search" data-tsongs-find value="${escAttr(teacherSongsFind)}" placeholder="title or artist" autocomplete="off" spellcheck="false"></label>`
    +`<span class="t-songs-vo-btn" data-tsongs-vo-slot>${teacherSongsVideoOnlyBtnHtml()}</span></div>`;
}
/* A genre's name, always in English here (the console is in English). */
function teacherSongsGenreName(g){
  const names={ rock:'Rock', pop:'Pop', latin:'Latin rock & pop', regional:'Regional Mexican', soul:'Soul & R&B', blues:'Blues', reggae:'Reggae', folk:'Folk & country', traditional:'Traditional & holiday', tv:'TV & film' };
  return names[g] || 'Other';
}
/* Every song, one row each (ONE LIST, above): { key, a, lib, also, core, sg, title, artist, name, part, genre, added }
   (and favSg / favA / favAk, whose stars the row counts: its song's module song, Play Along card and artist on the
   Songs page; a coreTile card, its host song's).
   A Play Along card on the Songs list is its own row; the module data's songs and the class cards on Songs join the
   row of the same SONG, or make their own. Same song is the Songs page's rule (songsAllSongs in app/explore.js): the
   same title, and the same artist or one of them with none; a module song takes a coded card of its title first
   (same artist, then any), then any row of the same song. So a built "Luna" by another band is its own row, never
   the Core Luna row (review R1-5). Rows of one song count one song's stars (review R2-1). */
function teacherSongsRows(cfg, songs){
  const short=a=>teacherActivityTitle(a,cfg).split(' — ')[0];
  const split=s=>{ const m=/^["“](.+?)["”](?:\s+-\s+(.+))?$/.exec(s); return m ? { title:m[1], artist:m[2]||'' } : { title:s, artist:'' }; };
  const keyOf=x=>typeof songsSongKey==='function' ? songsSongKey(x) : teacherSongsFold(x).replace(/[^a-z0-9]+/g,' ').trim();
  // A song: { tk, ak, key, sg, main, first, cards } (main: the card its Songs-page row opens; first: its first row here;
  // cards: its Songs-list cards, the class cards on Songs that are links on its row there included).
  const rows=[], met=[];
  let late=false;   // walking the cards the Songs page lists no row for (below): they hand no song an artist
  const same=(g,tk,ak)=>g.tk===tk && (!ak || !g.ak || ak===g.ak);
  const coded=g=>!g.sg && g.main && !isBuiltSongId(g.main.id);
  // The song a row joins, or a new one; a song's key is unique: the title, then title and artist when it is taken.
  const add=(r, g)=>{
    if(!g){
      let key=r.tk;
      for(let n=2; met.some(x=>x.key===key); n++) key=r.tk+' '+(r.ak && n===2 ? r.ak : n);
      g={ tk:r.tk, ak:r.ak, key, sg:r.sg, main:r.a, first:null, cards:[] };
      met.push(g);
    }else if(!g.ak && r.ak && !late) g.ak=r.ak;   // a song with no artist that meets one takes it (as the Songs page's row)
    if(!g.first) g.first=r;
    r.song=g; r.key=g.key; rows.push(r);
    if(r.a && !r.sg) g.cards.push(r.a);
  };
  const also=a=>typeof caIsAlsoOnSongs==='function' && caIsAlsoOnSongs(a) && !songs.includes(a);
  // A Songs-list card is a row of its own; a class card on Songs (alsoOnSongs) joins its song.
  const card=a=>{
    const s=short(a), p=split(s), tk=keyOf(p.title), ak=keyOf(p.artist), full=teacherActivityTitle(a,cfg);
    const g=met.find(x=>same(x,tk,ak));
    // Two Songs-list cards for one song show their part names (same rule as the Songs page).
    const part=!also(a) && songs.filter(b=>short(b)===s).length>1 && full.length>s.length ? full.slice(s.length).replace(/^\s*—\s*/,'') : '';
    /* A Hidden or Archived card (walked last, below) takes its song's row that has no card, a module song the Songs
       page shows with videos only, as the module song would take the card were it shown (a coded card: any artist):
       the row keeps its song (its key, its Core tag) and shows the card's opens, Done and Preview (review R4-3). */
    const bare=!onPage(a) && !a.coreTile && (g ? rows.find(r=>r.song===g && !r.a) : !isBuiltSongId(a.id) && rows.find(r=>!r.a && r.sg && r.song.tk===tk));
    if(bare){
      Object.assign(bare, { a, lib:!also(a), also:also(a), title:p.title, artist:p.artist||bare.artist, name:s, part, added:songAddedOf(a)||SONG_ADDED_DEFAULT });
      return;
    }
    if(also(a)){
      // A card of a song already here is a link on that song's row on the Songs page: no row of its own.
      if(g){ if(!g.ak && ak && !late) g.ak=ak; g.cards.push(a); return; }
      add({ tk, ak, a, lib:false, also:true, core:false, sg:null, title:p.title, artist:p.artist, name:s, part:'', added:songAddedOf(a)||SONG_ADDED_DEFAULT });
      return;
    }
    // A class card on Songs met first gives up its row here to a Songs-list card of its song that students see (a
    // Hidden one leaves it the row). On the Songs page it is the other way round: the class card met first opens the
    // song's row and this card is a link on it, so the row counts the class card's key (pickMain, below).
    const alone=g && onPage(a) && rows.find(r=>r.song===g && r.also);
    if(alone){ rows.splice(rows.indexOf(alone),1); if(g.first===alone) g.first=null; }
    add({ tk, ak, a, lib:true, also:false, core:false, sg:null, title:p.title, artist:p.artist, name:s, part, added:songAddedOf(a)||SONG_ADDED_DEFAULT }, g);
  };
  /* One walk in the site's order, the Songs page's (songsLibSongs walks CLASS_ACTIVITIES; review R3-3). The cards
     students see on the Songs page shape the songs first; the ones it lists no row for (Hidden, Archived, Deleted; a
     coreTile card) join after the module songs, below, so no module song meets a song they shaped or an artist they
     gave it (review R3-2): they join the songs as they stand (a card-less module-song row they take, review R4-3) or
     make songs of their own. */
  const walk=(window.CLASS_ACTIVITIES||[]).filter(a=>songs.includes(a) || also(a));
  songs.forEach(a=>{ if(!walk.includes(a)) walk.push(a); });
  const seen=a=>(cfg.hiddenActivities||{})[a.id]!==true && !teacherActivityRetired(a.id,cfg);
  const onPage=a=>seen(a) && !a.coreTile;
  walk.filter(onPage).forEach(card);
  /* The card a song's Songs-page row opens (songsLibSongs, songsAllSongs): its first card in the site's order that
     students can see (not Hidden, Archived or Deleted; never a coreTile card, a link on its Core song's row), the
     first with a practice card among those of that card's name. A built song is keyed by its id, so a built song
     and a coded card of one song count the stars of the one the page opens. */
  const at=new Map((window.CLASS_ACTIVITIES||[]).map((a,i)=>[a, i]));
  const pickMain=g=>{
    const own=g.cards.filter(a=>!a.coreTile), list=(own.some(seen) ? own.filter(seen) : own).sort((x,y)=>(at.get(x)??1e9)-(at.get(y)??1e9));
    if(list.length) g.main=list.find(a=>a.card && short(a)===short(list[0])) || list[0];
  };
  met.forEach(pickMain);
  if(typeof songsTakeModuleSongs==='function'){
    songsTakeModuleSongs();
    songsModuleEntries.forEach(({ song:sg })=>{
      const nm=String(sg.name||''), cut=nm.indexOf(' — ');
      const title=(cut>0 ? nm.slice(0,cut) : nm).replace(/^["“”]+|["“”]+$/g,''), artist=cut>0 ? nm.slice(cut+3) : '';
      const tk=keyOf(title), ak=keyOf(artist), core=sg.core===true && sg.type!=='Focus';
      /* A Core song's Play Along: its highest-layer whole-song card that is not archived, deleted or Hidden (the Songs
         page's songsCoreBestCard, read with this console's settings; Who lists are per student, so not read here). */
      const slug=core && typeof songJourneySlug==='function' ? songJourneySlug(sg) : '';
      const main=slug ? (window.CLASS_ACTIVITIES||[]).filter(a=>a.view==='card' && a.card && a.card.wholeSong && a.journey===slug && !teacherActivityRetired(a.id,cfg) && (cfg.hiddenActivities||{})[a.id]!==true)
        .sort((x,y)=>(Number(y.journeyLayer)||0)-(Number(x.journeyLayer)||0))[0] || null : null;
      const g=met.find(x=>coded(x) && same(x,tk,ak)) || met.find(x=>coded(x) && x.tk===tk) || met.find(x=>same(x,tk,ak));
      if(g){
        if(g.sg) return;   // a second module song of the same song: the first one met keeps the row
        g.sg=sg;
        /* The Songs page's row opens the Core song's best card: when the row met is another card's (a built song by
           the Core song's own artist), that card stays a plain Songs-list row, and the best card is the Core row. */
        const have=main && main!==g.main ? rows.find(r=>r.a===main) : g.first;
        if(main && main!==g.main) g.main=main;
        if(!have){ add({ tk, ak, a:main, lib:false, also:false, core, sg, title, artist, name:title, part:'', added:songAddedOf(sg)||SONG_ADDED_DEFAULT }, g); return; }
        have.sg=sg; have.core=core;
        if(!have.artist) have.artist=artist;
        if(!g.ak) g.ak=ak;
        return;
      }
      add({ tk, ak, a:main, lib:false, also:false, core, sg, title, artist, name:title, part:'', added:songAddedOf(sg)||SONG_ADDED_DEFAULT });
    });
  }
  // A song only such cards make (no card students see, no module song) opens the first of them, as before.
  const shaped=met.length;
  late=true;
  walk.filter(a=>!onPage(a)).forEach(card);
  met.slice(shaped).forEach(pickMain);
  /* Every row counts its song's stars: the key of the song's row on the Songs page (songsFavKeyOf), its artist the
     song's (ak: the Songs page row's merged artistEn, folded; review R4-5). */
  rows.forEach(r=>{ r.favSg=r.song.sg; r.favA=r.song.main; r.favAk=r.song.ak; });
  rows.forEach(r=>{ r.genre=typeof songGenreFor==='function' ? songGenreFor(r.title, r.sg) : 'other'; r.level=typeof songLevelFor==='function' ? songLevelFor(r.title, r.sg) : ''; });
  /* A card that is a link on a Core song's row on the Songs page (coreTile: the Watchtower Strum Pattern) takes that
     song's genre, and its favorites: it has no star of its own there, so it counts the song's (favSg and favA: the
     key's artist comes from the card the song's row opens, review R3-4; FAVORITES). */
  rows.forEach(r=>{ if(r.a && r.a.coreTile){ const host=rows.find(x=>x.sg && typeof songJourneySlug==='function' && songJourneySlug(x.sg)===r.a.coreTile); if(host){ r.genre=host.genre; r.level=host.level; r.favSg=host.sg; r.favA=host.favA; r.favAk=host.favAk; } } });
  return rows;
}
/* The list under the tools: the songs the genre and the find keep, in the chosen order, and a count line. */
/* The teacher's own account (the signed-in uid, or the teacher address on a progress doc): its Songs-page clicks are
   not counted as opens (Jonathan, 2026-12-20). Display only. */
function teacherSongsIsMe(st){
  if(!st) return false;
  const me=(typeof currentUser!=='undefined' && currentUser && currentUser.uid) || '';
  if(me && st.uid===me) return true;
  const t=typeof TEACHER_EMAIL!=='undefined' ? String(TEACHER_EMAIL).toLowerCase() : '';
  return !!t && String(st.email||'').trim().toLowerCase()===t;
}
function teacherSongsListHtml(){
  const d=teacherSongsDrawn;
  if(!d) return '';
  const { cfg, songs, roster }=d;
  const hidden=cfg.hiddenActivities||{};
  const order=typeof SONG_GENRE_ORDER!=='undefined' ? SONG_GENRE_ORDER : [];
  // Only the songs with a card: the others are on the Video-only songs page (VIDEO-ONLY SONGS, above).
  const info=teacherSongsRows(cfg, songs).filter(r=>r.a).map(r=>{
    const a=r.a;
    const openers=a ? roster.filter(s=>!teacherSongsIsMe(s) && ((s.songOpens||{})[a.id]||0)>0) : [];
    // Favorites: the students who starred this song (FAVORITES, above), by the student page's own key.
    const favKey=typeof songsFavKeyOf==='function' ? songsFavKeyOf(r.favSg, r.favA, r.favAk) : '';
    const favs=favKey ? roster.filter(s=>(s.songFavs||{})[favKey]===true).length : 0;
    return { ...r, favs, off:(r.lib && (hidden[a.id]===true||teacherActivityRetired(a.id,cfg)))?1:0, openers:openers.length,
      opens:openers.reduce((n,s)=>n+s.songOpens[a.id],0),
      kind:[isBuiltSongId(a.id)?(a.view==='quick'?'chord sheet song builder':'practice card song builder'):'', r.core?'core':''].join(' ') };
  });
  const col=(x,y)=>teacherSongsFold(x).localeCompare(teacherSongsFold(y));
  const byTitle=(x,y)=>col(x.title,y.title)||col(x.part,y.part)||col(x.name,y.name);
  const gi=g=>{ const i=order.indexOf(g); return i<0 ? order.length : i; };
  const li=l=>{ const i=['easy','medium','hard'].indexOf(l); return i<0 ? 3 : i; };
  const sorts={
    title: byTitle,
    artist: (x,y)=>(!x.artist-!y.artist)||col(x.artist,y.artist)||byTitle(x,y),
    genre: (x,y)=>(gi(x.genre)-gi(y.genre))||byTitle(x,y),
    level: (x,y)=>(li(x.level)-li(y.level))||byTitle(x,y),   // Easy first; no level last
    newest: (x,y)=>(x.added<y.added?1:x.added>y.added?-1:0)||byTitle(x,y),
    opened: (x,y)=>(y.opens-x.opens)||(y.openers-x.openers)||byTitle(x,y),   // the number of opens, then students (2026-12-20)
    fav: (x,y)=>(y.favs-x.favs)||byTitle(x,y),
    hidden: (x,y)=>(y.off-x.off)||byTitle(x,y),
  };
  info.sort(sorts[teacherSongsSort]||byTitle);
  const words=teacherSongsFold(teacherSongsFind).split(/\s+/).filter(Boolean);
  const genre=order.includes(teacherSongsGenre) ? teacherSongsGenre : 'all';
  const shown=info.filter(s=>{
    if(genre!=='all' && s.genre!==genre) return false;
    if(!words.length) return true;
    const hay=teacherSongsFold([s.name, s.title, s.part, s.artist, teacherSongsGenreName(s.genre), s.level, s.a?s.a.id:'', s.kind].join(' '));
    return words.every(w=>hay.includes(w));
  });
  const count=`<div class="tg-note" role="status">${shown.length===info.length ? `${info.length} songs` : `${shown.length} of ${info.length} songs match.`}</div>`;
  /* A column head that sorts: the bar's sort of that column (the bar shows which is on, aria-sort says it here). */
  const th=(label, k)=>{ const on=teacherSongsSort===k;
    return `<th${on?' aria-sort="'+(k==='newest'||k==='opened'?'descending':'ascending')+'"':''}><button type="button" class="t-songs-th${on?' on':''}" data-tsongs-sort="${k}" title="Sort by ${escAttr(label.toLowerCase())}">${label}<span class="t-songs-th-arrow" aria-hidden="true">${on?(k==='newest'||k==='opened'?'&darr;':'&uarr;'):''}</span></button></th>`; };
  return count+`<div class="tg-grid-wrap t-songs"><table class="tg-table t-songs-table"><thead><tr>${th('Song','title')}${th('Artist','artist')}${th('Genre','genre')}${th('Difficulty','level')}${th('On the Songs page','hidden')}${th('Added','newest')}<th>Students</th><th><span class="sr-only">Open</span></th></tr></thead>`
    +`<tbody>${shown.map(s=>teacherSongsRowHtml(s, d)).join('')}</tbody></table></div>`;
}
/* "Dec 10, 2026": the date a song was added, as the row shows it. */
function teacherSongsDay(iso){
  const p=/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso||'');
  if(!p) return '';
  return ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+p[2]-1]+' '+(+p[3])+', '+p[1];
}
function teacherSongsRowHtml(s, d){
  const { a }=s, { cfg, roster }=d;
  const rowId=a ? a.id : 'song:'+s.key;
  const lib=s.lib;
  const retired=lib && teacherActivityRetired(a.id,cfg);
  const isHidden=lib && (cfg.hiddenActivities||{})[a.id]===true;
  // Rename: the box holds the name the Songs page shows; the rest of the card title (" — Play Along") rides along on
  // data-suffix so the card keeps it. Same activityTitles rename as the Class activities board.
  if(lib && activityEditId===a.id){
    const full=teacherActivityTitle(a,cfg);
    const suffix=full.slice(s.name.length);
    const renamed=teacherActivityRenamed(a,cfg);
    return `<tr class="t-songs-row" data-tsongs-row="${escAttr(rowId)}"><td colspan="8">`
      +`<span class="t-act-title-lbl">rename</span>`
      +`<input type="text" class="t-act-title-edit" data-id="${escAttr(a.id)}" data-suffix="${escAttr(suffix)}" value="${escAttr(s.name)}" maxlength="100" spellcheck="false" aria-label="Rename ${escAttr(s.title)}">`
      +`<span class="t-act-title-hint">Students see this name right away, on the Songs page and on the card, in both languages. Write it as "Song title" - Artist.${renamed?` Was: ${escHtml(a.title.split(' — ')[0])}`:''}</span>`
      +`<div style="margin-top:7px;display:flex;gap:6px;flex-wrap:wrap">`
      +`<button class="tg-seg-btn on" data-rename-save data-id="${escAttr(a.id)}">Save</button>`
      +`<button class="tg-seg-btn" data-rename-cancel>Cancel</button>`
      +(renamed?`<button class="tg-seg-btn" data-rename-reset data-id="${escAttr(a.id)}">Undo rename</button>`:'')
      +`</div></td></tr>`;
  }
  const tags=(s.core?'<span class="t-songs-tag">Core</span>':'')
    +(a && isBuiltSongId(a.id) ? (a.view==='quick' ? `<span class="t-songs-tag" title="Made in the Song builder: students get the chords over the words">Chord sheet</span>` : `<span class="t-songs-tag" title="Made in the Song builder: students get a practice card that plays along">Practice card</span>`) : '');
  const song=`<span class="t-songs-name">${escHtml(s.title)}</span>${s.part?` <span class="t-songs-part">${escHtml(s.part)}</span>`:''}${tags}`
    +(lib?` <button class="t-act-pencil" data-rename-activity data-id="${escAttr(a.id)}" title="Rename this song" aria-label="Rename ${escAttr(s.title)}">&#x270E;</button>`:'');
  const place=lib
    ? (retired
      ? `<span class="t-songs-off">${teacherActivityDeleted(a.id,cfg)?'Deleted':'Archived'}</span> <button class="tg-seg-btn" data-set-activity-archived data-id="${escAttr(a.id)}" data-state="restore">Restore</button>`
      : `<div class="tg-seg">`
        +`<button class="tg-seg-btn ${!isHidden?'on':''}" data-set-activity-hidden data-id="${escAttr(a.id)}" data-state="show" title="On every student's Songs page">Visible</button>`
        +`<button class="tg-seg-btn ${isHidden?'on':''}" data-set-activity-hidden data-id="${escAttr(a.id)}" data-state="hide" title="Off the Songs page for everyone">Hidden</button></div>`)
    : `<span class="t-songs-off">${s.core ? 'Core song' : s.also ? 'Class activity too' : 'Class activity'}</span>`;
  const done=a ? roster.filter(st=>(st.classActivities||{})[a.id]===true).length : 0;
  // Popularity (songsLibraryOpen): students who opened the card from the Songs page, and the total opens. Only clicks
  // since 2026-11-01 count (a Core row whose card is not a library card: since 2026-12-19, when it started counting). No numbers while the roster is missing (loading, or the note above says it did not load).
  const popTxt=`${s.openers} opened, ${s.opens} ${s.opens===1?'time':'times'}`;
  /* Favorites (FAVORITES, above): a third line under Students while the roster is in, on every row. A line, not a
     column: the table fits 1366 beside the menu with its buttons. */
  const favLine=roster.length ? `<span class="t-songs-fav${s.favs?' on':''}" title="Students who starred this song on their Songs page">${s.favs} ${s.favs===1?'favorite':'favorites'}</span>` : '';
  const students=(!a ? '' : roster.length
    ? `<span class="t-songs-done">${done} of ${roster.length} done</span><span class="t-songs-pop" title="Students who opened this song from the Songs page, and how many times in all (since ${s.core && !lib?'Dec 19':'Nov 1'}, 2026; your own account left out)">${popTxt}</span>`
    : (teacherRosterMissing() ? '' : '<span class="t-songs-done">No student data yet</span>'))+favLine;
  const acts=!a ? '' : `<button class="tg-seg-btn" data-open-activity data-id="${escAttr(a.id)}" data-open-tab="preview" title="Open the card as a student sees it">Preview</button>`
    +`<button class="tg-seg-btn" data-copy-activity-link data-id="${escAttr(a.id)}">Copy link</button>`
    /* A built song (an 'sb-' id, Manage → Built songs) stays on the Songs page: no move. */
    +(lib && !isBuiltSongId(a.id) ? `<br><button class="tg-seg-btn" data-set-song-place data-id="${escAttr(a.id)}" data-state="activities" title="Move to Class activities: take this off the Songs page and put it back on the Class activities board, in its old slot if it had one, otherwise in Built">Move to activities</button>` : '');
  return `<tr class="t-songs-row${(isHidden||retired)?' t-board-dim':''}" data-tsongs-row="${escAttr(rowId)}">`
    +`<td class="t-songs-c-song">${song}</td><td>${escHtml(s.artist)}</td><td class="t-songs-c-genre">${escHtml(teacherSongsGenreName(s.genre))}</td>`
    +`<td>${s.level ? `<span class="sh-level sh-level-${s.level}">${s.level[0].toUpperCase()+s.level.slice(1)}</span>` : ''}</td>`
    +`<td>${place}</td><td class="t-songs-added" title="The date students see under Added on the Songs page">${escHtml(teacherSongsDay(s.added))}</td>`
    +`<td class="t-songs-c-stu">${students}</td>`
    +`<td class="t-songs-c-acts">${acts}</td></tr>`;
}
/* Only the list is drawn again (sort, genre, find), so the tools keep their focus. The Video-only songs button's count
   and that page are drawn again with it (the module data comes in after the first draw). */
function teacherSongsListPaint(){
  const list=document.querySelector('#t-grid-container [data-tsongs-list]');
  if(list) list.innerHTML=teacherSongsListHtml();
  const vo=document.querySelector('#t-grid-container [data-tsongs-vo-slot]');
  if(vo) vo.innerHTML=teacherSongsVideoOnly ? teacherSongsVideoOnlyBodyHtml() : teacherSongsVideoOnlyBtnHtml();
}
/* The rows of this view with no card: the songs the students' Songs page leaves out (VIDEO-ONLY SONGS, above). */
function teacherSongsVideoOnlyRows(){
  const d=teacherSongsDrawn;
  return d ? teacherSongsRows(d.cfg, d.songs).filter(r=>!r.a) : [];
}
function teacherSongsVideoOnlyBtnHtml(){
  const n=teacherSongsVideoOnlyRows().length;
  return `<button type="button" class="tg-seg-btn" data-tsongs-videoonly="open" title="The songs with videos and no card to play along with. Students do not see them.">Video-only songs (hidden from students): ${n}</button>`;
}
function teacherSongsVideoOnlyBodyHtml(){
  const rows=teacherSongsVideoOnlyRows().map(r=>({ title:r.title, artist:r.artist, genre:r.genre, level:r.level, sg:r.sg }));
  return typeof songsVideoOnlyHtml==='function' ? songsVideoOnlyHtml(rows) : '';
}
function teacherSongsVideoOnlyPageHtml(){
  return `<div class="t-songs-vo"><div class="t-songs-vo-back"><button type="button" class="tg-seg-btn" data-tsongs-videoonly="close">&larr; Back to all songs</button></div>`
    +`<div data-tsongs-vo-slot>${teacherSongsVideoOnlyBodyHtml()}</div></div>`;
}
/* The button and "Back to all songs": the whole view is drawn again (the list, or the page). */
function teacherSongsShowVideoOnly(on){
  if(teacherView!=='songs') return;
  teacherSongsVideoOnly=!!on;
  renderTeacherSongs();
  const back=document.querySelector(on ? '#t-grid-container [data-tsongs-videoonly="close"]' : '#t-grid-container [data-tsongs-videoonly="open"]');
  if(back) back.focus();
}
/* A sort button: kept in this browser; the buttons change state in place and only the list is drawn again. */
function teacherSongsSetSort(k){
  if(teacherView!=='songs' || !TEACHER_SONGS_SORTS.some(x=>x[0]===k)) return;
  teacherSongsSort=k;
  try{ localStorage.setItem(TEACHER_SONGS_SORT_KEY, k); }catch(e){}
  const box=document.getElementById('t-grid-container');
  if(!box) return;
  // The bar's buttons change in place; a column head's button is drawn again with the list, and keeps the focus.
  const fromHead=!!(document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('t-songs-th'));
  box.querySelectorAll('.t-songs-tools [data-tsongs-sort]').forEach(b=>{ const on=b.dataset.tsongsSort===k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  const list=box.querySelector('[data-tsongs-list]');
  if(list) list.innerHTML=teacherSongsListHtml();
  /* The bar stays on screen while the list scrolls: a sort pressed far down starts the new order at its top. */
  const bar=box.querySelector('.t-songs-tools');
  if(list && bar && list.getBoundingClientRect){
    const over=bar.getBoundingClientRect().bottom-list.getBoundingClientRect().top;
    if(over>1) list.style.scrollMarginTop=(bar.getBoundingClientRect().bottom)+'px', list.scrollIntoView({block:'start'});
  }
  if(fromHead && list && list.querySelector){ const h=list.querySelector('.t-songs-th[data-tsongs-sort="'+k+'"]'); if(h) h.focus(); }
}
/* The Genre drop-down (this tab only). */
function teacherSongsSetGenre(g){
  if(teacherView!=='songs') return;
  teacherSongsGenre=(typeof SONG_GENRE_ORDER!=='undefined' && SONG_GENRE_ORDER.includes(g)) ? g : 'all';
  teacherSongsListPaint();
}
/* "Find a song": only the list is drawn again, so the box keeps its focus and what is typed. */
function teacherSongsFindInput(inp){
  if(teacherView!=='songs') return;
  teacherSongsFind=String(inp.value||'').slice(0,100);
  teacherSongsListPaint();
}
/* ── Teacher view songs (Jonathan, 2026-10-22: "make it only visible to
   me … add a teacher console page 'teacher view songs' and put it on there
   so I can pull it up for the whole class. add a button to assign it to the
   whole class from there as an option"; later the same day: "i'd like to be
   able to move a song to class activities instead of to the songs page") ──
   Every `teacherOnly: true` card (caIsTeacherSong in app.js), played right
   here for the projector: the real practice card from caCardBodyHtml (the
   one body renderer the student card and the Class activities preview
   share), so the room sees exactly what a student would. Ticks here save
   nothing. One song on screen at a time; a row of buttons above it picks
   which when there is more than one.

   "Move to Class activities" writes config/class.classSongs[id] = true,
   which puts the card on the Class activities board (in Built, or its old
   slot) as an ordinary activity — Jonathan assigns and dates it there;
   "Teacher only" deletes the row. A moved card stays listed here, so it can
   still be played for the room and moved back. The share row repaints on
   its own, so the song keeps playing while you click it. */
let teacherViewSongId=null;
function teacherViewSongs(){ return (window.CLASS_ACTIVITIES||[]).filter(a=>a.teacherOnly===true); }
function teacherViewSongShareHtml(a, cfg){
  const shared=((cfg&&cfg.classSongs)||{})[a.id]===true;
  return `<div class="tg-seg">`
    +`<button class="tg-seg-btn ${!shared?'on':''}" data-tvs-share data-id="${escAttr(a.id)}" data-state="teacher" title="Only on this tab. Students do not see it.">Teacher only</button>`
    +`<button class="tg-seg-btn ${shared?'on':''}" data-tvs-share data-id="${escAttr(a.id)}" data-state="class" title="Put it on the Class activities board, where you assign it to a module and date it like any activity">Move to Class activities</button></div>`
    +`<span class="t-songs-off" style="margin-left:10px">${shared?'On the Class activities board. Students see it once you assign it to a module and its date arrives.':'Students do not see this song.'}</span>`;
}
function renderTeacherViewSongs(){
  const box=document.getElementById('t-grid-container');
  const songs=teacherViewSongs();
  if(!songs.length){ box.innerHTML='<div class="t-loading">No teacher-only songs yet. A card with <code>teacherOnly: true</code> shows up here.</div>'; return; }
  if(!songs.some(a=>a.id===teacherViewSongId)) teacherViewSongId=songs[0].id;
  if(!box.querySelector('[data-tvs]')) box.innerHTML='<div class="t-loading">Loading…</div>';
  loadTeacherClassConfig().then(cfg=>{
    if(teacherView!=='tsongs') return;   // switched views mid-flight
    if(!cfg) return;                     // superseded by a newer read
    const raw=songs.find(a=>a.id===teacherViewSongId);
    /* A failed read is {}: every song would show "Teacher only" with its two buttons worked out from nothing. A card
       already up keeps playing; only its share row says so. */
    if(!teacherClassConfigReadOk){
      const line='<div class="t-loading">Could not read the class settings — check your connection and reload. Nothing below would be accurate, so it isn\'t shown.</div>';
      const up=box.querySelector('[data-tvs]'), ctl=up && up.dataset.tvs===raw.id && box.querySelector('[data-tvs-ctl]');
      if(ctl) ctl.innerHTML=line; else box.innerHTML=line;
      return;
    }
    // Sharing a teacher-only song moves it on or off the board: the tree's counts follow.
    teacherPaintSideTree();
    const a=typeof caView==='function'?caView(raw):raw;
    const picker=songs.length>1
      ? `<div class="tg-seg" style="margin-bottom:12px">${songs.map(x=>`<button class="tg-seg-btn ${x.id===raw.id?'on':''}" data-tvs-pick data-id="${escAttr(x.id)}">${escHtml(teacherActivityTitle(x,cfg))}</button>`).join('')}</div>`
      : '';
    // Same card already up (a config re-read): leave it, so the song keeps
    // playing; only the share row is repainted.
    const cur=box.querySelector('[data-tvs]');
    if(cur && cur.dataset.tvs===raw.id){
      const ctl=box.querySelector('[data-tvs-ctl]');
      if(ctl) ctl.innerHTML=teacherViewSongShareHtml(raw, cfg);
      return;
    }
    if(typeof stopCardAudio==='function') stopCardAudio();
    box.innerHTML=`<div data-tvs="${escAttr(raw.id)}">`
      +`<div class="t-songs-intro">Songs only you can see, to play for the whole class. Students see one only after you move it to Class activities and assign it there.</div>`
      +picker
      +`<div class="stu-section-head" role="heading" aria-level="3" style="margin-top:0">${escHtml(teacherActivityTitle(raw,cfg))} <span style="opacity:.55;font-size:.72em">(${escHtml(raw.id)})</span></div>`
      +`<div data-tvs-ctl style="display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:0 2px 14px">${teacherViewSongShareHtml(raw, cfg)}</div>`
      +(a.intro?`<div class="coach-tip" style="margin:0 2px 16px">${escHtml(a.intro)}</div>`:'')
      +caCardBodyHtml(a,{preview:true})
      +`</div>`;
  });
}
function teacherViewSongPick(id){
  if(id===teacherViewSongId) return;
  teacherViewSongId=id;
  renderTeacherViewSongs();
}
/* Move a teacher-only card to Class activities, or take it back —
   config/class.classSongs, id -> true; "Teacher only" deletes the row.
   Nothing else is touched: a board slot, date, Hidden and Who all stay, so
   a card moved back and forth lands where it was.
   Cell-checked on that one row, like teacherSetSongPlace. Students'
   progress is never written. */
async function teacherSetClassSong(id, on){
  const a=(window.CLASS_ACTIVITIES||[]).find(x=>x.id===id);
  if(!a || a.teacherOnly!==true) return;
  if(!teacherClassConfig.classSongs) teacherClassConfig.classSongs={};
  const map=teacherClassConfig.classSongs;
  const had=Object.prototype.hasOwnProperty.call(map, id);
  const prev=map[id];
  if((prev===true)===on) return;
  if(on) map[id]=true; else delete map[id];
  const ctl=document.querySelector('[data-tvs-ctl]');
  if(ctl) ctl.innerHTML=teacherViewSongShareHtml(a, teacherClassConfig);   // shown now
  if(teacherView==='activities') renderTeacherActivities({cached:true});   // shown now — see teacherSetActivityHidden
  try{
    await ensureDb();
    const fv=firebase.firestore.FieldValue;
    await teacherWriteConfig({classSongs:{[id]: on ? true : fv.delete()}}, {['classSongs.'+id]: had?prev:undefined});
  }catch(e){
    if(had) map[id]=prev; else delete map[id];
    teacherConfigSaveFailed(e, 'Could not move that song — check your connection and Firestore rules.');
  }
  if(teacherView==='tsongs') renderTeacherViewSongs();
  else if(teacherView==='activities') renderTeacherActivities();
}
/* Move a song (caIsSongCard in app.js) between Class activities and the
   Songs page — config/class.songLibrary, id -> true (Songs) / false (Class
   activities). Matching the card's own `library` field clears the row, so
   the doc only holds real moves. Cell-checked on that one row. Nothing else
   is touched: the board slot, date, Hidden and Who all stay, so a song
   moved back lands where it was. Students' progress is never written. */
async function teacherSetSongPlace(id, where){
  const a=(window.CLASS_ACTIVITIES||[]).find(x=>x.id===id);
  if(!a || !caIsSongCard(a) || isBuiltSongId(a.id)) return;   // a built song never moves (it stays on the Songs page)
  const toSongs = where==='songs';
  if(!teacherClassConfig.songLibrary) teacherClassConfig.songLibrary={};
  const map=teacherClassConfig.songLibrary;
  const had=Object.prototype.hasOwnProperty.call(map, id);
  const prev=map[id];
  const clear = toSongs===(a.library===true);
  if(clear) delete map[id]; else map[id]=toSongs;
  if(teacherView==='activities') renderTeacherActivities({cached:true});   // shown now — see teacherSetActivityHidden
  try{
    await ensureDb();
    const fv=firebase.firestore.FieldValue;
    await teacherWriteConfig({songLibrary:{[id]: clear ? fv.delete() : toSongs}}, {['songLibrary.'+id]: had?prev:undefined});
  }catch(e){
    if(had) map[id]=prev; else delete map[id];
    teacherConfigSaveFailed(e, 'Could not move that song — check your connection and Firestore rules.');
  }
  if(teacherView==='activities') renderTeacherActivities();
  else if(teacherView==='songs') renderTeacherSongs();
}
/* Delete = archive, plus wipe every console setting this activity has. The
   wipe is the whole point of having a second button: it is what makes a
   restored activity start over (undated, so invisible until it is published
   again) rather than snap back onto In-Class Activities the moment the flag comes off.

   Confirmed first, because unlike Archive it throws away work — a release
   date, a rename, a place on the board, a set of per-student gate clears.
   Deliberately NOT touching students' progress docs: the teacher has no
   write there (firestore.rules), and a completion record is grade data. */
async function teacherDeleteActivity(id){
  const cfg = teacherClassConfig;
  const a = (window.CLASS_ACTIVITIES||[]).find(x=>x.id===id);
  const shown = a ? teacherActivityTitle(a,cfg) : id;
  if(!window.confirm(
    'Delete \u201c'+shown+'\u201d?\n\n'
    +'Students stop seeing it, and its release date, rename, place on the board and per-student gate clears are all cleared.\n\n'
    +'You can bring it back from the Built column\u2019s \u201cArchived / deleted\u201d list, but it comes back blank \u2014 unplaced and undated, so you would assign and publish it again from scratch.\n\n'
    +'What stays either way: the activity itself (it ships in the site\u2019s code, so only a code update really removes it) and every student\u2019s record of having finished it.\n\n'
    +'To tuck it away and keep its settings, cancel and use Archive instead.')) return;
  // activityBoard is in the list because Delete un-places the card as well:
  // a restored one comes back in Built, blank, to be placed and published
  // from scratch. Archive deliberately does NOT touch it — that's the whole
  // difference between the two, and why Restore-from-archive puts the card
  // back in its own module at its own position.
  const MAPS=['archivedActivities','deletedActivities','hiddenActivities','optionalActivities','playAlongActivities','keepTodayActivities','activityStudents','activityDates','activityTitles','activityNumbers','activityBoard'];
  MAPS.forEach(m=>{ if(!cfg[m]) cfg[m]={}; });
  if(!cfg.activityClears) cfg.activityClears={};
  const clears=cfg.activityClears;
  // Only the uids that actually hold a clear for THIS activity — activityClears
  // is uid -> { activityId -> true }, so the patch has to name each uid's row.
  const clearUids=Object.keys(clears).filter(uid=>clears[uid] && Object.prototype.hasOwnProperty.call(clears[uid],id));
  const before={}, beforeClears={};
  MAPS.forEach(m=>{ before[m]=Object.prototype.hasOwnProperty.call(cfg[m],id) ? cfg[m][id] : undefined; });
  clearUids.forEach(uid=>{ beforeClears[uid]=clears[uid][id]; });
  /* Taking the card off the board leaves a hole in its module's 1..N run,
     so the survivors are re-packed in the same write — same contract every
     other board writer keeps (teacherMoveActivity), including its two
     passes: the board shown now is optimistic, and the re-pack SENT is
     worked out again at the gate from the confirmed board (see
     teacherBoardTurnBase). The board is replaced, never edited in place, so
     the `prev` a queued writer holds can't change under it. */
  const plan=board=>{
    const next={}, repack={};
    Object.keys(board).forEach(k=>{ if(k!==id) next[k]=board[k]; });
    const entry=board[id];
    if(entry){
      const from=Number(entry.module)||0;
      teacherBoardModuleIds(cfg,from,board).filter(x=>x!==id).forEach((x,i)=>{
        const p=board[x];
        if(!p || Number(p.pos)!==i+1) repack[x]=next[x]={module:from, pos:i+1};
      });
    }
    return {next, repack};
  };
  const prev=cfg.activityBoard;
  cfg.deletedActivities[id]=true;
  MAPS.filter(m=>m!=='deletedActivities' && m!=='activityBoard').forEach(m=>{ delete cfg[m][id]; });
  cfg.activityBoard=plan(prev).next;   // optimistic
  clearUids.forEach(uid=>{ delete clears[uid][id]; });
  const seq0=boardSettled;
  const pinsHad=Object.prototype.hasOwnProperty.call(cfg,'activityPins'), pinsPrev=cfg.activityPins;
  const pinsBefore=teacherActivityPins(cfg);
  if(pinsBefore.includes(id)) cfg.activityPins=pinsBefore.filter(x=>x!==id);
  // A deleted row leaves the table, so an open rename box on it would be
  // editing something that is no longer there. Cleared before the optimistic
  // repaint below so that paint doesn't draw the editor on the deleted card.
  if(activityEditId===id) activityEditId=null;
  if(teacherView==='activities') renderTeacherActivities({cached:true});   // shown now — see teacherMoveActivity
  const release=await waitBoardWriteTurn();
  const {live, base}=teacherBoardTurnBase(cfg, prev, seq0);
  const {next, repack}=plan(base);
  live.activityBoard=next;
  try{
    await ensureDb();
    const fv=firebase.firestore.FieldValue;
    const patch={deletedActivities:{[id]:true}};
    MAPS.filter(m=>m!=='deletedActivities').forEach(m=>{ patch[m]={[id]:fv.delete()}; });
    Object.keys(repack).forEach(k=>{ patch.activityBoard[k]=repack[k]; });
    if(clearUids.length){
      patch.activityClears={};
      clearUids.forEach(uid=>{ patch.activityClears[uid]={[id]:fv.delete()}; });
    }
    // Delete wipes everything the console set for the card, its pin too.
    if(pinsBefore.includes(id)) patch.activityPins=pinsBefore.filter(x=>x!==id);
    // Strict (no base): like a move, this re-packs the module the card
    // leaves, so it depends on more of the board than the patch names.
    await teacherWriteConfig(patch);
    teacherBoardSettle(live, next);
  }catch(e){
    MAPS.filter(m=>m!=='activityBoard').forEach(m=>{ if(before[m]===undefined) delete cfg[m][id]; else cfg[m][id]=before[m]; });
    teacherBoardSettle(live, base);
    clearUids.forEach(uid=>{ clears[uid][id]=beforeClears[uid]; });
    if(pinsHad) cfg.activityPins=pinsPrev; else delete cfg.activityPins;
    teacherConfigSaveFailed(e, 'Could not delete that activity — check your connection and Firestore rules.');
  }finally{
    release();
  }
  if(teacherView==='activities') renderTeacherActivities();
}

