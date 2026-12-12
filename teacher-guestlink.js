/* ── Guest link (Manage → Accounts, top box) ─────────────────────────────
   Jonathan's on/off switch for the guest preview link: a secret address that lets a person with no school
   account look at the student site, nothing saved. The site's side is app/guest.js; the rules are
   firestore.rules (isGuest()).

   One document, config/guest, TEACHER-ONLY (not config/class: its writes go only through teacherWriteConfig(); not
   config/access either). Exactly four keys, every write sets the whole doc (no merge):
     on         true / false
     code       32 lower-case hex characters (16 random bytes), the secret in the link
     until      a Firestore Timestamp, the END of the chosen day in this browser's time zone, or null (no end)
     changedAt  server time
   The link is open only while on is true and until is null or still ahead. Making a new code, or turning it off,
   locks out everyone who used the old link: the database refuses their reads at once, and a page of theirs that is
   already open is shut out the next time it loads (app/guest.js checks the pass when a page loads).

   The link shown is this page's own address (no ?teacher=true, no hash) + ?guest=<code>.

   Like the allow list (teacher-accounts.js): the read asks the SERVER (a plain get() offline would answer "no
   link made yet"), a refused read (the rules for config/guest are not pasted) says so in one line and switches the
   buttons off, a click while a write runs does nothing, nothing is put in an inline handler (data-* and one
   listener on the box), and a read that began before a write is dropped and read again.

   Every write is one transaction: it reads config/guest fresh from the server, applies only what the click changes,
   and sets the whole doc. It never builds the doc from this tab's copy, which may be old (another console may have
   made a new code or turned the link off since): an old copy written back would reopen a revoked link. */
const TEACHER_GUEST_CODE_RE = /^[0-9a-f]{32}$/;
let teacherGuest = null;            // { on, code, until (ms or null) } as last read or written; null = no doc (or not read)
let teacherGuestRead = false;       // the doc has been read (or found missing) at least once
let teacherGuestErr = '';           // '' | 'denied' | 'failed'
let teacherGuestAt = 0;             // when it was last read
let teacherGuestLoading = null;     // the read in flight
let teacherGuestBusy = false;       // a write is running: a second click does nothing
let teacherGuestWriteGen = 0;       // bumped as each write starts AND ends: a read that was out at any time during a write is stale
let teacherGuestNote = '';          // one line after a click
let teacherGuestDraft = null;       // the end-date box's text while the person types ('' = cleared); null = show the saved day
let teacherGuestQuiet = false;      // a write just landed: a failed read-back keeps what the write left on screen
const TEACHER_GUEST_MAX_YEAR = 9998;    // a Firestore Timestamp holds up to the year 9999 UTC: the day box stops a year short

/* 16 random bytes as 32 lower-case hex characters. */
function teacherGuestNewCode(){
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return Array.from(b, x => (x < 16 ? '0' : '') + x.toString(16)).join('');
}
/* The students' address of this site, whatever the console's own query is, + ?guest=<code>. */
function teacherGuestLink(code){
  return location.origin + location.pathname.replace(/index\.html$/, '') + '?guest=' + code;
}
function teacherGuestDay(ms){
  try { return new Date(ms).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }); } catch(e){ return ''; }
}
/* 'YYYY-MM-DD' for a date box, in this browser's time zone. */
function teacherGuestDayValue(ms){
  const d = new Date(ms), p = n => (n < 10 ? '0' : '') + n;
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}
/* The END of a chosen day ('YYYY-MM-DD') in this browser's time zone, in ms; null for anything that is not a real day. */
function teacherGuestEndOfDay(text){
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text || ''));
  if(!m) return null;
  const y = +m[1], mo = +m[2], da = +m[3], d = new Date(y, mo - 1, da, 23, 59, 59, 999);
  return d.getFullYear() === y && d.getMonth() === mo - 1 && d.getDate() === da ? d.getTime() : null;
}
/* Which of the four states the doc is in, and the words for it. Pure. */
function teacherGuestState(g, now){
  if(!g) return { kind: 'none', text: 'Off. No guest link has been made yet.' };
  if(!g.on) return { kind: 'off', text: 'Off.' + (g.until != null && g.until > now ? ' (The end date, ' + teacherGuestDay(g.until) + ', is kept for when you turn it on.)' : '') };
  if(g.until == null) return { kind: 'live', text: 'On, no end date.' };
  if(g.until > now) return { kind: 'live', text: 'On until ' + teacherGuestDay(g.until) + '.' };
  return { kind: 'ended', text: 'Ended ' + teacherGuestDay(g.until) + '. The link no longer opens. Setting a new end date or pressing No end date opens it again.' };
}
function teacherGuestWhy(e){
  if(e && e.code === 'permission-denied') return 'the database refused this change. If the new rules are not pasted yet, paste them first and press Refresh.';
  return 'check your connection and try again.';
}

/* The doc's data as { on, code, until (ms or null) }; a code that is not 32 lower-case hex reads as '' (none). */
function teacherGuestParse(d){
  if(!d) return null;
  const u = d.until && typeof d.until.toMillis === 'function' ? d.until.toMillis() : null;
  return { on: d.on === true, code: typeof d.code === 'string' && TEACHER_GUEST_CODE_RE.test(d.code) ? d.code : '', until: u };
}

function teacherGuestLoad(){
  if(teacherGuestLoading) return teacherGuestLoading;
  const gen0 = teacherGuestWriteGen;
  teacherGuestLoading = (async () => {
    await ensureDb();
    const snap = await db.collection('config').doc('guest').get({ source: 'server' });
    /* A write started while this read was out: what it left is newer than anything here. */
    if(gen0 !== teacherGuestWriteGen || teacherGuestBusy) return 'again';
    teacherGuest = snap.exists ? teacherGuestParse(snap.data() || {}) : null;
    teacherGuestRead = true; teacherGuestErr = ''; teacherGuestAt = Date.now(); teacherGuestQuiet = false;
    return 'ok';
  })().catch(e => {
    /* A read that began before a write says nothing about what the write left. */
    if(gen0 !== teacherGuestWriteGen || teacherGuestBusy) return 'again';
    teacherGuestAt = Date.now();
    if(teacherGuestQuiet && teacherGuestRead){
      /* The write landed and its read-back failed: the screen already shows what was written. */
      console.warn('[guitar-class] could not read config/guest back after a change', e);
      return 'failed';
    }
    teacherGuestErr = e && e.code === 'permission-denied' ? 'denied' : 'failed';
    console.warn('[guitar-class] could not read config/guest', e);
    return 'failed';
  }).then(res => { teacherGuestLoading = null; if(res === 'again' && !teacherGuestBusy) return teacherGuestLoad(); });
  return teacherGuestLoading;
}

function teacherGuestBoxHtml(){
  const head = '<div class="tg-class-lbl">Guest link</div>';
  const intro = '<div>A secret address that lets someone without a school account look at the student site. They can open every module and look at the whole course, and nothing they do is saved. Anyone who has the link can open it, including people it is forwarded to.</div>';
  if(!teacherGuestRead && !teacherGuestErr) return `<div class="tg-note tg-guest" data-guest-block>${head} Loading…</div>`;
  const down = teacherGuestErr === 'denied' || teacherGuestErr === 'failed';
  const off = down || teacherGuestBusy;
  const dis = off ? ' disabled' : '';
  const noteHtml = teacherGuestNote ? `<div data-guest-note>${escHtml(teacherGuestNote)}</div>` : '';
  if(teacherGuestErr === 'denied')
    return `<div class="tg-note tg-guest" data-guest-block>${head}${intro}<div><strong>The guest link needs the new rules pasted in the Firebase console first.</strong></div>${noteHtml}`
      + `<div class="tg-guest-row"><div class="tg-seg"><button class="tg-seg-btn" data-guest-turn="on" disabled>Turn on</button></div> <button class="tg-seg-btn" data-guest-refresh>Refresh</button></div></div>`;
  if(teacherGuestErr === 'failed')
    return `<div class="tg-note tg-guest" data-guest-block>${head}${intro}<div><strong>Could not read the guest link. Check your connection and press Refresh.</strong></div>${noteHtml}`
      + `<div class="tg-guest-row"><div class="tg-seg"><button class="tg-seg-btn" data-guest-turn="on" disabled>Turn on</button></div> <button class="tg-seg-btn" data-guest-refresh>Refresh</button></div></div>`;
  const g = teacherGuest, st = teacherGuestState(g, Date.now());
  let html = `<div class="tg-note tg-guest" data-guest-block>${head}${intro}<div data-guest-state="${escAttr(st.kind)}"><strong>${escHtml(st.text)}</strong></div>`;
  html += noteHtml;
  if(st.kind === 'live' && g.code){
    html += `<div class="tg-guest-row"><input type="text" class="tg-guest-link" data-guest-link readonly value="${escAttr(teacherGuestLink(g.code))}" aria-label="Guest link" size="64"> `
      + `<button class="tg-seg-btn" data-guest-copy>Copy</button></div>`;
  }
  html += '<div class="tg-guest-row"><div class="tg-seg">'
    + (st.kind === 'live'
      ? `<button class="tg-seg-btn" data-guest-turn="off"${dis}>Turn off</button>`
      : `<button class="tg-seg-btn" data-guest-turn="on"${dis}>Turn on</button>`)
    + '</div>'
    + (g && g.code ? ` <button class="tg-seg-btn" data-guest-new${dis}>Make a new link</button>` : '')
    + '</div>';
  const shown = teacherGuestDraft != null ? teacherGuestDraft : (g && g.until != null ? teacherGuestDayValue(g.until) : '');
  html += `<div class="tg-guest-row"><label for="t-guest-until">Ends at the end of</label> <input type="date" id="t-guest-until" data-guest-until max="${TEACHER_GUEST_MAX_YEAR}-12-31" value="${escAttr(shown)}"${dis}> `
    + `<button class="tg-seg-btn" data-guest-setend${dis}>Set end date</button> <button class="tg-seg-btn" data-guest-noend${dis}>No end date</button></div>`;
  html += ` <div><button class="tg-seg-btn" data-guest-refresh${teacherGuestBusy ? ' disabled' : ''}>Refresh</button></div></div>`;
  return html;
}

function teacherGuestPaint(){
  const el = document.getElementById('t-guest-block');
  if(!el || teacherView !== 'manage') return;
  el.innerHTML = teacherGuestBoxHtml();
  if(!el.dataset.bound){
    el.dataset.bound = '1';
    el.addEventListener('click', e => {
      const t = e.target && e.target.closest ? e.target : null;
      if(!t) return;
      const turn = t.closest('[data-guest-turn]');
      if(turn){ teacherGuestTurn(turn.dataset.guestTurn === 'on'); return; }
      if(t.closest('[data-guest-new]')){ teacherGuestNewLink(); return; }
      if(t.closest('[data-guest-copy]')){ teacherGuestCopy(); return; }
      if(t.closest('[data-guest-setend]')){ teacherGuestSetEnd(); return; }
      if(t.closest('[data-guest-noend]')){ teacherGuestClearEnd(); return; }
      if(t.closest('[data-guest-refresh]')){ teacherGuestRefresh(); return; }
      if(t.closest('[data-guest-link]')){ const i = t.closest('[data-guest-link]'); if(i.select) i.select(); }
    });
    el.addEventListener('input', e => {
      const t = e.target && e.target.closest ? e.target.closest('[data-guest-until]') : null;
      if(t) teacherGuestDraft = t.value;
    });
  }
}
/* Called by teacherAccessMount (teacher-accounts.js) after Manage → Accounts draws: paints what is in memory, then
   reads again when that is over 15 s old. */
function teacherGuestMount(){
  if(!document.getElementById('t-guest-block')) return;
  teacherGuestPaint();
  if(!teacherGuestLoading && Date.now() - teacherGuestAt > 15000){ teacherGuestQuiet = false; teacherGuestLoad().then(teacherGuestPaint); }
}
function teacherGuestRefresh(){
  if(teacherGuestBusy) return;
  teacherGuestNote = ''; teacherGuestDraft = null; teacherGuestQuiet = false;
  teacherGuestLoad().then(teacherGuestPaint);
}

/* One write of the WHOLE doc, in one transaction: the four keys and no others. It reads config/guest fresh from the
   server, so what this click does not change (the code, on, until) is what the server holds now, not this tab's
   copy. `build(base)` gets that fresh { on, code, until } and returns what the click changes; `noteFor(next, base)`
   words the result. Turn on with no code yet makes one. */
async function teacherGuestWrite(build, noteFor){
  if(teacherGuestBusy || !teacherGuestRead || teacherGuestErr) return;
  teacherGuestBusy = true; teacherGuestWriteGen++; teacherGuestNote = '';
  teacherGuestPaint();
  let wrote = null, note = '', keys = [];
  try{
    await ensureDb();
    const fs = firebase.firestore, ref = db.collection('config').doc('guest');
    await db.runTransaction(async t => {
      const snap = await t.get(ref);
      const base = (snap.exists ? teacherGuestParse(snap.data() || {}) : null) || { on: false, code: '', until: null };
      const patch = build(base);
      const next = { on: base.on, code: base.code, until: base.until };
      keys = Object.keys(patch);
      keys.forEach(k => { next[k] = patch[k]; });
      if(!TEACHER_GUEST_CODE_RE.test(next.code || '')) next.code = teacherGuestNewCode();
      t.set(ref, {
        on: next.on === true,
        code: next.code,
        until: next.until == null ? null : fs.Timestamp.fromDate(new Date(next.until)),
        changedAt: fs.FieldValue.serverTimestamp(),
      });
      wrote = { on: next.on === true, code: next.code, until: next.until == null ? null : next.until };
      note = noteFor(wrote, base);
    });
    teacherGuest = wrote; teacherGuestRead = true; teacherGuestQuiet = true;
    /* A day typed but not saved stays in its box unless this click saved an end date. */
    if(keys.indexOf('until') >= 0) teacherGuestDraft = null;
    teacherGuestNote = note;
  }catch(e){
    console.warn('[guitar-class] guest link change failed', e);
    teacherGuestNote = 'Nothing was saved: ' + teacherGuestWhy(e);
  }
  /* The generation moves again as the write ends: a read that STARTED during the write was served before the commit and
     may answer after it, with the old doc (its generation would equal the one now, so only this bump marks it stale). */
  teacherGuestWriteGen++; teacherGuestBusy = false;
  teacherGuestPaint();
  /* Read it back from the server, so the box shows what is really stored (the screen is repainted when it is in). A
     failed read-back leaves the written state and its note on screen. */
  teacherGuestLoad().then(teacherGuestPaint);
}
function teacherGuestTurn(on){
  if(on){
    /* An end date that has already passed would leave the link ended: turning on starts a fresh open link. The date is
       judged on the fresh read, inside the write. */
    let passed = false;
    teacherGuestWrite(base => {
      passed = base.until != null && base.until <= Date.now();
      return passed ? { on: true, until: null } : { on: true };
    }, () => passed ? 'Turned on, with no end date (the old end date had passed).' : 'Turned on. Copy the link and send it.');
  } else teacherGuestWrite(() => ({ on: false }), () => 'Turned off. The link no longer opens; a page that is already open is shut out when it next loads. Turn it on again to use the same link.');
}
function teacherGuestNewLink(){
  if(teacherGuestBusy || !teacherGuest || !teacherGuest.code) return;
  if(!confirm('Make a new guest link?\n\nOld links stop working the next time a page loads. A page that is already open stays open until it is reloaded.')) return;
  const code = teacherGuestNewCode();
  teacherGuestWrite(() => ({ code }), () => 'Made a new link. Old links stop working the next time a page loads (a page that is already open stays open until it is reloaded).');
}
function teacherGuestSetEnd(){
  if(teacherGuestBusy) return;
  const box = document.getElementById('t-guest-until');
  const text = box ? box.value : (teacherGuestDraft || '');
  if(!text){ teacherGuestNote = 'Pick a day first, or press No end date.'; teacherGuestPaint(); return; }
  const end = teacherGuestEndOfDay(text);
  if(end == null){ teacherGuestNote = 'That is not a day. Pick one from the box.'; teacherGuestPaint(); return; }
  if(+text.slice(0, 4) > TEACHER_GUEST_MAX_YEAR){ teacherGuestNote = 'Pick a date before the year 9999.'; teacherGuestPaint(); return; }
  if(end <= Date.now()){ teacherGuestNote = 'That day has already passed. Pick today or a later day.'; teacherGuestPaint(); return; }
  teacherGuestWrite(() => ({ until: end }), next => next.on
    ? 'The link ends at the end of ' + teacherGuestDay(end) + '.'
    : 'The end date is saved (the end of ' + teacherGuestDay(end) + '). The link is off: press Turn on to open it.');
}
function teacherGuestClearEnd(){
  if(teacherGuestBusy) return;
  teacherGuestWrite(() => ({ until: null }), next => next.on
    ? 'No end date. The link stays open until you turn it off.'
    : 'No end date is saved. The link is off: press Turn on to open it.');
}
async function teacherGuestCopy(){
  if(teacherGuestBusy) return;
  /* Read the doc from the server first: another console may have made a new link or turned this one off since this box
     was drawn, and a stale tab must not hand out a revoked link. */
  const was = teacherGuest && teacherGuest.code;
  teacherGuestQuiet = false;
  await teacherGuestLoad();
  if(teacherGuestBusy) return;
  const g = teacherGuest;
  if(teacherGuestErr || !g || teacherGuestState(g, Date.now()).kind !== 'live' || !g.code){
    if(!teacherGuestErr) teacherGuestNote = 'The link is not on any more, so nothing was copied.';
    teacherGuestPaint();
    return;
  }
  teacherGuestPaint();
  const link = teacherGuestLink(g.code);
  let ok = false;
  try{ await navigator.clipboard.writeText(link); ok = true; }catch(e){
    try{ const inp = document.querySelector('#t-guest-block [data-guest-link]'); inp.focus(); inp.select(); ok = document.execCommand('copy'); }catch(e2){ ok = false; }
  }
  teacherGuestNote = !ok ? 'Could not copy. Select the link and copy it by hand.'
    : was && g.code !== was ? 'The link had changed. The new link is copied.' : 'Link copied.';
  teacherGuestPaint();
}
