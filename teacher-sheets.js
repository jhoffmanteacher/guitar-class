/* ── Manage → Lyric sheets: edit a play-along's lyric sheet as text (2026-12-07) ─────────────────────────────────────
   Jonathan, 2026-12-07: "can we make it possible for me to edit the lyrics/chord sheets?" — he chose "Type it on the
   site" (a whole new pdf he asks Claude for). TEXT SHEETS (app/sheet-text.js) says what the text is and how a card
   draws it; this part is the page he edits it on.

   THE LIST: every sheet a card draws (card.sheet, or its Lyrics view's, otherViews.lyrics.sheet), once, with the
   cards that use it and whether it is the pdf or his edit (sheetEdits, read with one list read on each Manage paint
   older than 15 s). Edit opens one sheet.
   THE EDITOR: a text box with the sheet as text. No edit yet: the text is read from the sheet's pdf the way a card
   reads it (teacherSheetSeed: chords over their words, a two-column page as the card stacks it), and the first line,
   when it is words, becomes the title. Every change is CHECKED after a short pause: the text is made into the pdf a card would
   draw (sheetTextPdf), read as a card reads it (pcSheetRead, one column), and judged against EVERY card that uses the
   sheet, in each of its chord sets (Full, Power), with the card's own read (pcSheetFits: the loose read or one name per
   change). ✓ "follows" or ✗ the first place it does not, with the text box's line number; under a ✓, a card's names
   the dot never reaches (a chord held as one note under two names; Save stays on). The preview draws the pdf.
     Save (only on ✓, and only when the text is not what is stored): sheetEdits/{id} = { v: 1, url, text, editedAt }.
     Undo changes: back to the stored text (or the pdf's).
     Use the original pdf (an edit stored; one OK / Cancel): deletes sheetEdits/{id}.
   Students get it on their next load (one read per sheet per tab: sheetEditGet). The console's own previews read it
   again (sheetEditForget). Nothing else is written: never progress/{uid}, never config/class.
   Buttons carry data-* only, routed by one click and one input listener on the section's element. English only, like
   the rest of the console. A sheet's text is the teacher's own; it is still escaped wherever it is drawn. */
const TSH_CHECK_MS = 500;
const tsh = { edits: null, readAt: 0, readErr: '', reading: false, sel: null, text: '', saved: null, base: '', seeding: false,
  seedErr: '', res: null, checking: false, epoch: 0, check: 0, timer: 0, judged: {}, busy: false, note: '', preview: null };

/* Every sheet a card draws: Map url → [{ a, own }] (own: the card's own sheet; else its Lyrics view's). */
function teacherSheetUses(){
  const m = new Map();
  (window.CLASS_ACTIVITIES || []).forEach(a => {
    const c = a && a.card;
    if(!c) return;
    // kind: which chord set the sheet is, said only for a card that has both ('Power chords' / 'Full chords'; else '').
    const add = (url, own, kind) => { if(typeof url !== 'string' || !sheetEditId(url)) return; if(!m.has(url)) m.set(url, []); m.get(url).push({ a, own, kind: kind || '' }); };
    const lv = c.otherViews && c.otherViews.lyrics;
    if(c.sheet) add(c.sheet, true, c.sheet_full ? 'Power chords' : '');
    if(c.sheet_full) add(c.sheet_full, true, 'Full chords');   // its sheet in full chords (a power-chord card's Full chords switch, 2026-12-11)
    if(lv && lv.sheet) add(lv.sheet, false, lv.sheet_full ? 'Power chords' : '');
    if(lv && lv.sheet_full) add(lv.sheet_full, false, 'Full chords');
  });
  return m;
}
// A sheet's song, as a card's title names it ("House of the Rising Sun"), without the card's part.
function teacherSheetSong(uses){
  const t0 = String((uses[0] && uses[0].a.title) || '').split(/\s+[—–-]\s+/)[0];
  return t0.replace(/^["“”]+|["“”]+$/g, '').trim() || 'Untitled';
}
/* The layouts a sheet is checked against: one per card and chord set, each as a student sees that card on its Lyrics
   view and its own recording. The device's stored choices are set for the moment of the layout and put back. */
function teacherSheetLayouts(url, uses){
  const out = [];
  uses.forEach(({ a }) => {
    const modes = typeof caHasChordVersions === 'function' && caHasChordVersions(a) ? ['full', 'power'] : ['full'];
    const keep = [[caChordModes, a.id], [caCardViewModes, a.id], [caKeyModes, a.id], [caBassModes, a.id]];
    if(a.recordingGroup) keep.push([caRecordingModes, a.recordingGroup]);
    const was = keep.map(([o, k]) => [o, k, Object.prototype.hasOwnProperty.call(o, k), o[k]]);
    try{
      modes.forEach(mode => {
        caChordModes[a.id] = mode;
        caCardViewModes[a.id] = 'lyrics';
        if(a.key) caKeyModes[a.id] = a.key;
        caBassModes[a.id] = 'off';
        if(a.recordingGroup) caRecordingModes[a.recordingGroup] = a.recording;
        const v = caView(a);
        if(!v || !v.card || v.card.sheet !== url) return;
        out.push({ a, mode, modes: modes.length, card: v.card, L: pcLayout(v) });
      });
    }finally{
      was.forEach(([o, k, had, val]) => { if(had) o[k] = val; else delete o[k]; });
    }
  });
  return out;
}
/* The text box's chord names in order, with their line numbers: the same names, in the same order, as the pdf made
   from it gives a card (one column; a test holds the two to each other). */
function teacherSheetTextToks(text){
  const out = [];
  sheetTextLines(text).forEach((l, i) => { if(l.kind === 'chords') l.s.trim().split(/\s+/).forEach(name => out.push({ name, line: i + 1 })); });
  return out;
}
/* One text against every card that uses the sheet: { ok, lines: [...], names, why, line } or { refuse }. */
async function teacherSheetJudge(url, text){
  if(!String(text).trim()) return { refuse: 'The sheet is empty.' };
  if(text.length > SHEET_EDIT_MAX) return { refuse: `The sheet is ${text.length.toLocaleString()} characters; it can be at most ${SHEET_EDIT_MAX.toLocaleString()}.` };
  const uses = teacherSheetUses().get(url) || [];
  let model;
  try{ model = await pcSheetRead(async () => ({ data: sheetTextPdf(text) }), true); }
  catch(e){ return { refuse: e && e.code === 'notext' ? 'The sheet has no words.' : 'The sheet could not be drawn (' + String((e && e.message) || e).slice(0, 100) + ').' }; }
  const tt = teacherSheetTextToks(text);
  const lineOf = i => (tt[i] ? tt[i].line : null);
  const lays = teacherSheetLayouts(url, uses);
  const res = { ok: true, names: model.toks.length, cards: [], why: '', line: null, model };
  if(tt.length !== model.toks.length) res.drift = true;   // never expected: the test pins it
  for(const ly of lays){
    const tag = ly.a.id + (ly.modes > 1 ? (ly.mode === 'power' ? ' (Power)' : ' (Full)') : '');
    const f = pcSheetFits(ly.card, ly.L, model);
    if(f.ok){
      res.cards.push(tag);
      /* Fits, but names the dot never reaches (pcSheetAlign's unlit): said under the ✓, Save stays on. */
      const u = f.loose ? f.map.unlit || [] : [];
      if(u.length && !res.unlit) res.unlit = { tag, n: u.length, name: model.toks[u[0]].name, at: u[0] + 1, line: lineOf(u[0]) };
      continue;
    }
    res.ok = false;
    if(f.loose){
      res.why = f.map.why;
      const m = /the sheet's chord (\d+) is/.exec(f.map.why || '');
      res.line = m ? lineOf(Number(m[1]) - 1) : null;
    } else {
      // One name per chord change: the first name that is not the change it stands for, or the count.
      const st = f.map.start, toks = model.toks;
      const bad = toks.findIndex((T, i) => !st[i] || !pcSheetSame(T.name, st[i].name));
      if(bad >= 0 && st[bad]){
        res.why = `Chord ${bad + 1} on the sheet is ${toks[bad].name}, but the card's chord change ${bad + 1} is ${st[bad].name} (${pcSheetWhere(ly.L, st[bad].si, st[bad].rep)}).`;
        res.line = lineOf(bad);
      } else if(toks.length < f.map.count){
        const s = st[toks.length];
        res.why = `The sheet runs out of chord names: it has ${toks.length}, the card changes chord ${f.map.count} times (the next is ${s ? s.name + ', ' + pcSheetWhere(ly.L, s.si, s.rep) : 'missing'}).`;
      } else {
        res.why = `The sheet has ${toks.length} chord names, ${toks.length - f.map.count} more than the card's ${f.map.count} chord changes (from chord ${f.map.count + 1}, ${toks[f.map.count].name}).`;
        res.line = lineOf(f.map.count);
      }
      res.why += ' This card reads one chord name for each chord change.';
    }
    res.failed = tag;
    break;
  }
  if(!lays.length){ res.ok = false; res.why = 'No card draws this sheet now.'; }
  return res;
}

/* ── Reads and writes ── */
let tshOp = 0;   // bumped when a Save or a delete starts and ends: a list read that overlapped one reads again
async function teacherSheetsLoad(){
  if(tsh.reading) return;
  tsh.reading = true;
  const op = tshOp;
  try{
    await ensureDb();
    const snap = await db.collection(SHEET_EDIT_COLL).get({ source: 'server' });
    const m = new Map();
    snap.docs.forEach(d => { const v = d.data() || {}; if(typeof v.text === 'string') m.set(String(d.id), { text: v.text, editedAt: v.editedAt || null }); });
    if(op !== tshOp){ tsh.reading = false; teacherSheetsLoad(); return; }
    tsh.edits = m; tsh.readErr = '';
    Object.keys(tsh.judged).forEach(k => { if(tsh.judged[k].ok === null) delete tsh.judged[k]; });   // Refresh checks again what could not be
  }catch(e){
    tsh.readErr = e && e.code === 'permission-denied'
      ? 'Lyric sheet edits are not switched on yet: their rules are not published (firestore.rules, "LYRIC SHEET EDITS"). You can try an edit, but Save will be refused.'
      : 'Could not read the saved lyric sheets. Check your connection and press Refresh.';
  }
  tsh.reading = false; tsh.readAt = Date.now();
  teacherSheetsPaint();
  teacherSheetsJudgeAll();
}
/* Each stored edit checked against its cards today (a push may have changed a card since it was saved): the list's
   ✓ or ✗. A card does not draw an edit that does not follow it (pcSheetDraw draws the pdf). One at a time; quiet. */
let teacherSheetsJudging = false;
async function teacherSheetsJudgeAll(){
  if(teacherSheetsJudging || !tsh.edits || tsh.sel) return;
  teacherSheetsJudging = true;
  try{
    const uses = teacherSheetUses();
    for(const url of uses.keys()){
      const id = sheetEditId(url), ed = tsh.edits && tsh.edits.get(id);
      if(!ed || (tsh.judged[id] && tsh.judged[id].text === ed.text)) continue;
      let res;
      try{ res = await teacherSheetJudge(url, ed.text); }catch(e){ res = { refuse: String((e && e.message) || e) }; }
      if(res.model && res.model.doc){ try{ res.model.doc.destroy(); }catch(e){} }
      // A check that could not run says so (ok null), never "no longer follows": Refresh tries it again.
      tsh.judged[id] = res.refuse ? { text: ed.text, ok: null, failed: '' } : { text: ed.text, ok: !!res.ok, failed: res.failed || '' };
      if(!tsh.sel) teacherSheetsPaint();
    }
  }finally{ teacherSheetsJudging = false; }
}
/* The text a sheet's pdf reads as (THE EDITOR: no edit yet). Read the way a card reads it (pcSheetRead with the card's
   columns): each page cut into the bands a card draws (its header, then its left column, then its right one), so the
   chord names come out in the card's reading order. The pdf's own text runs are kept, with their real widths:
   - A words line: two runs that touch are one word when the second starts with a small letter (a pdf splits
     "Orleans" where a chord sits over it); any other gap, or a run of spaces, is one space. Its first word keeps its
     indent (its x over the usual letter width). A blank ("_____") a little off the line goes in it.
   - A chord line: each name sits over the letter of the words line under it that is nearest its x (a pdf drawn in a
     proportional font has no letter columns); with no words line under it, at its letter column. Names stay at
     least one space apart.
   - A gap of more than 1.7 lines is an empty line; a page number ("1 / 2") and a later page's running head (the
     title again) are left out. */
async function teacherSheetSeedToks(page){
  const vp = page.getViewport({ scale: 1 });
  const tc = await page.getTextContent();
  const toks = [];
  tc.items.forEach((it, n) => {
    if(!it.str || !it.str.trim()) return;
    const [a, b, , d, e, f] = it.transform;
    const size = Math.hypot(a, b) || Math.abs(d) || it.height || 10;
    const cw = it.width / it.str.length;
    const re = /\S+/g; let m;
    while((m = re.exec(it.str))){
      const r = vp.convertToViewportRectangle([e + m.index * cw, f - size * 0.22, e + (m.index + m[0].length) * cw, f + size * 0.78]);
      toks.push({ s: m[0], n, at: m.index, x0: Math.min(r[0], r[2]), x1: Math.max(r[0], r[2]), y0: Math.min(r[1], r[3]), y1: Math.max(r[1], r[3]), size });
    }
  });
  return toks;
}
function teacherSheetSeedWords(lw, left, cw){
  // → { t, pos }: the line's text and each letter's x (its indent's spaces at letter columns from the band's left).
  const ind = Math.max(0, Math.min(120, Math.round((lw[0].x0 - left) / cw)));
  let t = ' '.repeat(ind);
  const pos = [];
  for(let i = 0; i < ind; i++) pos.push(left + i * cw);
  lw.forEach((w, i) => {
    if(i){
      const p = lw[i - 1];
      // Touching runs are one word only when the second goes on with a small letter or a mark ("Or|leans", "child|,"):
      // a pdf can draw "Key: Am" right after "E" with no gap, and that stays two words.
      const touch = p.n !== w.n && w.x0 - p.x1 < Math.max(w.size, p.size) * 0.12 && !/^[A-Z0-9(\[]/.test(w.s);
      if(!touch){ pos.push((p.x1 + w.x0) / 2); t += ' '; }
    }
    const lc = (w.x1 - w.x0) / w.s.length;
    for(let k = 0; k < w.s.length; k++) pos.push(w.x0 + k * lc);
    t += w.s;
  });
  return { t, pos };
}
function teacherSheetSeedChords(lw, left, cw, under){
  let t = '';
  lw.forEach(w => {
    let col;
    if(under && under.pos.length){
      const P = under.pos, last = P.length - 1;
      if(w.x0 > P[last] + cw) col = P.length + Math.max(0, Math.round((w.x0 - P[last] - cw) / cw));
      else { col = 0; P.forEach((x, i) => { if(Math.abs(x - w.x0) < Math.abs(P[col] - w.x0)) col = i; }); }
    } else col = Math.max(0, Math.round((w.x0 - left) / cw));
    col = Math.min(col, 200);
    t += t.length ? ' '.repeat(Math.max(1, col - t.length)) : ' '.repeat(col);
    t += w.s;
  });
  return t;
}
async function teacherSheetSeed(url, one){
  const priv = typeof songFileId === 'function' ? songFileId(url) : null;
  const model = await pcSheetRead(async () => priv ? { data: await songFileLoadBytes(priv) } : url, one);
  const med = a => { const b = a.slice().sort((p, q) => p - q); return b.length ? b[Math.floor(b.length / 2)] : 0; };
  const isChords = lw => lw.every(w => PC_SHEET_CHORD_RE.test(w.s));
  const PAGE_NO = /^\s*(page\s*)?\d+\s*(\/|of)\s*\d+\s*$/i;
  try{
    const out = [];
    let title = '';
    const headLines = [];   // page 1's first lines, as flat lower-case text: what a later page's running head repeats
    for(const [pi, P] of model.pages.entries()){
      const words = await teacherSheetSeedToks(P.page);
      const cw = med(words.filter(w => w.s.length >= 2).map(w => (w.x1 - w.x0) / w.s.length)) || 5;
      const bands = P.bands.slice().sort((p, q) => p.dy - q.dy);
      const inBand = bands.map(() => []);
      words.forEach(w => {
        const cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2;
        const dist = b => Math.max(0, b.sx - cx, cx - (b.sx + b.sw)) + Math.max(0, b.sy - cy, cy - (b.sy + b.sh));
        let k = 0;
        bands.forEach((b, i) => { if(dist(b) < dist(bands[k])) k = i; });
        inBand[k].push(w);
      });
      let pageFirst = true;
      inBand.forEach(ws => {
        if(!ws.length) return;
        const byY = new Map();
        ws.forEach(w => { const k = Math.round(w.y1); (byY.get(k) || byY.set(k, []).get(k)).push(w); });
        let lines = [...byY.entries()].sort((p, q) => p[0] - q[0]).map(([y, lw]) => ({ y, lw }));
        let pitch = med(lines.slice(1).map((l, i) => l.y - lines[i].y));
        // A blank to fill in ("_____") drawn a little off the words' baseline goes in the line it sits on.
        lines = lines.filter((L, i) => {
          if(!L.lw.every(w => /^_+$/.test(w.s))) return true;
          const near = lines.filter(M => M !== L && !M.lw.every(w => /^_+$/.test(w.s)) && Math.abs(M.y - L.y) < (pitch || 12) * 0.6)
            .sort((p, q) => Math.abs(p.y - L.y) - Math.abs(q.y - L.y))[0];
          if(!near) return true;
          near.lw.push(...L.lw);
          return false;
        });
        lines.forEach(L => L.lw.sort((p, q) => p.x0 - q.x0));
        pitch = med(lines.slice(1).map((l, i) => l.y - lines[i].y));
        const left = Math.min(...ws.map(w => w.x0));
        const text = lines.map(L => isChords(L.lw) ? null : teacherSheetSeedWords(L.lw, left, cw));
        lines.forEach((L, i) => {
          let t;
          if(text[i]) t = text[i].t;
          else {
            const nx = lines[i + 1], under = nx && text[i + 1] && (!pitch || nx.y - L.y <= pitch * 1.7) ? text[i + 1] : null;
            t = teacherSheetSeedChords(L.lw, left, cw, under);
          }
          const flat = t.trim().replace(/\s+/g, ' ');
          const first = pageFirst; pageFirst = false;
          if(PAGE_NO.test(flat)) return;
          /* A later page's running head: the title alone, with only a page mark after it ("(cont.)", "(2)", "- 2",
             "2/3"), or with one of page 1's first lines after the title, past a mark ("House of the Rising Sun ·
             Traditional"). A lyric line that merely starts with the title ("Hello, it's me" under "Hello") is kept, and
             so is the title said again ("Let it be, let it be", "Let it be (let it be)"): a comma is no mark, page 1's
             first line (the title) is not matched again, and only a page mark counts in brackets (Friday check
             2026-12-12; review 2026-12-13 R3-1). */
          if(pi > 0 && first && title && flat.toLowerCase().indexOf(title.toLowerCase()) === 0){
            const rest = flat.slice(title.length).trim(), tail = rest.replace(/^[·•|:,\-–—]\s*/, ''), inBr = /^[(\[].*[)\]]$/.test(rest) ? rest.slice(1, -1).trim().toLowerCase() : null;
            if(/^([(\[]\s*(cont(\.|inued|['’]?d\.?)?|(p(age|g)?\.?\s*)?\d+(\s*(\/|of)\s*\d+)?)\s*[)\]]|[-–—]?\s*\d+(\s*(\/|of)\s*\d+)?)?$/i.test(rest) || (tail !== rest && headLines.slice(1).includes(tail.toLowerCase())) || (inBr !== null && headLines.slice(1).includes(inBr))) return;
          }
          if(pi === 0 && flat && headLines.length < 4) headLines.push(flat.toLowerCase());
          if(i && pitch > 0 && L.y - lines[i - 1].y > pitch * 1.7 && out.length && out[out.length - 1] !== '') out.push('');
          if(!title && flat) title = flat;
          out.push(t.replace(/\s+$/, ''));
        });
        if(out.length && out[out.length - 1] !== '') out.push('');
      });
    }
    while(out.length && out[out.length - 1] === '') out.pop();
    const first = out.findIndex(l => l.trim());
    // The title: its words one space apart.
    if(first >= 0 && sheetTextLines(out[first])[0].kind === 'words') out[first] = '# ' + out[first].trim().split(/\s+/).join(' ');
    return out.join('\n');
  }finally{ try{ if(model.doc) model.doc.destroy(); }catch(e){} }
}
async function teacherSheetOpen(url){
  const ep = ++tsh.epoch;
  clearTimeout(tsh.timer); tsh.check++; tsh.checking = false;   // a check of the sheet left lands nowhere
  teacherSheetDropRes();
  tsh.sel = url; tsh.res = null; tsh.note = ''; tsh.seedErr = ''; tsh.preview = null;
  const ed = tsh.edits && tsh.edits.get(sheetEditId(url));
  if(ed){ tsh.saved = ed.text; tsh.base = ed.text; tsh.text = ed.text; teacherSheetsPaint(); teacherSheetCheckNow(); return; }
  tsh.saved = null; tsh.text = ''; tsh.base = ''; tsh.seeding = true;
  teacherSheetsPaint();
  let text = '', err = '';
  const uses = teacherSheetUses().get(url) || [];
  const one = uses.some(u => (u.own ? u.a.card.sheetColumns : (u.a.card.otherViews.lyrics.sheetColumns)) === 1);
  try{ text = await teacherSheetSeed(url, one); }
  catch(e){ err = 'The sheet\'s pdf could not be read (' + String((e && (e.code || e.message)) || e).slice(0, 80) + '). You can still type the sheet.'; }
  if(ep !== tsh.epoch) return;
  tsh.seeding = false; tsh.seedErr = err; tsh.text = text; tsh.base = text;
  teacherSheetsPaint();
  teacherSheetCheckNow();
}
function teacherSheetCheckSoon(){
  clearTimeout(tsh.timer);
  tsh.timer = setTimeout(teacherSheetCheckNow, TSH_CHECK_MS);
}
async function teacherSheetCheckNow(){
  clearTimeout(tsh.timer);
  const url = tsh.sel, text = tsh.text, ep = ++tsh.check, open = tsh.epoch;
  if(!url || tsh.seeding) return;
  tsh.checking = true;
  teacherSheetPaintSide();
  let res;
  try{ res = await teacherSheetJudge(url, text); }
  catch(e){ res = { refuse: 'The sheet could not be checked (' + String((e && e.message) || e).slice(0, 100) + ').' }; }
  if(ep !== tsh.check || open !== tsh.epoch || url !== tsh.sel){ if(res && res.model && res.model.doc){ try{ res.model.doc.destroy(); }catch(e){} } return; }
  tsh.checking = false;
  teacherSheetDropRes();
  tsh.res = Object.assign(res, { text });
  if(tsh.saved != null && text === tsh.saved && !res.refuse) tsh.judged[sheetEditId(url)] = { text, ok: !!res.ok, failed: res.failed || '' };
  teacherSheetPaintSide();
  teacherSheetDrawPreview();
}
function teacherSheetDropRes(){
  const m = tsh.res && tsh.res.model;
  if(m && m.doc){ try{ m.doc.destroy(); }catch(e){} }
}
async function teacherSheetSave(){
  const url = tsh.sel, id = sheetEditId(url), text = tsh.text;
  if(!id || tsh.busy || !tsh.res || !tsh.res.ok || tsh.res.text !== text || text === tsh.saved) return;
  tsh.busy = true; tsh.note = 'Saving…'; teacherSheetPaintSide();
  const ep = tsh.epoch, song = teacherSheetSong(teacherSheetUses().get(url) || []);
  tshOp++;
  try{
    await ensureDb();
    await db.collection(SHEET_EDIT_COLL).doc(id).set({ v: 1, url, text, editedAt: firebase.firestore.FieldValue.serverTimestamp() });
    if(!tsh.edits) tsh.edits = new Map();
    tsh.edits.set(id, { text, editedAt: null });
    tsh.judged[id] = { text, ok: true, failed: '' };
    sheetEditForget(url);
    if(url === tsh.sel && ep === tsh.epoch){ tsh.saved = text; tsh.base = text; tsh.note = 'Saved. Students see it the next time they load the site.'; }
    else if(url === tsh.sel){
      // He left and opened this sheet again while it saved: it opened on the text stored before.
      if(tsh.text === (tsh.saved == null ? tsh.base : tsh.saved)){ tsh.text = text; tsh.note = 'Saved. Students see it the next time they load the site.'; }
      tsh.saved = text; tsh.base = text;
      teacherSheetCheckNow();
    }
  }catch(e){
    const why = e && e.code === 'permission-denied'
      ? 'the database refused it. The rules for lyric sheet edits are not published yet (firestore.rules → Firebase console → Rules → Publish).'
      : String((e && (e.code || e.message)) || e).slice(0, 100) + '. Check your connection and try again.';
    if(url === tsh.sel && ep === tsh.epoch) tsh.note = 'Not saved: ' + why;
    else alert(`"${song}" was not saved: ${why}`);
  }
  tshOp++;
  tsh.busy = false;
  teacherSheetsPaint();
}
async function teacherSheetUseOriginal(){
  const url = tsh.sel, id = sheetEditId(url);
  if(!id || tsh.busy || tsh.saved == null) return;
  if(!confirm('Use the original pdf again? Your edit of this sheet is deleted, and students get the pdf on their next load.')) return;
  tsh.busy = true; tsh.note = 'Deleting your edit…'; teacherSheetPaintSide();
  const ep = tsh.epoch, song = teacherSheetSong(teacherSheetUses().get(url) || []);
  tshOp++;
  try{
    await ensureDb();
    await db.collection(SHEET_EDIT_COLL).doc(id).delete();
    if(tsh.edits) tsh.edits.delete(id);
    delete tsh.judged[id];
    sheetEditForget(url);
    tshOp++;
    tsh.busy = false;
    if(url === tsh.sel){ await teacherSheetOpen(url); if(url === tsh.sel){ tsh.note = 'Back to the original pdf.'; teacherSheetPaintSide(); } }
    else teacherSheetsPaint();
    return;
  }catch(e){
    const why = String((e && (e.code || e.message)) || e).slice(0, 100) + '.';
    if(url === tsh.sel && ep === tsh.epoch) tsh.note = 'Not deleted: ' + why;
    else alert(`Your edit of "${song}" was not deleted: ${why}`);
  }
  tshOp++;
  tsh.busy = false;
  teacherSheetsPaint();
}

/* ── Drawing ── */
function teacherSheetWhen(ts){
  const d = ts && typeof ts.toDate === 'function' ? ts.toDate() : null;
  return d ? d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'just now';
}
function teacherSheetsListHtml(){
  const uses = teacherSheetUses();
  const rows = [...uses.entries()].map(([url, us]) => {
    const id = sheetEditId(url), ed = tsh.edits && tsh.edits.get(id);
    const j = ed && tsh.judged[id] && tsh.judged[id].text === ed.text ? tsh.judged[id] : null;
    const state = !tsh.edits ? '…' : !ed ? 'The original pdf'
      : `Your edit (${escHtml(teacherSheetWhen(ed.editedAt))})` + (!j ? ' · checking…' : j.ok === null ? ' · could not be checked here (press Refresh)' : j.ok ? ' <span class="tsh-okmark">✓ follows</span>'
        : ` <span class="tsh-badmark">✗ no longer follows ${escHtml(j.failed || 'its card')}: students on that card see the pdf. Open it to fix it, or use the original pdf.</span>`);
    return `<tr><td>${escHtml(teacherSheetSong(us))}</td><td>${us.map(u => escHtml(u.a.id) + (u.kind ? ' (' + escHtml(u.kind) + ')' : '')).join(', ')}</td>`
      + `<td>${url.indexOf('private:') === 0 ? 'Private (behind sign-in)' : 'On the site'}</td><td>${state}</td>`
      + `<td><button type="button" class="tg-seg-btn" data-tsh-act="open" data-tsh-url="${escAttr(url)}">Edit</button></td></tr>`;
  }).join('');
  return `<div class="tg-note">Fix a lyric or move a chord on a play-along's lyric sheet. The sheet is text here: a line of only chord names puts each chord over the letter under it. Students see your edit the next time they load the site; the pdf is kept, and "Use the original pdf" goes back to it. A new pdf from Claude does not replace your edit: use the original pdf to switch to it.</div>`
    + (tsh.readErr ? `<div class="tg-note" role="status"><b>${escHtml(tsh.readErr)}</b></div>` : '')
    + (rows ? `<div class="tg-grid-wrap"><table class="tg-table"><thead><tr><th>Song</th><th>Cards</th><th>Sheet</th><th>Students see</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`
      : '<div class="t-loading">No card has a lyric sheet.</div>');
}
/* Under a ✓: names the dot never reaches on one of the cards (pcSheetAlign's unlit; 2026-12-13 review, Ella ca-39). */
function teacherSheetUnlitHtml(u){
  return `<p class="tsh-verdict tsh-bad">${escHtml(u.tag)}: ${u.n} chord name${u.n === 1 ? '' : 's'} never ${u.n === 1 ? 'lights' : 'light'} (from chord ${u.at}, ${escHtml(u.name)}). The card plays that chord as one long note, and the dot moves only when a note starts.`
    + (u.line ? ` <button type="button" class="tsh-line" data-tsh-act="line" data-tsh-line="${u.line}">Line ${u.line}</button>` : '') + '</p>';
}
function teacherSheetSideHtml(){
  const r = tsh.res, changed = tsh.text !== (tsh.saved == null ? tsh.base : tsh.saved);
  let verdict;
  if(tsh.seeding) verdict = '<p class="tsh-verdict">Reading the sheet’s pdf…</p>';
  else if(!r || tsh.checking && !r) verdict = '<p class="tsh-verdict">Checking…</p>';
  else if(r.refuse) verdict = `<p class="tsh-verdict tsh-bad">✗ ${escHtml(r.refuse)}</p>`;
  else if(r.ok) verdict = `<p class="tsh-verdict tsh-ok">✓ The sheet follows the song: ${r.names} chord names, checked on ${escHtml(r.cards.join(', '))}.</p>`
    + (r.unlit ? teacherSheetUnlitHtml(r.unlit) : '');
  else verdict = `<p class="tsh-verdict tsh-bad">✗ ${r.failed ? escHtml(r.failed) + ': ' : ''}${escHtml(r.why)}${r.line ? ` <button type="button" class="tsh-line" data-tsh-act="line" data-tsh-line="${r.line}">Line ${r.line}</button>` : ''}</p>`;
  const stale = tsh.checking || !r || r.text !== tsh.text;
  const canSave = !tsh.busy && !stale && r && r.ok && tsh.text !== tsh.saved && (tsh.saved != null || tsh.text !== tsh.base);
  const why = tsh.busy ? '' : stale ? '' : r && !r.ok ? 'Save is off until the chords follow the song.' : tsh.text === tsh.saved ? 'Nothing to save: this is what students see.'
    : tsh.saved == null && tsh.text === tsh.base ? 'Nothing to save yet: students see the pdf until you change something.' : '';
  return verdict + (tsh.checking && r ? '<p class="tsh-small">Checking…</p>' : '')
    + `<div class="tsh-btns"><button type="button" class="tg-seg-btn on" data-tsh-act="save"${canSave ? '' : ' disabled'}>Save</button>`
    + `<button type="button" class="tg-seg-btn" data-tsh-act="undo"${changed && !tsh.busy ? '' : ' disabled'}>Undo changes</button>`
    + (tsh.saved != null ? `<button type="button" class="tg-seg-btn" data-tsh-act="original"${tsh.busy ? ' disabled' : ''}>Use the original pdf</button>` : '')
    + `</div>`
    + (why ? `<p class="tsh-small">${escHtml(why)}</p>` : '')
    + (tsh.note ? `<p class="tsh-small" role="status"><b>${escHtml(tsh.note)}</b></p>` : '')
    + (tsh.seedErr ? `<p class="tsh-small"><b>${escHtml(tsh.seedErr)}</b></p>` : '');
}
function teacherSheetEditorHtml(){
  const uses = teacherSheetUses().get(tsh.sel) || [];
  return `<div class="tsh-head"><button type="button" class="tg-seg-btn" data-tsh-act="back">← All lyric sheets</button>`
    + `<b>${escHtml(teacherSheetSong(uses))}</b><span class="tsh-small">${uses.map(u => escHtml(u.a.id)).join(', ')} · ${tsh.saved != null ? 'your edit' : 'from the original pdf'}</span></div>`
    + `<p class="tsh-small tsh-help"><code># Title</code> a title · <code>[Verse 1]</code> a section · a line of only chord names: each chord sits over the letter under it · keep one chord name for each change the card plays.</p>`
    + `<div class="tsh-edit"><textarea class="tsh-text" data-tsh-text spellcheck="false" aria-label="The lyric sheet as text"${tsh.seeding ? ' disabled' : ''}>${escHtml(tsh.text)}</textarea>`
    + `<div class="tsh-side"><div class="tsh-status" data-tsh-side>${teacherSheetSideHtml()}</div><div class="tsh-preview" data-tsh-preview aria-label="Preview of the sheet"></div></div></div>`;
}
function teacherSheetsBlockHtml(){
  return `<div class="tg-class"><div class="tg-class-lbl">Lyric sheets</div>`
    + `<div style="display:flex;gap:12px;align-items:center"><button type="button" class="tg-seg-btn" data-tsh-act="refresh"${tsh.reading ? ' disabled' : ''}>Refresh</button></div></div>`
    + (tsh.sel ? teacherSheetEditorHtml() : teacherSheetsListHtml());
}
function teacherSheetsPaint(){
  if(typeof teacherView !== 'undefined' && teacherView !== 'manage') return;
  const el = document.getElementById('t-sheets-block');
  if(!el) return;
  const ta = el.querySelector('[data-tsh-text]');
  const keep = ta && document.activeElement === ta ? { s: ta.selectionStart, e: ta.selectionEnd, top: ta.scrollTop } : null;
  el.innerHTML = teacherSheetsBlockHtml();
  if(!el.dataset.bound){
    el.dataset.bound = '1';
    el.addEventListener('click', teacherSheetsClick);
    el.addEventListener('input', teacherSheetsInput);
  }
  const ta2 = el.querySelector('[data-tsh-text]');
  if(keep && ta2){ ta2.focus(); ta2.setSelectionRange(keep.s, keep.e); ta2.scrollTop = keep.top; }
  if(tsh.sel) teacherSheetDrawPreview();
}
// The verdict and buttons only: typing never redraws the text box.
function teacherSheetPaintSide(){
  const s = document.querySelector('#t-sheets-block [data-tsh-side]');
  if(s) s.innerHTML = teacherSheetSideHtml();
}
let teacherSheetPreviewJob = 0;
async function teacherSheetDrawPreview(){
  const box = document.querySelector('#t-sheets-block [data-tsh-preview]');
  const r = tsh.res;
  if(!box || !r || !r.model || r.text !== tsh.text) return;
  if(box._drawn === r.model && box.childNodes.length) return;
  const job = ++teacherSheetPreviewJob, w = Math.max(200, box.clientWidth - 4);
  const frag = [];
  try{
    for(const P of r.model.pages){
      const k = w / r.model.crop.w * Math.min(2, window.devicePixelRatio || 1);
      const c = document.createElement('canvas');
      c.width = Math.floor(r.model.crop.w * k); c.height = Math.max(1, Math.floor(P.h * k));
      c.style.width = '100%';
      const vp = P.page.getViewport({ scale: k, offsetX: -P.x * k, offsetY: -P.y * k });
      await P.page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      if(job !== teacherSheetPreviewJob) return;
      frag.push(c);
    }
  }catch(e){ return; }
  if(!box.isConnected) return;
  box.innerHTML = '';
  frag.forEach(c => box.appendChild(c));
  box._drawn = r.model;
}
function teacherSheetsClick(e){
  const b = e.target && e.target.closest ? e.target.closest('[data-tsh-act]') : null;
  if(!b || b.disabled) return;
  const act = b.dataset.tshAct;
  if(act === 'open') teacherSheetOpen(b.dataset.tshUrl);
  else if(act === 'back'){ if(tsh.text !== (tsh.saved == null ? tsh.base : tsh.saved) && !confirm('Leave this sheet? Your changes are not saved.')) return; clearTimeout(tsh.timer); tsh.check++; tsh.epoch++; tsh.checking = false; tsh.seeding = false; teacherSheetDropRes(); tsh.sel = null; tsh.res = null; tsh.note = ''; teacherSheetsPaint(); teacherSheetsJudgeAll(); }
  else if(act === 'refresh'){ tsh.readAt = 0; teacherSheetsLoad(); }
  else if(act === 'save') teacherSheetSave();
  else if(act === 'undo'){ tsh.text = tsh.saved == null ? tsh.base : tsh.saved; tsh.note = ''; teacherSheetsPaint(); teacherSheetCheckNow(); }
  else if(act === 'original') teacherSheetUseOriginal();
  else if(act === 'line'){
    const ta = document.querySelector('#t-sheets-block [data-tsh-text]'), n = Number(b.dataset.tshLine) || 1;
    if(!ta) return;
    const lines = ta.value.split('\n'), at = lines.slice(0, n - 1).join('\n').length + (n > 1 ? 1 : 0);
    ta.focus(); ta.setSelectionRange(at, at + (lines[n - 1] || '').length);
    const lh = parseFloat(getComputedStyle(ta).lineHeight) || 18;
    ta.scrollTop = Math.max(0, (n - 4) * lh); ta.scrollLeft = 0;
  }
}
function teacherSheetsInput(e){
  const ta = e.target && e.target.closest ? e.target.closest('[data-tsh-text]') : null;
  if(!ta) return;
  const clean = sheetTextClean(ta.value);
  if(clean !== ta.value){ const at = ta.selectionStart; ta.value = clean; try{ ta.setSelectionRange(at, at); }catch(e2){} }   // line numbers stay the text box's
  tsh.text = ta.value; tsh.note = '';
  teacherSheetPaintSide();
  teacherSheetCheckSoon();
}
/* Called by renderTeacherManage after it draws: paints from memory, and reads the edits again when that is over 15 s
   old (never while a sheet is open: the open sheet's stored text is the one it was opened with). */
function teacherSheetsMount(){
  if(!document.getElementById('t-sheets-block')) return;
  teacherSheetsPaint();
  if(!tsh.sel && Date.now() - tsh.readAt > 15000) teacherSheetsLoad();
}
