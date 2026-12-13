/* ══ TEXT SHEETS — a lyric sheet the teacher typed in the console ════════
   (2026-12-07, Jonathan: "can we make it possible for me to edit the lyrics/chord sheets?"; he chose "Type it on the
   site" over uploading a new pdf.) Manage → Lyric sheets (teacher-sheets.js) shows a sheet card's sheet as TEXT, the
   way chord sheets are typed on the web, and saves his edit to sheetEdits/{id}. A card whose sheet has an edit draws
   the edit instead of the pdf in sheets/ (or the private one): THIS PART turns the text into a small pdf in memory
   (sheetTextPdf) and LYRIC SHEET (app/cards-sheet.js) reads that pdf exactly as it reads a file, so the dot, the
   follow, the strip, the taps and Print are all unchanged. Nothing about the card changes: its sections, its chords
   and its read (one name per change, or the loose read) are the card's; only the drawing is the edit's.

   THE TEXT (one rule per line, decided by the line alone):
     # Title           a title line: big and bold (the # and the space are not drawn)
     [Verse 1]         a section header: bold (the loose read's R2 / marks see it as on a pdf: PC_SHEET_HEAD_RE)
     G      Em         a CHORD LINE: every word on it is a chord name (PC_SHEET_CHORD_RE): bold, and every name a
                       chord the dot can sit on
     When the night    any other line: the words, as typed
     (empty)           an empty line: a gap
   The body is Courier (every letter one width), so a chord stays over the letter it sits over in the text box, and
   LYRIC SHEET's word boxes (pcSheetPage: "the sheets are Courier") are exact. One column, letter pages, a chord line
   never parted from the line under it by a page break; an edited sheet is always read one column (pcSheetModel), the
   card's sheetColumns is for its pdf. A line longer than the page is wide makes the type smaller (down to 6 pt),
   never wrapped: wrapping would move the chords off their words. A line still too long at 6 pt (over 143 letters)
   makes the page wider instead: pdf.js reads no text past the page's edge, so a chord out there was lost (Dec 7
   review item 9). Every sheet with no such line is drawn on a letter page, byte for byte as before.

   WHO SEES IT: sheetEdits/{id} is read with get() by a signed-in school account (firestore.rules); signed out, or when
   the read fails (offline, refused, slower than 5 s), the card draws its pdf as before. One read per sheet per tab
   (sheetEditMemo; a failure other than a refusal is not kept, so the next open tries again); a student sees a new
   edit on the next load. The console's own preview reads it again after a save (sheetEditForget).
   AN EDIT THAT NO LONGER FOLLOWS ITS CARD (a later push changed the card's chords) is not drawn: pcSheetDraw draws
   the pdf instead, and the console's list says so. A NEW PDF from Claude does not replace a stored edit: the edit
   still wins until "Use the original pdf" (Manage → Lyric sheets) deletes it, so a thread that ships a new pdf for a
   sheet tells Jonathan to press it.
   The id (sheetEditId): a sheet in sheets/ is its file name without .pdf ('the-cure'); a private sheet is 'p-' and
   its song-file id. A file in sheets/ whose name starts 'p-' is 'p--' and the rest (sheets/p-x.pdf → 'p--x'), so it
   never shares an edit with private:x ('p-x'): a song-file id starts with a letter or digit. No id stored before this
   changes (no file in sheets/ started 'p-'; 2026-12-13). Characters past Latin-1 that Windows-1252 has (’ “ ” – — …) are kept; any other is drawn as '?'
   (the standard pdf fonts have no others). */
const SHEET_EDIT_COLL = 'sheetEdits';
const SHEET_EDIT_MAX = 40000;           // characters in one sheet's text (firestore.rules holds the same)
const SHEET_EDIT_ID_RE = /^[a-z0-9][a-z0-9-]{0,79}$/;
function sheetEditId(url){
  if(typeof url !== 'string') return null;
  let id = null;
  const m = /^sheets\/([a-z0-9][a-z0-9-]*)\.pdf$/.exec(url);
  if(m) id = m[1].indexOf('p-') === 0 ? 'p--' + m[1].slice(2) : m[1];
  else if(/^private:[a-z0-9]/.test(url)) id = 'p-' + url.slice(8);
  return id && SHEET_EDIT_ID_RE.test(id) ? id : null;
}
/* A stored edit, checked before it is used: { text, hash } or null. */
function sheetEditOf(d){
  if(!d || typeof d.text !== 'string' || !d.text.trim() || d.text.length > SHEET_EDIT_MAX) return null;
  return { text: d.text, hash: sheetTextHash(d.text), editedAt: d.editedAt || null };
}
// FNV-1a, 32 bits: a model's cache key, never a check of anything.
function sheetTextHash(s){
  let h = 0x811c9dc5;
  for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16);
}
const sheetEditMemo = {};
const SHEET_EDIT_WAIT_MS = 5000;   // a read that has not answered by then draws the pdf
const SHEET_EDIT_STALL_MS = 60000; // ... and the pdf is drawn at once for this long after, before the edit is asked for again
/* The edit for a card's sheet url: a promise of { text, hash } or null (no edit, signed out, or not readable now).
   host.db() is ensureDb() on the site: a promise (awaited). A refused read (the rules not published yet) is kept as
   "no edit" for the tab; any other failure is not kept, and a read slower than SHEET_EDIT_WAIT_MS is kept as "no edit" for
   SHEET_EDIT_STALL_MS (a stalled network does not cost every draw 5 s). */
function sheetEditGet(url){
  const id = sheetEditId(url);
  if(!id || typeof songFileHost !== 'function') return Promise.resolve(null);
  if(sheetEditMemo[id]) return sheetEditMemo[id];
  const host = songFileHost();
  if(!host.user) return Promise.resolve(null);   // signed out: the pdf (not kept: signing in reads it)
  const forget = () => { if(sheetEditMemo[id] === p) delete sheetEditMemo[id]; return null; };
  const read = Promise.resolve().then(() => host.db())
    .then(db => (db && typeof db.collection === 'function' ? db.collection(SHEET_EDIT_COLL).doc(id).get() : null))
    .then(s => (s && s.exists ? sheetEditOf(s.data()) : null))
    .catch(e => (e && e.code === 'permission-denied' ? null : forget()));
  const p = sheetEditMemo[id] = Promise.race([read, new Promise(r => setTimeout(() => r('wait'), SHEET_EDIT_WAIT_MS))])
    .then(v => { if(v !== 'wait') return v; setTimeout(forget, SHEET_EDIT_STALL_MS); return null; });
  return p;
}
function sheetEditForget(url){ const id = sheetEditId(url); if(id) delete sheetEditMemo[id]; }

/* ── The text → lines ── */
function sheetTextIsChords(s){
  const w = String(s).trim().split(/\s+/).filter(Boolean);
  return w.length > 0 && w.every(x => PC_SHEET_CHORD_RE.test(x));
}
/* [{ kind: 'title'|'head'|'chords'|'words'|'gap', s }]: s as drawn (a title without its '# '). */
/* The text as the pdf draws it: line breaks of any kind are new lines (Word's manual break, U+2028), zero-width marks
   (and a BOM) are dropped, tabs are four spaces, a no-break or other Unicode space is a space (the pdf's fonts have no
   other). The console's text box is cleaned the same way as he types, so its line numbers stay true. */
function sheetTextClean(text){
  return String(text || '').replace(/\r\n?|[\u000b\u000c\u0085\u2028\u2029]/g, '\n').replace(/[\u200b-\u200d\u2060\ufeff]/g, '')
    .replace(/\t/g, '    ').replace(/[\u00a0\u1680\u180e\u2000-\u200a\u202f\u205f\u3000]/g, ' ');
}
function sheetTextLines(text){
  return sheetTextClean(text).split('\n').map(raw => {
    const s = raw.replace(/\s+$/, '');
    if(!s.trim()) return { kind: 'gap', s: '' };
    if(/^#\s/.test(s)) return { kind: 'title', s: s.replace(/^#\s+/, '') };
    if(PC_SHEET_HEAD_RE.test(s.trim())) return { kind: 'head', s };
    if(sheetTextIsChords(s)) return { kind: 'chords', s };
    return { kind: 'words', s };
  });
}

/* ── The lines → a pdf (bytes) ── */
const SHEET_PDF = { W: 612, H: 792, L: 48, T: 54, B: 48, FS: 10.5, FS_MIN: 6, TITLE: 17 };
// Windows-1252's 0x80-0x9F, by Unicode code point.
const SHEET_PDF_W1252 = { 0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87,
  0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a, 0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91, 0x2019: 0x92,
  0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a,
  0x203a: 0x9b, 0x0153: 0x9c, 0x017e: 0x9e, 0x0178: 0x9f };
// A pdf string literal in plain ASCII: ( ) \ escaped, every byte past 126 as \ooo.
function sheetPdfStr(s){
  let out = '(';
  for(const ch of String(s)){
    const u = ch.codePointAt(0);
    let b = u >= 32 && u <= 126 ? u : u >= 0xa0 && u <= 0xff ? u : SHEET_PDF_W1252[u] || 63;
    if(b === 40 || b === 41 || b === 92) out += '\\' + String.fromCharCode(b);
    else if(b > 126) out += '\\' + b.toString(8).padStart(3, '0');
    else out += String.fromCharCode(b);
  }
  return out + ')';
}
function sheetPdfNum(n){ return String(Math.round(n * 100) / 100); }
/* The page layout: [[{ font, size, x, y, s }]] one array of runs per page, and .w the page width (letter, or wider for
   a line too long at 6 pt). Pure (tools/sheet-text-test.mjs). */
function sheetTextLayout(text){
  const P = SHEET_PDF, lines = sheetTextLines(text);
  const lead = s => s.replace(/^\s+/, '').length ? s.length - s.replace(/^\s+/, '').length : 0;
  const longest = Math.max(1, ...lines.filter(l => l.kind !== 'title').map(l => l.s.length));
  const fs = Math.max(P.FS_MIN, Math.min(P.FS, Math.floor((P.W - 2 * P.L) / (0.6 * longest) * 2) / 2));
  const step = fs * 1.3, cw = fs * 0.6;
  const w = Math.max(P.W, Math.ceil(2 * P.L + cw * longest));
  const pages = [[]];
  let y = P.H - P.T;
  const room = need => { if(y - need < P.B && pages[pages.length - 1].length){ pages.push([]); y = P.H - P.T; } };
  lines.forEach((l, i) => {
    if(l.kind === 'gap'){ y -= step * 0.8; return; }
    if(l.kind === 'title'){
      room(P.TITLE * 1.4);
      y -= P.TITLE;
      pages[pages.length - 1].push({ font: 'F3', size: P.TITLE, x: P.L, y, s: l.s.trim() });
      y -= P.TITLE * 0.45;
      return;
    }
    // A chord line goes to a new page with the words under it; a header with the line under it.
    const next = lines[i + 1];
    const keep = (l.kind === 'chords' || l.kind === 'head') && next && (next.kind === 'words' || next.kind === 'chords') ? 2 : 1;
    room(step * keep);
    y -= step;
    const n = lead(l.s);
    pages[pages.length - 1].push({ font: l.kind === 'words' ? 'F1' : 'F2', size: fs, x: P.L + n * cw, y, s: l.s.slice(n) });
  });
  const out = pages.filter((p, i) => p.length || i === 0);
  out.w = w;
  return out;
}
/* The text as a pdf: Uint8Array. Standard fonts (not embedded): Courier, Courier-Bold, Helvetica-Bold, Windows-1252. */
function sheetTextPdf(text){
  const pages = sheetTextLayout(text);
  const objs = [];   // objs[n - 1] = body of object n
  const fonts = { F1: 'Courier', F2: 'Courier-Bold', F3: 'Helvetica-Bold' };
  objs[0] = '<< /Type /Catalog /Pages 2 0 R >>';
  objs[1] = '';      // the page tree, filled in below
  Object.keys(fonts).forEach((k, i) => { objs[2 + i] = `<< /Type /Font /Subtype /Type1 /BaseFont /${fonts[k]} /Encoding /WinAnsiEncoding >>`; });
  const fontRes = Object.keys(fonts).map((k, i) => `/${k} ${3 + i} 0 R`).join(' ');
  const kids = [];
  pages.forEach(runs => {
    const body = runs.map(r => `BT /${r.font} ${sheetPdfNum(r.size)} Tf ${sheetPdfNum(r.x)} ${sheetPdfNum(r.y)} Td ${sheetPdfStr(r.s)} Tj ET`).join('\n');
    const cn = objs.length + 1;
    objs.push(`<< /Length ${body.length} >>\nstream\n${body}\nendstream`);
    const pn = objs.length + 1;
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pages.w} ${SHEET_PDF.H}] /Resources << /Font << ${fontRes} >> >> /Contents ${cn} 0 R >>`);
    kids.push(pn + ' 0 R');
  });
  objs[1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
  let out = '%PDF-1.4\n';
  const at = [];
  objs.forEach((o, i) => { at.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + at.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('');
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(out.length);
  for(let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;   // ASCII only (sheetPdfStr)
  return bytes;
}
