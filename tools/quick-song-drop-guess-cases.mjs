/* quick-song-drop-guess-cases.mjs — block 17 of tools/quick-song-console-sim.mjs: Jonathan's three asks of 2026-12-10 on
   the Quick song page, run in the sim's console (tools/sb-world.mjs: every teacher-*.js part in a Node vm, the stub
   Firestore), with made-up titles, charts, files and words only.

   WHAT IS PROVED, each with what the store saw (nothing until Publish):
     A. "allow drag/drop on quick song" (teacher-quicksong.js, tqsDropFiles): the hints say a pdf or an mp3 can be
        dropped; the window's listeners are in the CAPTURE phase (dragenter, dragover, drop; bound once); a drop of files
        on the page is taken once (preventDefault and stopPropagation, so the browser opens nothing and the file input
        under it does not take it too), a dragover outlines the page (.tqs-dropping, gone after TQS_DROP_GLOW_MS), a
        drag of text or a drag while the page is not on screen is left alone; a pdf is read into the box, an mp3
        levelled as the recording; both in one drop, the pdf read to its end first (whatever their order), then the mp3;
        another file named in a line (escaped) saying what to drop; a second pdf or mp3 named as not taken; while the
        page is busy (an mp3 levelled, a pdf read) a drop takes nothing and says to wait.
     B. "leave out cuss words" (teacher-quicksong-lyrics.js, tqsCussMask over TQS_WORDS_CUSS): English and Spanish
        words, their endings, any case, with or without accents, masked whole with the punctuation around them kept;
        words that hold one inside a longer word, and everyday words left off the list on purpose, untouched; the words
        heard come into the box masked, each line and its time kept, and the words masked listed with their times.
     C. "it is forcing me to put a chord chart" (teacher-quicksong-listen.js): the words heard put into a box with no
        chord line get the chords guessed by listening over them (tqlChordsOverWords on tqlGuess), and the song then
        places its chords in time and publishes (quickSongCheck passes); a box changed before the guess came back is not
        overwritten; "Guess the chords by listening" (with a recording and no chord line only) fills an empty box with
        the chords alone, asks before touching a box with text (in place of, under, nowhere; asked again if the box
        changes under the question, however often the block is drawn while typing goes on; its first line quoted escaped),
        and the song publishes. */
import { lyWorldOf } from './quick-song-lyrics-cases.mjs';

export async function dropGuessCases(x){
  const { root, world, settle, click, type, pick, ok, done, fileOf, SRC, SRC_SEC, LEVELLED, sha, music, MUSIC_TRUTH, near, listened, publish, fakePdfjs, pdfFile, words } = x;
  const J = JSON.stringify;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const PDF_PAGES = { 'dropchart   ': [words([[100, [[50, 'G'], [110, 'D']]], [115, [[50, 'Made'], [80, 'up'], [100, 'words'], [140, 'here']]]])] };
  const pdfjs = W => { W.C.box.__pdfjs = fakePdfjs(PDF_PAGES); W.run('pcSheetLoadPdfjs = async () => __pdfjs; sbPdfPageItems = async page => page.items;'); };
  const drop = async (W, files) => { W.C.box.__files = files; await W.run('tqsDropFiles(__files)'); await settle(W.C); };
  const dropNote = W => W.run('tqs.dropNote');
  const PDF_TEXT = 'G         D\nMade up words  here';
  const textFile = name => ({ name, size: 5, type: 'text/plain', arrayBuffer: async () => new ArrayBuffer(5) });

  /* 17a. Files dropped on the page */
  {
    const W = await world(root);
    pdfjs(W);
    click(W, 'quick-new'); await settle(W.C);
    type(W, 'title', 'Dropped Made Up');
    const h0 = W.run('tqsPageHtml()');
    ok(/its text goes into the box\. Or drop it on this page\./.test(h0) && /\(up to 6 minutes\), or drop it on this page</.test(h0),
      'the drop: the pdf hint and the mp3 box both say the file can be dropped on this page');
    /* the window's listeners: capture phase, bound once */
    const seen = [];
    W.C.box.addEventListener = (t, fn, cap) => seen.push([t, fn && fn.name, cap]);
    W.run('tqsDropBound = false; tqsDropBind(); tqsDropBind();');
    W.C.box.addEventListener = () => {};
    ok(J(seen) === J([['dragenter', 'tqsFileDrag', true], ['dragover', 'tqsFileDrag', true], ['drop', 'tqsFileDrop', true]]),
      `the drop: dragenter, dragover and drop listened for on the window in the CAPTURE phase, once (${J(seen)})`);
    /* the events: a drag of files over the page on screen, a drop, a drag of text, the page not on screen */
    const page = { cls: new Set(), querySelector: () => null, classList: null };
    page.classList = { toggle: (c, on) => { if(on) page.cls.add(c); else page.cls.delete(c); }, remove: c => page.cls.delete(c), add: c => page.cls.add(c) };
    const doc = W.C.box.document, q0 = doc.querySelector;
    let onScreen = true;
    doc.querySelector = s => s === '[data-tqs]' && onScreen ? page : q0(s);
    const ev = (types, files) => ({ dataTransfer: { types, files, dropEffect: 'none' }, pd: 0, sp: 0, preventDefault(){ this.pd++; }, stopPropagation(){ this.sp++; } });
    let m = W.mark();
    const over = ev(['Files'], []);
    W.C.box.__ev = over; W.run('tqsFileDrag(__ev)');
    const glowed = page.cls.has('tqs-dropping');
    await wait(W.run('TQS_DROP_GLOW_MS') + 80);
    ok(over.pd === 1 && over.dataTransfer.dropEffect === 'copy' && glowed && !page.cls.has('tqs-dropping'),
      'a file dragged over the page: taken (preventDefault, "copy"), the page outlined (.tqs-dropping), the outline gone once the drag stops');
    const dr = ev(['Files'], [pdfFile('made-up-chart.pdf', 'dropchart')]);
    W.C.box.__ev = dr; W.run('tqsFileDrop(__ev)'); await settle(W.C);
    ok(dr.pd === 1 && dr.sp === 1 && W.run('tqs.text') === PDF_TEXT && !page.cls.has('tqs-dropping'),
      `a pdf dropped on the page: taken once (the browser opens nothing, the file input under it does not take it too), read into the box ("${W.run('tqs.text').replace(/\n/g, ' / ')}")`);
    const tx = ev(['text/plain'], []), gone = ev(['Files'], [pdfFile('made-up-chart.pdf', 'dropchart')]);
    W.C.box.__ev = tx; W.run('tqsFileDrag(__ev)'); W.run('tqsFileDrop(__ev)');
    onScreen = false;
    W.C.box.__ev = gone; W.run('tqsFileDrag(__ev)'); W.run('tqsFileDrop(__ev)');
    onScreen = true;
    ok(tx.pd === 0 && tx.sp === 0 && gone.pd === 0 && gone.sp === 0, 'a drag of text (inside the chart box), and a drop while the page is not on screen: left alone');
    doc.querySelector = q0;
    /* an mp3 dropped: the recording */
    await drop(W, [fileOf('made-up-drop.mp3', SRC.A, SRC_SEC.A)]);
    ok(W.run('tqs.rec && tqs.rec.audio.sha256') === sha(LEVELLED.A) && /^Levelled: /.test(W.run('tqs.recNote')) && !dropNote(W),
      'an mp3 dropped: levelled as the recording, as a picked one is');
    /* both at once, the mp3 first in the list: the pdf read to its end, then the mp3 */
    click(W, 'quick-new'); await settle(W.C);
    W.run(`window.__order = []; window.__rp = tqsReadPdf; window.__pm = tqsPickMp3;
      tqsReadPdf = async f => { __order.push('pdf ' + f.name); await __rp(f); __order.push('pdf read'); };
      tqsPickMp3 = async f => { __order.push('mp3 ' + f.name); await __pm(f); };`);
    await drop(W, [fileOf('made-up-b.mp3', SRC.B, SRC_SEC.B), pdfFile('made-up-chart.pdf', 'dropchart')]);
    const order = W.run('__order.slice()');
    W.run('tqsReadPdf = __rp; tqsPickMp3 = __pm;');
    ok(J(order) === J(['pdf made-up-chart.pdf', 'pdf read', 'mp3 made-up-b.mp3']) && W.run('tqs.text') === PDF_TEXT && W.run('tqs.rec && tqs.rec.audio.sha256') === sha(LEVELLED.B),
      `a pdf and an mp3 in one drop (the mp3 first): ${order.join(' → ')}`);
    /* other files, and a second pdf or mp3 */
    await drop(W, [textFile('notes <b>x</b>.txt')]);
    const hn = W.run('tqsPageHtml()');
    ok(dropNote(W) === '"notes <b>x</b>.txt" is not a pdf or an mp3: drop a pdf (the chart) or an mp3 (the recording).'
      && /data-tqs-dropnote>"notes &lt;b&gt;x&lt;\/b&gt;\.txt" is not a pdf/.test(hn) && !/<b>x<\/b>/.test(hn),
      'another file: a line naming it (escaped) and saying what to drop');
    const before = W.run('tqs.text');
    await drop(W, [pdfFile('one.pdf', 'dropchart'), pdfFile('two.pdf', 'dropchart'), textFile('a.doc'), textFile('b.png')]);
    ok(dropNote(W) === '"a.doc" and "b.png" are not a pdf or an mp3: drop a pdf (the chart) or an mp3 (the recording). One pdf a drop: "two.pdf" was not read.'
      && W.C.box.confirms.some(c => /^Put the text of one\.pdf in the box/.test(c)) && W.run('tqs.text') === before,
      `two pdfs and two other files: the first pdf read (it asks before replacing the box), the rest named: "${dropNote(W).slice(0, 90)}…"`);
    /* busy: nothing taken */
    W.run("sbBusy = 'level';");
    const recWas = W.run('tqs.rec && tqs.rec.audio.id');
    await drop(W, [fileOf('made-up-a.mp3', SRC.A, SRC_SEC.A)]);
    const busy1 = dropNote(W);
    W.run("sbBusy = ''; tqs.pdfReading = true;");
    await drop(W, [pdfFile('one.pdf', 'dropchart'), pdfFile('two.pdf', 'dropchart')]);
    const busy2 = dropNote(W);
    W.run('tqs.pdfReading = false;');
    ok(busy1 === 'Wait: the recording is being levelled. Nothing was taken from the drop; drop it again when it is done.'
      && busy2 === 'Wait: the pdf is being read. Nothing was taken from the drop; drop them again when it is done.' && W.run('tqs.rec && tqs.rec.audio.id') === recWas && W.run('tqs.text') === before,
      'a drop while the page is busy (an mp3 levelled, a pdf read): nothing taken, a line says to wait');
    ok(W.since(m).length === 0, 'files dropped: nothing written to the store');
    done(W);
  }

  /* 17b. Cuss words and slurs masked in the words heard (TQS_WORDS_CUSS) */
  {
    const W = await world(root);
    const mask = t => W.run('tqsCussMask')(t);
    const HITS = ['fuck', 'Fucking', 'MOTHERFUCKER', 'motherfuckers', 'fucked', 'shit', 'bullshit', 'shitty', 'bitch', 'bitches', 'asshole', 'dumbass',
      'pissed', 'bastards', 'cunt', 'sluts', 'whore', 'nigga', 'niggers', 'faggot', 'retarded', 'pussy',
      'puta', 'putas', 'PUTO', 'hijueputa', 'pendejo', 'pendejos', 'Pendeja', 'chingada', 'chingón', 'Chinga', 'chingadera', 'cabrón', 'cabrones', 'CABRÓN', 'cabron',
      'joder', 'jodido', 'mierda', 'coño', 'COÑO', 'verga', 'culero', 'maricón', 'maricones', 'carajo', 'pinche', 'gilipollas', 'cojones', 'malparido'];
    const missed = HITS.filter(w => { const r = mask(w); return r.text !== '***' || J(r.words) !== J([w]); });
    ok(!missed.length, `cuss words and slurs masked, English and Spanish, with their endings, in any case, with or without accents: ${HITS.length - missed.length} of ${HITS.length}${missed.length ? ' ✗ ' + missed.join(', ') : ''}`);
    const PUNCT = [['¡Pendejo!', '¡***!'], ['"Shit," she said.', '"***," she said.'], ["Fuckin' hell, it's late", "***' hell, it's late"], ['mother-fucker (yeah)', 'mother-*** (yeah)'], ['¿Qué carajos haces?', '¿Qué *** haces?'], ['cabrón,cabrón', '***,***']];
    const pbad = PUNCT.filter(([a, b]) => mask(a).text !== b);
    ok(!pbad.length, `only the word is masked, the punctuation and the words around it kept: ${PUNCT.length - pbad.length} of ${PUNCT.length} lines${pbad.length ? ' ✗ ' + J(pbad.map(([a]) => mask(a).text)) : ''}`);
    const KEEP = ['class', 'classic', 'assume', 'assassin', 'bass', 'passage', 'embarrass', 'Scunthorpe', 'cocktail', 'shiitake', 'hello', 'Dickens', 'therapist', 'Mississippi',
      'spice', 'Niger', 'document', 'putting', 'computer', 'pussycat', 'damn', 'Damn', 'dammit', 'damnit', 'goddamn', 'Goddamned', 'goddammit', 'hell', 'crap', 'damned', 'dick', 'cock', 'hoe', 'prick',
      'computadora', 'disputa', 'disputas', 'pitón', 'reputación', 'imputar', 'culpa', 'culto', 'cabra', 'chino', 'cono', 'carajillo', 'vergüenza', 'pendiente',
      'zorra', 'coger', 'concha', 'polla', 'pito', 'negro', 'gallo', 'huevo', 'perra'];
    const hit = KEEP.filter(w => mask(w).text !== w || mask('Una línea con ' + w + ' en medio.').text !== 'Una línea con ' + w + ' en medio.');
    ok(!hit.length, `never masked: a word that holds one inside it, and everyday words left off the list on purpose: ${KEEP.length - hit.length} of ${KEEP.length} untouched${hit.length ? ' ✗ ' + hit.join(', ') : ''}`);
    done(W);
  }

  /* 17c. The words heard: masked in the box, and the chords guessed by listening over them (a box with no chord line) */
  {
    const L = await lyWorldOf(x), { W } = L;
    const dec = music(W);
    click(W, 'quick-new'); await settle(W.C);
    type(W, 'title', 'Words And Chords');
    pick(W, 'mp3', fileOf('made-up-song.mp3', SRC.A, SRC_SEC.A)); await settle(W.C);
    const m = W.mark();
    const LINES = [{ text: 'Made up words for a fuckin\' song', start: 3, end: 6 }, { text: 'Otra línea, pendejo, inventada', start: 6, end: 9 }];
    const id = await L.start();
    L.deliver({ gc: 'lyrics', type: 'done', id, lang: 'es', text: LINES.map(l => l.text).join('\n'), lines: LINES, dropped: [{ text: 'Thanks for watching, shit', start: 11, why: 'credit' }] });
    await settle(W.C); await wait(5); await settle(W.C);
    const guess = await W.run('tqsGuessGet(tqs)'), at = W.run('tqs.wordsAt'), text = W.run('tqs.text');
    const masked = [{ text: 'Made up words for a ***\' song', start: 3, end: 6 }, { text: 'Otra línea, ***, inventada', start: 6, end: 9 }];
    ok(J(at.lines) === J(masked) && J(W.run('qsWordsLines(tqs.text)')) === J(masked.map(l => l.text)),
      'the words heard come into the box masked: each line and its start and end kept, only the word masked, its punctuation kept');
    const lh = W.run('tqsPageHtml()'), list = (lh.match(/<div class="tqs-note" data-tqs-wordsmasked>([\s\S]*?)<\/div>/) || [])[1] || '';
    ok(/^Shown as \*\*\* in the box, as cuss words or slurs \(type back any that was heard wrong\):<ul><li>0:03 “fuckin”<\/li><li>0:06 “pendejo”<\/li><\/ul>$/.test(list)
      && /2 words shown as \*\*\*, as cuss words or slurs \(listed below\)\./.test(W.run('tqs.words.line')) && /“Thanks for watching, \*\*\*”/.test(lh),
      'the words masked listed under the result with their times, the line counts them, and a line left out as made up is masked too');
    ok(text === W.run('tqlChordsOverWords')(masked, guess) && J(guess.map(c => c.name)) === J(['G', 'C', 'D', 'Em', 'G', 'C', 'D', 'Em']) && near(guess.map(c => c.start), MUSIC_TRUTH) === 8,
      `no chord line after the words: the chords guessed by listening (${guess.map(c => c.name).join(' ')}, 8 of 8 within 0.5 s) put over them: ${J(text).slice(0, 140)}`);
    ok(/with the chords guessed by listening over them\. The chords are a first guess \(major and minor only\): check each one against the song\./.test(W.run('tqs.words.line')) && W.run('tqs.wordsAt.chords') === true,
      'the line says the chords were guessed by listening, and to check them');
    await listened(W);
    const tm = W.run('tqsListenNow()');
    ok(tm.state === 'ok' && W.run('quickSongCheck(tqs.id, tqsDocOf()).length') === 0 && W.since(m).length === 0,
      `the chords guessed are then placed in time as any chart's (${tm.state}, confidence ${tm.conf}); quickSongCheck passes; nothing written yet`);
    await publish(W);
    const sid = W.run('tqs.id'), stored = W.F.S.get('builtSongs/' + sid);
    ok(stored && stored.song.text === W.run('tqsTextOf(tqs.text)') && Array.isArray(stored.song.times) && W.run('quickSongCheck')(sid, stored).length === 0 && W.run('tqs.listed'),
      'Publish writes the song as the box holds it, chords guessed and times placed');
    /* a box typed in before the guess came back: nothing replaced */
    click(W, 'tqs-another'); await settle(W.C);
    type(W, 'title', 'Typed Meanwhile');
    pick(W, 'mp3', fileOf('made-up-song.mp3', SRC.A, SRC_SEC.A)); await settle(W.C);
    W.run('window.__gg = tqsGuessGet; tqsGuessGet = () => new Promise(r => { window.__ggDone = r; });');
    const id2 = await L.start();
    L.deliver({ gc: 'lyrics', type: 'done', id: id2, lang: 'en', text: 'Made up words', lines: [{ text: 'Made up words', start: 3, end: 6 }] }); await settle(W.C);
    type(W, 'text', 'Made up words\nTyped meanwhile');
    await W.run("typeof __ggDone === 'function' ? __ggDone(__gg(tqs)) : null"); await settle(W.C); await wait(5);
    W.run('tqsGuessGet = __gg;');
    ok(W.run('tqs.text') === 'Made up words\nTyped meanwhile' && /The box was changed before the chords were guessed, so none were put over the words/.test(W.run('tqs.words.line')),
      'a box typed in before the guess came back: nothing replaced, the line says so');
    done(W);
  }

  /* 17d. "Guess the chords by listening" */
  {
    const W = await world(root);
    music(W);
    click(W, 'quick-new'); await settle(W.C);
    type(W, 'title', 'Guessed Made Up');
    const h0 = W.run('tqsPageHtml()');
    ok(!/tqs-guess-go/.test(h0) && /data-tqs-guess hidden/.test(h0), 'the guess: no recording, no button');
    pick(W, 'mp3', fileOf('made-up-song.mp3', SRC.A, SRC_SEC.A)); await settle(W.C);
    const h1 = W.run('tqsPageHtml()');
    type(W, 'text', '[Verse]\nG  C\nWords');
    const h2 = W.run('tqsPageHtml()');
    type(W, 'text', '');
    ok(/data-sb-act="tqs-guess-go">Guess the chords by listening</.test(h1) && !/tqs-guess-go/.test(h2) && /data-tqs-guess hidden/.test(h2),
      'with a recording: "Guess the chords by listening" while the box has no chord line, gone once it has one');
    const m = W.mark();
    click(W, 'tqs-guess-go'); await settle(W.C); await wait(5); await settle(W.C);
    const t1 = W.run('tqs.text'), g1 = W.run('tqs.guess.line');
    ok(t1 === 'G   C   D   Em\nG   C   D   Em' && g1 === '8 chords guessed by listening put in the chart box, 4 a row. They are a first guess: check each one against the song, and put the words under them.'
      && /data-tqs-guessline>8 chords guessed by listening/.test(W.run('tqsPageHtml()')) && !/tqs-guess-go/.test(W.run('tqsPageHtml()')),
      `an empty box: filled with the chords heard, 4 a row (${J(t1)}), the line says they are guessed and to check them`);
    await listened(W);
    const tm = W.run('tqsListenNow()'), dd = W.run('tqsDocOf()');
    ok(tm.state === 'ok' && near(dd.song.times, MUSIC_TRUTH) === 8 && W.run('quickSongCheck(tqs.id, tqsDocOf()).length') === 0 && W.since(m).length === 0,
      `the chords alone are placed in time (${near(dd.song.times, MUSIC_TRUTH)} of 8 within 0.5 s) and quickSongCheck passes; nothing written yet`);
    const m2 = W.mark();
    await publish(W);
    const sid = W.run('tqs.id'), w = W.since(m2);
    ok(w.includes('set builtSongs/' + sid) && w.includes('set builtSongsMeta/list') && W.F.S.get('builtSongs/' + sid).song.text === t1 && W.run('tqs.listed'),
      'Publish works for a box filled only by the guess (no words at all)');
    /* a box with text: asked first */
    click(W, 'tqs-another'); await settle(W.C);
    const m3 = W.mark();
    type(W, 'title', 'Asked Made Up');
    pick(W, 'mp3', fileOf('made-up-song.mp3', SRC.A, SRC_SEC.A)); await settle(W.C);
    const TYPED = '<img src=x onerror=alert(1)> typed words, no chords\nA second typed line';
    type(W, 'text', TYPED);
    const ask = async () => { click(W, 'tqs-guess-go'); await settle(W.C); await wait(5); await settle(W.C); return W.run('tqsPageHtml()'); };
    const q = await ask();
    ok(W.run('tqs.text') === TYPED && W.run('tqs.guess.state') === 'ask' && /8 chords guessed\. The chart box already has 2 lines<\/b> \(it starts “&lt;img src=x onerror=alert\(1\)&gt; typed words, no chords”\)\. Where do the chords go\?/.test(q)
      && !/<img/.test(q) && /data-sb-act="tqs-guess-replace">In place of the box's 2 lines \(they are replaced\)</.test(q) && /data-sb-act="tqs-guess-under">Under them</.test(q) && /data-sb-act="tqs-guess-keep">Nowhere: keep the box as it is</.test(q),
      'a box with text: not touched; a question naming its 2 lines and its first line (escaped): "In place of", "Under them", "Nowhere"');
    click(W, 'tqs-guess-keep'); await settle(W.C);
    ok(W.run('tqs.text') === TYPED && W.run('tqs.guess.line') === 'The box is as it was.', '"Nowhere": the box as it was');
    await ask();
    type(W, 'text', TYPED + '\nA third line typed later');
    click(W, 'tqs-guess-replace'); await settle(W.C);
    const again = W.run('tqsPageHtml()');
    ok(W.run('tqs.text') === TYPED + '\nA third line typed later' && /The chart box changed since the question was asked/.test(again) && /The chart box already has 3 lines<\/b>/.test(again),
      'the box typed in under the question: "In place of" replaces nothing, the question asked again with 3 lines');
    click(W, 'tqs-guess-under'); await settle(W.C);
    ok(W.run('tqs.text') === TYPED + '\nA third line typed later\n\nG   C   D   Em\nG   C   D   Em' && /, under what was there, 4 a row/.test(W.run('tqs.guess.line')),
      '"Under them": the chords after a blank line under the box\'s text');
    type(W, 'text', TYPED);
    await ask();
    click(W, 'tqs-guess-replace'); await settle(W.C);
    ok(W.run('tqs.text') === 'G   C   D   Em\nG   C   D   Em', '"In place of": the box holds the chords alone');
    /* the block is drawn again while typing goes on (tqsRefresh on every key): the question still names the box as it
       was asked, and an answer after the typing is asked again, never acted on */
    type(W, 'text', TYPED);
    await ask();
    const block = { html: [], set outerHTML(v){ this.html.push(String(v)); } }, d = W.C.box.document, q1 = d.querySelector;
    const pageStub = { querySelector: () => null };
    d.querySelector = sel => sel === '[data-tqs-guess]' ? block : sel === '[data-tqs]' ? pageStub : q1(sel);
    type(W, 'text', TYPED + '\nTyped while the question shows');
    type(W, 'text', TYPED + '\nTyped while the question shows\nAnd one more');
    click(W, 'tqs-guess-replace'); await settle(W.C);
    d.querySelector = q1;
    ok(block.html.length === 2 && /The chart box already has 2 lines<\/b>/.test(block.html[0]) && W.run('tqs.text') === TYPED + '\nTyped while the question shows\nAnd one more'
      && /The chart box changed since the question was asked/.test(block.html.at(-1)) && /already has 4 lines<\/b>/.test(block.html.at(-1)),
      `the question drawn again while typing goes on (once: the second key draws nothing new; ${block.html.length} draws with the answer): it still names the 2 lines it asked about, and "In place of" after the typing asks again (4 lines), replacing nothing`);
    click(W, 'tqs-guess-keep'); await settle(W.C);
    ok(W.since(m3).length === 0, 'the guess, asked and answered three ways: nothing written');
    done(W);
  }
}

/* Broken copies (tools/quick-song-console-sim.mjs --breaks): each must turn a case above red. */
const Q = 'teacher-quicksong.js', P = 'teacher-quicksong-lyrics.js', S = 'teacher-quicksong-listen.js';
export const DROP_GUESS_BREAKS = [
  ['the drop: listened for in the bubbling phase', "window.addEventListener('drop', tqsFileDrop, true);", "window.addEventListener('drop', tqsFileDrop);", Q],
  ['the drop: the browser left to open a dropped file', '  if(!page) return;\n  e.preventDefault();\n  e.stopPropagation();', '  if(!page) return;\n  e.stopPropagation();', Q],
  ['the drop: also taken by the file input under it', '  e.preventDefault();\n  e.stopPropagation();\n', '  e.preventDefault();\n', Q],
  ['the drop: a drag of text taken', "  if(!tqs || !teacherSfIsFileDrag(e) || typeof document === 'undefined') return null;", "  if(!tqs || typeof document === 'undefined') return null;", Q],
  ['the drop: no outline while a file is dragged', "  if(page.classList) page.classList.toggle('tqs-dropping', on);", '', Q],
  ['the drop: the mp3 not waiting for the pdf', '  if(pdfs.length) await tqsReadPdf(pdfs[0]);', '  if(pdfs.length) tqsReadPdf(pdfs[0]);', Q],
  ['the drop: taken while the page is busy', '  if(sbBusy || me.pdfReading){\n    const what', '  if(false){\n    const what', Q],
  ['the drop: another file not named', '  if(other.length) say.push(', '  if(false) say.push(', Q],
  ['the drop: its line drawn unescaped', '${escHtml(tqs.dropNote)}', '${tqs.dropNote}', Q],
  ['cuss words: not masked', 'if(!TQS_WORDS_CUSS_RE.test(tqsCussKey(w))) return w;', 'return w;', P],
  ['cuss words: matched inside longer words', "new RegExp('^(?:' + TQS_WORDS_CUSS.join('|') + ')$')", "new RegExp('(?:' + TQS_WORDS_CUSS.join('|') + ')')", P],
  ['cuss words: accents kept (cabrón not masked)', "function tqsCussKey(w){ return String(w).toLowerCase().normalize('NFD').replace(/[\\u0300-\\u0302\\u0304-\\u036f]/g, '').normalize('NFC'); }", 'function tqsCussKey(w){ return String(w).toLowerCase(); }', P],
  ['cuss words: ñ taken off too (cono masked)', '/[\\u0300-\\u0302\\u0304-\\u036f]/g', '/[\\u0300-\\u036f]/g', P],
  ['cuss words: upper case not masked', 'return String(w).toLowerCase().normalize', 'return String(w).normalize', P],
  ['cuss words: the masked not listed', "    + (w && w.masked && w.masked.length && (w.state === 'ask' || w.state === 'done') ? tqsWordsMaskedHtml(w.masked) : '')\n", '', P],
  ['cuss words: a line left out as made up not masked', "  w.dropped.forEach(d => { d.text = tqsCussMask(d.text).text; });\n", '', P],
  ['the guess: no chords over words in a box with no chord line', "chords = !!me.rec && !tqsHasChordLine(me.text);", 'chords = false;', P],
  ['the guess: chords put over a box changed meanwhile', '  if(me.text !== filled){', '  if(false){', P],
  ['the guess: the button fills a box with text without asking', "  if(!String(me.text).trim()){ tqsGuessFill(me, g, 'replace'); return; }", "  tqsGuessFill(me, g, 'replace'); return;", S],
  ['the guess: an answer acted on a box changed under the question', "if((act === 'tqs-guess-replace' || act === 'tqs-guess-under') && String(me.text) !== g.askedOn){", "if(false){", S],
  ['the guess: the question re-anchored on every redraw', 'function tqsGuessAskHtml(g){\n', 'function tqsGuessAskHtml(g){\n  g.askedOn = String(tqs.text);\n', S],
  ['the guess: the block drawn again on every key', '  if(tqsGuessDrawn.el === el && tqsGuessDrawn.markup === html) return;\n', '', S],
  ['the guess: the button shown with a chord line', "  const btn = tqsHasChordLine(tqs.text) ? '' : ", '  const btn = ', S],
  ['the guess: the question\'s first line unescaped', "(it starts “${escHtml(first.length > 60 ? first.slice(0, 60) + '…' : first)}”). Where do the chords go?", "(it starts “${first}”). Where do the chords go?", S],
];
