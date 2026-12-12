/* quick-song-card-cases.mjs — block 18 of tools/quick-song-console-sim.mjs: the New song page's "Practice card" switch
   (teacher-quicksong-cardui.js, auto practice card stage B, 2026-12-11), run in the sim's console (tools/sb-world.mjs:
   every teacher-*.js part in a Node vm, the stub Firestore that checks each write), with made-up titles and charts and
   made-up recordings only: tools/quick-song-card-sim.mjs's synthetic strummed songs (make()), resampled to the stub
   decoder's 32 kHz and handed out by it for their made-up mp3 bytes. The engine runs in the page here (TQCU.worker
   false: the sim's Worker is the encoder's stand-in) and its answers are remembered per job (the engine is pure), so a
   job is worked out once however many consoles ask; every job the page asks for is counted.

   WHAT IS PROVED, each with the EXACT set of documents written (paths, set or delete) and nothing else:
     A. A new song with a recording and a chord chart: the switch shows (off by default, its line), and not without a
        chord line; on: one summary line ("Practice card: 100 beats a minute, 4 beats a bar, 16 bars in 2 parts, Full
        and Power chords."); Publish waits while it is worked out; the preview is the practice card (the exact doc);
        Publish = the recording uploaded first, then builtSongs/{id} + builtSongsMeta/list + songDrafts/{id} in one
        transaction; the stored song is sbDocOf of the stored draft, which is the builder's format with `auto`
        { text, at, conf }; builtSongCheck passes. An edit to the chart: worked out again, a later edit number, the
        draft written again (no upload). Card → sheet (the switch off): the song a quick-song sheet, the draft DELETED;
        sheet → card: the draft written again. Neither the builder's pins warning ("does not fit" / "send to Claude")
        nor "Station" text appears in any state.
     B. Reopened in a fresh console: the page with the switch on, the stored beat and chart reused (no engine job, no
        decode), nothing to publish; a chart changed there is worked out again.
     C. 'tap' (a 4/4 at 140 whose tempo both octaves fit): the TAP button and its line; Publish off; the first press
        starts the recording a second before bar 1, eight presses on the beat answer {taps} (the sound stopped), the
        engine runs again with them and nothing more is asked. 'meter' (forced): three buttons; "4 beats" runs the
        engine with { meter: '4/4' }. 'chart' (a chart that is not this song): the engine's reason, Publish off,
        "Publish it as a chord sheet" turns the switch off and the sheet publishes.
     D. A slowing end (make()'s ritardando): ONE line "Check bars 14–17 by ear" (the synthetic truth: bars 14–17 off);
        "Listen there" plays from 2 s before bar 14; leaving the page stops it.
     E. Fix by hand on a new song: the recording uploaded, then songDrafts/{id} (with `auto`) in a transaction, the
        7 steps open on it (Beat step); on the published card with its stored draft unchanged: nothing written, the
        steps open, the song marked as being edited (the page no longer owns it). A save in the steps (the builder's own
        writer) drops `auto`: a fresh console then opens the song in the steps, not on the page. On a song published
        as a CHORD SHEET (Friday check R1-2): the steps open at once; left without a save, the page publishes the card
        over the draft Fix by hand wrote, and Fix by hand opens the steps again. */
import { make } from './quick-song-card-sim.mjs';
import { makeConsole, mp3Of, DUR, LEVELLED_BY_SEC } from './sb-world.mjs';

const J = JSON.stringify;
const FS_SIM = 22050, FS_DEC = 32000;
const PROG16 = ['G', 'C', 'D', 'G', 'Em', 'C', 'D', 'G', 'C', 'D', 'G', 'Em', 'C', 'D', 'G', 'G'];
export const CARD_CHART = '[Verse]\nG C D G\nEm C D G\n\n[Chorus]\nC D G Em\nC D G G';
const WRONG_CHART = '[Verse]\nBb Eb F Ab\nBb Eb F Ab\n\n[Chorus]\nAb Bb Eb F\nAb Bb Eb Eb';
/* the songs: make()'s options; the bytes made up (each its own source and levelled copy) */
const SONGS = {
  s100: { o: { meter: '4/4', bpm: 100, bars: PROG16, seed: 21 }, src: 610001, lev: 640001 },
  s140: { o: { meter: '4/4', bpm: 140, bars: PROG16, seed: 22 }, src: 610003, lev: 640003 },
  rit: { o: { meter: '4/4', bpm: 100, bars: PROG16, seed: 23, rit: { bars: 4, by: 0.6 } }, src: 610005, lev: 640005 },
};
const made = new Map();
/* A song: { x (32 kHz), sec, lines (true bar lines), src, lev (bytes) }, made once. */
export function cardSong(k){
  if(made.has(k)) return made.get(k);
  const S = SONGS[k], s = make(S.o), n = Math.round(s.x.length * FS_DEC / FS_SIM), x = new Float32Array(n);
  for(let i = 0; i < n; i++){ const p = i * FS_SIM / FS_DEC, j = Math.floor(p), a = p - j; x[i] = (s.x[j] || 0) * (1 - a) + (s.x[j + 1] || 0) * a; }
  const src = mp3Of(S.src, S.src % 997), lev = mp3Of(S.lev, S.lev % 991), sec = n / FS_DEC;
  const out = { k, x, sec, lines: s.lines, src, lev };
  made.set(k, out);
  return out;
}

export async function cardCases(x){
  const { root, world, settle, click, type, pick, ok, fileOf, sha, upload, publish, done } = x;
  const memo = x.memo || new Map(), jobs = [];
  /* the stub decoder hands out the songs; the engine's answers remembered per job */
  const fit = W => {
    const dec0 = W.C.box.__decode, by = new Map();
    for(const k of Object.keys(SONGS)){ const s = cardSong(k); by.set(sha(s.src), s); by.set(sha(s.lev), s); DUR.set(sha(s.src), s.sec); DUR.set(sha(s.lev), s.sec); LEVELLED_BY_SEC.set(s.x.length, s.lev); }
    W.dec = { n: 0 };
    W.C.box.__decode = (bytes, fs) => { const s = by.get(sha(bytes)); if(!s) return dec0(bytes, fs); W.dec.n++; return [s.x]; };
    W.C.box.__forceMeter = false;
    W.C.box.__cardSolve = (a, job, real) => {
      const key = root + '|' + job.audio.sha256 + '|' + job.text + '|' + J(job.ans) + '|' + W.C.box.__forceMeter;
      jobs.push({ W, ans: job.ans, text: job.text });
      if(!memo.has(key)) memo.set(key, J(real(a, job)));
      return JSON.parse(memo.get(key));
    };
    W.run(`TQCU.worker = false; TQCU.wait = 0;
      { const real = tqcuSolve; tqcuSolve = (a, job) => __cardSolve(a, job, real); }
      { const real = tqcDraft; tqcDraft = (a, o) => { const r = real(a, o); if(__forceMeter && !(o && o.meter)){ r.ask = 'meter'; } return r; }; }`);
    /* the sound: a made-up Audio that keeps its listeners and its time */
    W.audios = [];
    W.C.box.Audio = class { constructor(u){ this.src = u; this.paused = false; this.currentTime = 0; this.on = {}; W.audios.push(this); } addEventListener(t, f){ (this.on[t] = this.on[t] || []).push(f); } pause(){ this.paused = true; } load(){} removeAttribute(){ this.src = ''; } play(){ this.paused = false; return Promise.resolve(); } };
    return W;
  };
  const worlds = [];
  const cardWorld = async () => { const W = fit(await world(root)); worlds.push(W); return W; };
  /* a second console on the same store (another visit) */
  const again = async W => {
    const C = makeConsole(root, { db: W.F.db });
    const run = C.run;
    run('window.__syncs = 0; builtSongsSync = () => { window.__syncs++; return Promise.resolve(); };');
    C.box.confirm = () => true; C.box.prompt = () => null; C.box.alert = () => {};
    /* the stored copy read back from this store (the Song files reader needs a sign-in the sim has not) */
    C.box.__stored = fid => { const h = W.F.S.get('songFiles/' + fid); if(!h || h.state !== 'ready') throw { code: 'notready' }; const out = new Uint8Array(h.bytes); for(let i = 0; i < h.pieces; i++) out.set(W.F.S.get(`songFiles/${fid}/pieces/${i}`).data.u8, i * 900000); return out; };
    run('songFileLoadBytes = async fid => __stored(fid);');
    await run('teacherSbLoad()'); await settle(C);
    const V = { F: W.F, C, run, mark: () => W.F.st.writes.length, since: m => W.F.st.writes.slice(m).map(w => (w.op === 'delete' ? 'del ' : 'set ') + w.path) };
    return fit(V);
  };
  const box = (W, on) => { W.C.box.__ev = { target: { matches: s => s === '[data-tqc-box]', checked: on } }; W.run('sbChange(__ev)'); };
  const clickV = (W, act, v) => { W.C.box.__ev = { target: { closest: s => s === '[data-sb-act]' ? { dataset: { sbAct: act, sbV: v }, disabled: false } : null } }; W.run('sbClick(__ev)'); };
  const worked = async W => { await W.run('tqcuSettle()'); await settle(W.C); };
  const html = W => W.run('tqsPageHtml()');
  const line = W => { const m = /data-tqc-line role="status">([^<]*)</.exec(html(W)); return m ? m[1] : ''; };
  const draftOf = (W, id) => W.F.S.get('songDrafts/' + id);
  const songOf = (W, id) => W.F.S.get('builtSongs/' + id);
  const verOf = (W, id) => ((W.F.S.get('builtSongsMeta/list') || {}).songs || {})[id];
  const noWarn = h => !/does not fit the builder|send to Claude|pins to stay on the beat|Station [BC]/i.test(h);
  const recPick = async (W, k) => { const s = cardSong(k); pick(W, 'mp3', fileOf(`made-up-${k}.mp3`, s.src, s.sec)); await settle(W.C); await x.listened(W); };
  const tx = id => ['set builtSongs/' + id, 'set builtSongsMeta/list', 'set songDrafts/' + id];
  const SUM = 'Practice card: 100 beats a minute, 4 beats a bar, 16 bars in 2 parts, Full and Power chords.';

  /* ── A. publish a new card; edit; card → sheet; sheet → card ── */
  let A = null, aId = null;
  {
    const W = await cardWorld();
    click(W, 'quick-new'); await settle(W.C);
    type(W, 'title', 'Made Up Card Song'); type(W, 'artist', 'Made Up Band'); type(W, 'text', 'Made up words with no chords at all');
    await recPick(W, 's100');
    const noLine = !/data-tqc-box/.test(html(W)) || W.run('tqcuShown()') === false;
    type(W, 'text', CARD_CHART); await settle(W.C);
    const h0 = html(W);
    ok(noLine && /<input type="checkbox" data-tqc-box> Practice card<\/label>/.test(h0) && /For class songs: beat, bars, parts, Full and Power chords, a metronome and speeds\. Off: a chord sheet with the recording\./.test(h0) && !W.run('tqs.cardOn'),
      'the Practice card switch: shown with a levelled recording and a chord line only, off by default, its line');
    const m0 = W.mark(), j0 = jobs.length;
    box(W, true);
    const waitOff = W.run('tqsPubOff(tqsDocOf(), tqsWhy(tqsDocOf()))');
    await worked(W);
    ok(/^Wait: the practice card is being worked out/.test(waitOff) && line(W) === SUM && jobs.length === j0 + 1 && J(jobs.at(-1).ans) === '{}' && W.since(m0).length === 0,
      `the switch on: worked out once (no answers), Publish waits meanwhile, ONE summary line ("${line(W)}"), nothing written`);
    const h1 = html(W);
    ok(noWarn(h1) && !/data-tqc-ask/.test(h1) && !/data-tqc-unsure/.test(h1) && /data-sb-act="tqc-fix"/.test(h1) && /it opens in the steps from then on/.test(h1),
      'a steady record: no question, no "check by ear" line, no pins warning; Fix by hand says the steps keep the song once saved there');
    const pv = W.run('(() => { const d = tqsDocOf(); return JSON.stringify({ doc: d, act: tqsPvCardBuild(d).act }); })()'), P = JSON.parse(pv);
    ok(P.doc.song && !P.doc.song.kind && Array.isArray(P.doc.song.bars) && P.doc.song.bars.length === 16 && P.act && P.act.card && P.act.id === W.run('TQS_PV_ID') && W.run('builtSongCheck(tqs.id, tqsDocOf())').length === 0,
      'the preview is the practice card made from the exact doc Publish writes (builtSongExpand: a card, 16 bars; builtSongCheck passes)');
    const id = W.run('tqs.id'), m1 = W.mark(), s = cardSong('s100');
    await publish(W);
    const w1 = W.since(m1), audioId = W.run('tqs.rec.audio.id'), up = upload(audioId, s.lev);
    const d1 = draftOf(W, id), b1 = songOf(W, id);
    ok(J(w1.slice(0, up.length)) === J(up) && J(w1.slice(up.length).sort()) === J(tx(id).sort()) && w1.length === up.length + 3,
      `Publish a new practice card: the recording uploaded first, then builtSongs, the list and songDrafts/${id} together (${w1.length} writes)`);
    const dd = d1 ? W.run(`sbDocOf(${J(Object.assign({}, d1, { savedAt: undefined }))})`) : null;
    ok(d1 && b1 && d1.auto && d1.auto.text === CARD_CHART && d1.auto.at === 'tqc-1' && d1.auto.conf && typeof d1.auto.conf === 'object'
      && J(dd && dd.song) === J(b1.song) && !b1.song.kind && W.run(`builtSongCheck(${J(id)}, ${J(b1)})`).length === 0 && d1.step === 7 && d1.beat && d1.chart && d1.level && d1.audio.id === audioId
      && W.run(`sbDraftDoc(${J(d1)}).title`) === 'Made Up Card Song',
      'the stored song is sbDocOf(the stored draft): a builder draft (step 7, beat, chart, level, the recording) with auto { text, at, conf }; builtSongCheck passes');
    ok(/as a practice card\./.test(W.run('tqs.done') || '') && /Published as a practice card/.test(W.run('tqsMetaText()') || ''), 'the page says it was published as a practice card');
    /* an edit: the second part named Bridge */
    const v1 = verOf(W, id), m2 = W.mark(), j2 = jobs.length, T2 = CARD_CHART.replace('[Chorus]', '[Bridge]');
    type(W, 'text', T2); await settle(W.C); await worked(W);
    await publish(W);
    ok(sameSet(W.since(m2), tx(id)) && verOf(W, id) > v1 && jobs.length === j2 + 1 && draftOf(W, id).auto.text === T2 && songOf(W, id).song.sections.some(x => x.name === 'bridge'),
      `an edit (a part renamed): worked out again (one job), a later edit number (${v1} → ${verOf(W, id)}), the song and its draft written again, no upload`);
    /* a chart change the card does not show (a chord the recording does not play there): the draft's text still kept */
    const m2b = W.mark(), T3 = T2.replace(/G G$/, 'G Em');
    type(W, 'text', T3); await settle(W.C); await worked(W);
    const same = J(W.run('tqsDocOf()').song) === J(songOf(W, id).song);
    await publish(W);
    ok(same && sameSet(W.since(m2b), tx(id)) && draftOf(W, id).auto.text === T3,
      'a chart change that leaves the card as it was: still publishable, the draft keeps the new text (reopened, the page shows what was typed)');
    /* card → sheet */
    const m3 = W.mark();
    box(W, false); await settle(W.C);
    await publish(W);
    const b3 = songOf(W, id);
    ok(sameSet(W.since(m3), ['set builtSongs/' + id, 'set builtSongsMeta/list', 'del songDrafts/' + id]) && b3.song.kind === 'sheet' && !draftOf(W, id) && !W.run(`sbDrafts.has(${J(id)})`),
      'card → sheet (the switch off): a chord sheet published, the draft deleted in the same transaction');
    /* sheet → card */
    const m4 = W.mark();
    box(W, true); await worked(W);
    await publish(W);
    ok(sameSet(W.since(m4), tx(id)) && !songOf(W, id).song.kind && draftOf(W, id) && draftOf(W, id).auto,
      'sheet → card (the switch on again): the practice card and its draft written again');
    ok(!W.F.st.violations.length, `every write passed the rules (${W.F.st.violations.slice(0, 2).join('; ') || 'none refused'})`);
    A = W; aId = id;
  }

  /* ── B. reopened in a fresh console ── */
  {
    const V = await again(A), j0 = jobs.length;
    V.run(`sbSel = null; sbOpen(${J(aId)})`); await settle(V.C); await V.run('tqcuSettle()'); await settle(V.C);
    ok(V.run('tqs && tqs.id') === aId && V.run('tqs.cardOn') === true && V.run('tqcuNow().state') === 'done' && V.run('!!tqcuNow().res.kept') && jobs.length === j0 && V.dec.n === 0 && !V.run('tqsDirty()')
      && line(V).startsWith('Practice card: 100 beats a minute'),
      `reopened (another visit): the page with the switch on, the stored beat and chart reused (no engine job, ${V.dec.n} decodes), nothing to publish`);
    const m = V.mark();
    type(V, 'text', CARD_CHART); await settle(V.C); await V.run('tqcuSettle()'); await settle(V.C);
    ok(jobs.length === j0 + 1 && V.run('tqsDirty()') && V.since(m).length === 0, 'reopened, the chart changed: worked out again (one job: the stored recording read back), nothing written until Publish');
    V.run('tqsDrop()');
  }

  /* ── C. the questions ── */
  {
    const W = await cardWorld();
    click(W, 'quick-new'); await settle(W.C);
    type(W, 'title', 'Made Up Fast Song'); type(W, 'text', CARD_CHART);
    await recPick(W, 's140');
    box(W, true); await worked(W);
    const h = html(W), ask = W.run('tqcuNow().res.ask');
    ok(ask === 'tap' && line(W) === 'Practice card: one answer from you first (below).' && /Tap along with the beat \(8 taps\)\./.test(h) && /data-sb-act="tqc-tap"/.test(h) && /^Tap along with the beat first/.test(W.run('tqsPubOff(tqsDocOf(), tqsWhy(tqsDocOf()))')) && noWarn(h),
      `'tap' (4/4 at 140, both octaves fit): the line says an answer is needed (no numbers yet), the TAP button and its line, Publish off until it is answered (${ask})`);
    const s = cardSong('s140'), bar = s.lines[5] - s.lines[4], beatsAt = Array.from({ length: 8 }, (_, i) => s.lines[4] + i * bar / 4 + [5, -7, 3, -2, 8, -4, 0, 6][i] / 1000);
    const j0 = jobs.length;
    click(W, 'tqc-tap');
    const a = W.audios.at(-1), d0 = W.run('tqcuNow().res.draft');
    ((a && a.on.loadedmetadata) || []).forEach(f => f());
    const startOk = !!a && Math.abs(a.currentTime - Math.max(0, d0.beat.anchor - 1)) < 1e-6 && W.run('tqcuPlay && tqcuPlay.mode') === 'tap';
    for(const t of beatsAt){ if(a) a.currentTime = t; click(W, 'tqc-tap'); }
    await worked(W);
    const last = jobs.at(-1);
    ok(startOk && a && a.paused && W.run('tqcuPlay') === null && jobs.length === j0 + 1 && last.ans.taps && last.ans.taps.length === 8 && W.run('tqcuNow().res.ask') === null
      && /^Practice card: 140 beats a minute, 4 beats a bar/.test(line(W)),
      `TAP: the first press starts the recording a second before bar 1, eight taps on the beat answer { taps } (the sound stopped), worked out again: ${line(W).slice(15, 60)}…`);
    W.run('tqsDrop()');
  }
  {
    const W = await cardWorld();
    W.C.box.__forceMeter = true;
    click(W, 'quick-new'); await settle(W.C);
    type(W, 'title', 'Made Up Meter Song'); type(W, 'text', CARD_CHART);
    await recPick(W, 's100');
    box(W, true); await worked(W);
    const h = html(W), j0 = jobs.length;
    ok(W.run('tqcuNow().res.ask') === 'meter' && /How many beats in a bar\?/.test(h) && (h.match(/data-sb-act="tqc-meter"/g) || []).length === 3 && />3 beats</.test(h) && />4 beats</.test(h) && />6\/8 in two</.test(h),
      `'meter': three buttons (3 beats, 4 beats, 6/8 in two)`);
    clickV(W, 'tqc-meter', '4/4'); await worked(W);
    ok(jobs.length === j0 + 1 && J(jobs.at(-1).ans) === J({ meter: '4/4' }) && W.run('tqcuNow().res.ask') === null && line(W) === SUM,
      '"4 beats": worked out again with { meter: \'4/4\' }, nothing more asked');
    W.run('tqsDrop()');
  }
  {
    const W = await cardWorld();
    click(W, 'quick-new'); await settle(W.C);
    type(W, 'title', 'Made Up Wrong Chart'); type(W, 'text', WRONG_CHART);
    await recPick(W, 's100');
    box(W, true); await worked(W);
    const h = html(W);
    ok(W.run('tqcuNow().res.ask') === 'chart' && line(W) === 'Practice card: the chart and the recording do not line up (below).' && (h.match(/data-sb-act="tqc-fix"/g) || []).length === 1 && /Why: <span data-tqc-chartwhy>its chords do not match what the recording plays/.test(h) && !/confidence/.test(h) && /data-sb-act="tqc-sheet"/.test(h) && /Publish it as a chord sheet/.test(h) && /data-sb-act="tqc-fix"/.test(h) && /chart does not fit/i.test(h) && noWarn(h)
      && /^The chart does not fit the recording for a practice card/.test(W.run('tqsPubOff(tqsDocOf(), tqsWhy(tqsDocOf()))')),
      `'chart' (a chart that is not this song): the engine's reason in plain words (no confidence numbers), "Publish it as a chord sheet" and one "Fix by hand", Publish off`);
    const id = W.run('tqs.id'), m = W.mark();
    click(W, 'tqc-sheet'); await settle(W.C);
    await publish(W);
    const w = W.since(m);
    ok(!W.run('tqs.cardOn') && w.includes('set builtSongs/' + id) && !w.some(p => /songDrafts/.test(p)) && songOf(W, id).song.kind === 'sheet',
      '"Publish it as a chord sheet": the switch off, the sheet published, no draft written');
    W.run('tqsDrop()');
  }

  /* ── D. a slowing end ── */
  {
    const W = await cardWorld();
    click(W, 'quick-new'); await settle(W.C);
    type(W, 'title', 'Made Up Slowing Song'); type(W, 'text', CARD_CHART);
    await recPick(W, 'rit');
    box(W, true); await worked(W);
    const h = html(W), u = W.run('tqcuNow().res.unsure');
    ok(u && u.from === 14 && u.to === 17 && (h.match(/data-tqc-unsure/g) || []).length === 1 && /Check bars 14–17 by ear\./.test(h) && /data-sb-act="tqc-listen"/.test(h) && noWarn(h),
      `a slowing end: ONE line "Check bars 14–17 by ear" with Listen there (${J(u)})`);
    click(W, 'tqc-listen');
    const a = W.audios.at(-1), d = W.run('tqcuNow().res.draft');
    ((a && a.on.loadedmetadata) || []).forEach(f => f());
    const want = Math.max(0, W.run(`sbBarTime(${J(d.beat)}, 14)`) - 2);
    const playing = !!a && W.run('tqcuPlay && tqcuPlay.mode') === 'listen' && Math.abs(a.currentTime - want) < 1e-6 && /data-sb-act="tqc-listen-stop"/.test(html(W));
    W.C.box.confirm = () => true;
    click(W, 'quick-new'); await settle(W.C);
    ok(playing && a && a.paused && W.run('tqcuPlay') === null, `"Listen there" plays from 2 s before bar 14 (${want.toFixed(2)} s), with a Stop; leaving the page stops it`);
    W.run('tqsDrop()');
  }

  /* ── E. Fix by hand ── */
  {
    const W = await cardWorld();
    click(W, 'quick-new'); await settle(W.C);
    type(W, 'title', 'Made Up Fixed Song'); type(W, 'artist', 'Made Up Band'); type(W, 'text', CARD_CHART);
    await recPick(W, 's100');
    box(W, true); await worked(W);
    const id = W.run('tqs.id'), m = W.mark(), audioId = W.run('tqs.rec.audio.id'), s = cardSong('s100');
    click(W, 'tqc-fix'); await settle(W.C);
    const w = W.since(m), up = upload(audioId, s.lev), d = draftOf(W, id);
    ok(J(w) === J(up.concat(['set songDrafts/' + id])) && d && d.auto && d.auto.text === CARD_CHART && d.beat && d.chart && W.run('tqs') === null && W.run('sbSel') === id && W.run('sbStepOn') >= 3
      && /open in the Song builder's 7 steps/.test(W.run('sbNote')),
      `Fix by hand on a new song: the recording uploaded, then its draft (with auto) in a transaction; the 7 steps open on it (step ${W.run('sbStepOn')})`);
    ok(!W.F.st.violations.length, 'Fix by hand: every write passed the rules');
  }
  {
    const W = A, m = W.mark();
    W.run(`sbSel = null; sbOpen(${J(aId)})`); await settle(W.C); await W.run('tqcuSettle()'); await settle(W.C);
    click(W, 'tqc-fix'); await settle(W.C);
    ok(W.since(m).length === 0 && W.run('tqs') === null && W.run('sbSel') === aId && W.run(`sbEditing.has(${J(aId)})`) && !W.run(`tqsOwns(${J(aId)})`),
      'Fix by hand on the published card, its stored draft unchanged: nothing written, the steps open, the page no longer owns the song');
    /* a save in the steps (the builder's own writer) drops auto */
    const m2 = W.mark();
    W.run(`(() => { const d = sbDrafts.get(${J(aId)}); if(d) d.unsaved = true; })()`);
    await W.run(`sbSaveSoon(${J(aId)}, 0)`); await settle(W.C);
    const d = draftOf(W, aId);
    ok(J(W.since(m2)) === J(['set songDrafts/' + aId]) && d && !('auto' in d), 'a save in the 7 steps: the builder\'s writer writes the draft without auto');
    const V = await again(W);
    V.run(`sbSel = null; sbOpen(${J(aId)})`); await settle(V.C);
    ok(V.run('tqs') === null && V.run('sbSel') === aId && !V.run(`tqsOwns(${J(aId)})`), 'saved in the steps, the song opens in the steps from then on (a fresh console), not on the page');
  }
  /* Friday check R1-2: Fix by hand on a song PUBLISHED AS A CHORD SHEET opens the steps (not the page again); left
     without a save, the page publishes the card over the draft Fix by hand wrote, and Fix by hand works again */
  {
    const W = await cardWorld();
    click(W, 'quick-new'); await settle(W.C);
    type(W, 'title', 'Made Up Sheet Song'); type(W, 'artist', 'Made Up Band'); type(W, 'text', CARD_CHART);
    await recPick(W, 's100');
    await publish(W);
    const id = W.run('tqs.id'), kind = (songOf(W, id) && songOf(W, id).song || {}).kind;
    box(W, true); await worked(W);
    const m = W.mark();
    click(W, 'tqc-fix'); await settle(W.C);
    const w = W.since(m), d = draftOf(W, id), page1 = W.run('tqs') !== null || /data-tqs-field/.test(W.C.grid._html);
    W.run('teacherSbPaint()'); await settle(W.C);
    ok(kind === 'sheet' && J(w) === J(['set songDrafts/' + id]) && d && d.auto && !page1 && W.run('tqs') === null && W.run('sbShowsSteps()') && W.run(`sbEditing.has(${J(id)})`),
      `Fix by hand on a song published as a chord sheet: its draft (with auto) written, the 7 steps painted at once (not the New song page first) and on the next paint (${J(w)}, page first ${page1})`);
    /* the stored copy read back from the store (as `again` does: the Song files reader needs a sign-in the sim has not) */
    W.C.box.__stored = fid => { const h = W.F.S.get('songFiles/' + fid); if(!h || h.state !== 'ready') throw { code: 'notready' }; const out = new Uint8Array(h.bytes); for(let i = 0; i < h.pieces; i++) out.set(W.F.S.get(`songFiles/${fid}/pieces/${i}`).data.u8, i * 900000); return out; };
    W.run('songFileLoadBytes = async fid => __stored(fid);');
    click(W, 'edit-done'); await settle(W.C);
    const base = W.run(`sbBaseOf(sbDrafts.get(${J(id)}))`);
    ok(W.run('tqs && tqs.id') === id && W.run('tqs.cardBase') === base, 'the steps left without a save: the New song page again, holding the draft Fix by hand wrote as its card draft');
    box(W, true); await worked(W);
    const m2 = W.mark();
    await publish(W);
    const w2 = W.since(m2), b2 = songOf(W, id), d2 = draftOf(W, id);
    ok(J(w2.slice().sort()) === J(tx(id).sort()) && b2 && b2.song && !b2.song.kind && d2 && d2.auto && !W.run('tqs.moved') && /as a practice card\./.test(W.run('tqs.done')),
      `then Publish with the switch on: the card published, its draft replaced in the same transaction (${J(w2)}; ${J(W.run('sbNote'))})`);
    const m3 = W.mark();
    click(W, 'tqc-fix'); await settle(W.C);
    W.run('teacherSbPaint()'); await settle(W.C);
    ok(W.since(m3).length === 0 && W.run('tqs') === null && W.run('sbShowsSteps()') && /open in the Song builder's 7 steps/.test(W.run('sbNote')),
      `and Fix by hand again: nothing to write, the steps open (${J(W.run('sbNote'))})`);
  }
  /* Jonathan, 2026-12-12 ("fix the one rare thing with your rec"): a song published as a CHORD SHEET whose draft was then
     SAVED in the 7 steps (no auto) opens in the steps from then on, never on the page (which refused its card Publish and
     Fix by hand as "changed in another tab"); "← The published song" goes back to the list, the draft kept */
  {
    const W = await cardWorld();
    click(W, 'quick-new'); await settle(W.C);
    type(W, 'title', 'Made Up Saved Sheet'); type(W, 'artist', 'Made Up Band'); type(W, 'text', CARD_CHART);
    await recPick(W, 's100');
    await publish(W);
    const id = W.run('tqs.id');
    box(W, true); await worked(W);
    click(W, 'tqc-fix'); await settle(W.C);
    W.run(`(() => { const d = sbDrafts.get(${J(id)}); if(d) d.unsaved = true; })()`);
    await W.run(`sbSaveSoon(${J(id)}, 0)`); await settle(W.C);
    const d = draftOf(W, id), kind = (songOf(W, id) && songOf(W, id).song || {}).kind;
    click(W, 'edit-done'); await settle(W.C);
    ok(kind === 'sheet' && d && !('auto' in d) && W.run('sbSel') === null && W.run('tqs') === null && /draft is kept/.test(W.run('sbNote')) && !!draftOf(W, id),
      `a chord sheet's draft saved in the 7 steps, then "← The published song": back to the list, the draft kept (${J(W.run('sbNote'))})`);
    const m = W.mark();
    W.run(`sbOpen(${J(id)})`); await settle(W.C);
    ok(W.since(m).length === 0 && W.run('tqs') === null && W.run('sbShowsSteps()') && W.run(`sbEditing.has(${J(id)})`) && !/data-tqs-field/.test(W.C.grid._html),
      'picked again: it opens in the 7 steps, not on the New song page, nothing written');
    const V = await again(W);
    V.run(`sbSel = null; sbOpen(${J(id)})`); await settle(V.C);
    ok(V.run('tqs') === null && V.run('sbShowsSteps()') && !V.run(`tqsOwns(${J(id)})`), 'and in a fresh console: the steps, not the page');
  }
  /* every store's writes into the sim's over-all checks (allowed paths, the reserved id), and its rules check */
  worlds.forEach(W => done(W));
}
/* sameSet, as the sim's */
function sameSet(a, b){ return J([...a].sort()) === J([...b].sort()); }

/* Broken copies of teacher-quicksong-cardui.js and teacher-quicksong.js: each must turn a card case red. */
export const CARD_BREAKS = [
  ['the card switch on by default', "    cardOn: false, cardAns: {},", "    cardOn: true, cardAns: {},", 'teacher-quicksong.js'],
  ['the card draft not written with the song', "if(card) tx.set(dref,", "if(false) tx.set(dref,", 'teacher-quicksong.js'],
  ['a sheet keeps the old card draft', "else if(cardBase != null) tx.delete(dref);", "else if(false) tx.delete(dref);", 'teacher-quicksong.js'],
  ['the stored draft not reused on reopening', "  if(k && k.key === key) return { state: 'done', key, res: k.res };\n", '', 'teacher-quicksong-cardui.js'],
  ['the taps not handed to the engine', "    tqcuAnswer({ taps });", "    tqcuAnswer({});", 'teacher-quicksong-cardui.js'],
  ['the slowing end not flagged (test 2 off)', 'off = own > 0 ? best / own > TQCU_UNSURE_GAIN : best > 0;', 'off = false;', 'teacher-quicksong-cardui.js'],
  ['Listen there from the bar itself', 'sbBarTime(beat, r.unsure.from) - TQCU_LISTEN_LEAD', 'sbBarTime(beat, r.unsure.from)', 'teacher-quicksong-cardui.js'],
  ['Fix by hand without auto', "out = Object.assign({}, sbDraftDoc(H), { auto: tqcuAutoOf() })", "out = Object.assign({}, sbDraftDoc(H))", 'teacher-quicksong-cardui.js'],
  ['a hand-saved song still opened on the page', "if(!d || !p || !p.doc || d.stale || !d.auto ||", "if(!d || !p || !p.doc || d.stale ||", 'teacher-quicksong-cardui.js'],
];
