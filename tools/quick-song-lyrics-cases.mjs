/* quick-song-lyrics-cases.mjs — block 16 of tools/quick-song-console-sim.mjs: the words by listening on the Quick
   song page (teacher-quicksong-lyrics.js, quick songs stage 4, 2026-12-10), with a MADE-UP words tab.

   The console is the sim's own (tools/sb-world.mjs: every teacher-*.js part in a Node vm, the stub Firestore). The
   words tab (lyrics.html) is not run here: window.open hands back a made-up tab that records every message the page
   posts to it, and the case sends the tab's answers to the page's own 'message' listener (window.addEventListener,
   caught when the page binds it), each with a source and an origin, as the browser would. The real lyrics.html is
   walked in headless Chrome with a stand-in engine by tools/quick-song-console-shots.mjs.

   WHAT IS PROVED, each case with what the store saw (nothing: this part writes nothing): no recording, no button; with
   one, the button, the language choice (Auto first and chosen; English, Spanish) and the two plain lines; the press
   opens lyrics.html#console in the tab named gc-lyrics and asks it "hello" with this site's origin until it answers;
   no job before 'ready'; the job carries a COPY of the levelled bytes (moved, the tab's own copy kept), the language
   and the file's name; a message from another window, another origin, or with another job's id is not read; the
   status line follows the tab's, escaped; the words into an EMPTY box at once, with each line's start second kept in
   page state only (never in the doc); the lines the tab left out listed under the result (escaped, timed, with why;
   also when no words were heard; a list that is not clean read bounded: review 6, R6-2); a box with text: a question naming its line count and first line, then "in
   place of", "under them" (the line where the words begin kept) or "nowhere"; typed in while it shows, the question
   asked again with the new count, never acted on (review 6, R6-4); no words heard: said, the box left; words
   the chart refuses (a hidden character): refused; the tab's error line shown, escaped; the language chosen (Spanish)
   goes with the job, an unknown value is Auto; Cancel, leaving the page, another mp3 and the recording removed each
   tell the tab to stop (cancel, with the job's id) and drop the result (a late 'done' changes nothing); a pop-up
   blocked: said; a tab that never answers: said after TQS_WORDS_WAITS.ready; the tab closed while it works: said; the tab reloaded or
   silent past TQS_WORDS_WAITS.quiet while it works: said (review 6, R6-10); a
   published song whose recording is only stored: its bytes read back (songFileLoadBytes, stubbed) and handed over, and
   a read that fails is said in plain words. Made-up titles, charts and words only. */

const ORIGIN = 'http://sim';
const WORDS_EN = { text: 'Morning light across the kitchen floor\nCoffee cooling by the door\n\nOh, the river knows my name',
  lines: [{ text: 'Morning light across the kitchen floor', start: 4.1 }, { text: 'Coffee cooling by the door', start: 8.6 }, { text: '', start: null }, { text: 'Oh, the river knows my name', start: 21 }] };
const WORDS_WORDS = WORDS_EN.lines.filter(l => l.text).map(l => l.text);

/* One console with the made-up words tab (also block 17's, tools/quick-song-drop-guess-cases.mjs). */
export async function lyWorldOf(x){
  const { root, world, settle, click } = x;
  const W = await world(root);
  const box = W.C.box;
  box.location.origin = ORIGIN;
  box.__msgFns = [];
  box.addEventListener = (t, fn) => { if(t === 'message') box.__msgFns.push(fn); };
  const tab = { closed: false, sent: [], postMessage(msg, origin, transfer){ tab.sent.push({ msg, origin, transfer }); } };
  box.__opened = []; box.__block = false;
  box.open = (url, name) => { box.__opened.push([url, name]); return box.__block ? null : tab; };
  W.run('TQS_WORDS_WAITS.ready = 400; TQS_WORDS_WAITS.hello = 15; TQS_WORDS_WAITS.watch = 15;');
  const deliver = (data, o = {}) => { for(const fn of box.__msgFns) fn({ data, source: o.source === undefined ? tab : o.source, origin: o.origin || ORIGIN }); };
  const sent = type => tab.sent.filter(s => s.msg && s.msg.type === type);
  const html = () => W.run('tqsPageHtml()');
  const st = () => W.run('tqs && tqs.words ? tqs.words.state : null');
  const line = () => W.run('tqs && tqs.words ? tqs.words.line : null');
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const lang = v => { box.__ev = { target: { matches: s => s === '[data-tqs-wordslang]', value: v } }; W.run('sbChange(__ev)'); };
  /* pressed, answered 'ready', the job handed over: its id */
  const start = async () => { click(W, 'tqs-words-go'); await settle(W.C); await wait(40); deliver({ gc: 'lyrics', type: 'ready' }); await settle(W.C); await wait(5); const j = sent('job').at(-1); return j && j.msg.id; };
  return { W, box, tab, deliver, sent, html, st, line, wait, lang, start };
}

export async function lyricsCases(x){
  const { root, world, settle, click, type, pick, ok, done, fileOf, SRC, SRC_SEC, LEVELLED, sha, TS, putCopy } = x;
  const J = JSON.stringify;
  const lyWorld = () => lyWorldOf(x);
  const newWithRec = async (L, title, text) => {
    click(L.W, 'quick-new'); await settle(L.W.C);
    type(L.W, 'title', title); if(text) type(L.W, 'text', text);
    pick(L.W, 'mp3', fileOf('made-up-song.mp3', SRC.A, SRC_SEC.A)); await settle(L.W.C);
  };

  /* 16a. the block, the press, the handover, the words into an empty box */
  {
    const L = await lyWorld(), { W } = L;
    click(W, 'quick-new'); await settle(W.C);
    type(W, 'title', 'Words Made Up');
    ok(!/data-tqs-words/.test(L.html()) && !/tqs-words-go/.test(L.html()), 'the words by listening: no recording, no button');
    pick(W, 'mp3', fileOf('made-up-song.mp3', SRC.A, SRC_SEC.A)); await settle(W.C);
    const h = L.html();
    const sel = (h.match(/<select[^>]*data-tqs-wordslang[^>]*>([\s\S]*?)<\/select>/) || [])[1] || '';
    ok(/data-sb-act="tqs-words-go"[^>]*>Write the words by listening</.test(h) && J([...sel.matchAll(/<option value="(\w+)"/g)].map(m => m[1])) === J(['auto', 'en', 'es'])
      && /<option value="auto" selected>Auto</.test(sel) && W.run('TQS_WORDS_LANG_DEFAULT') === 'auto'
      && /A first draft by listening: expect wrong words/.test(h) && /The recording stays on this computer; only the model is downloaded/.test(h),
      'with a recording: "Write the words by listening", the language choice (Auto first and chosen, English, Spanish), and the two plain lines (a first draft, expect wrong words; the recording stays on this computer)');
    const m0 = W.mark();
    click(W, 'tqs-words-go'); await settle(W.C); await L.wait(60);
    const hellos = L.sent('hello');
    ok(J(L.box.__opened) === J([['lyrics.html#console', 'gc-lyrics']]) && L.st() === 'open' && hellos.length >= 2 && hellos.every(s => s.origin === ORIGIN) && !L.sent('job').length,
      `the press opens lyrics.html#console in the tab named gc-lyrics and asks it "hello" (${hellos.length} times, with this site's origin) until it answers; no job before it answers`);
    L.deliver({ gc: 'lyrics', type: 'ready' }, { source: {} });
    L.deliver({ gc: 'lyrics', type: 'ready' }, { origin: 'https://elsewhere.example' });
    await settle(W.C);
    ok(!L.sent('job').length && L.st() === 'open', 'a "ready" from another window, or from another origin, is not read: no job');
    L.deliver({ gc: 'lyrics', type: 'ready' }); await settle(W.C); await L.wait(5);
    const jobs = L.sent('job'), j = jobs[0] && jobs[0].msg, recBytes = W.run('tqs.rec.bytes');
    ok(jobs.length === 1 && j && j.lang === 'auto' && j.name === 'made-up-song.mp3' && j.bytes instanceof ArrayBuffer && sha(new Uint8Array(j.bytes)) === sha(LEVELLED.A)
      && J(jobs[0].transfer) === J([j.bytes]) && jobs[0].transfer[0] !== recBytes.buffer && recBytes.length === LEVELLED.A.length && jobs[0].origin === ORIGIN,
      'answered "ready": ONE job with the levelled bytes (a copy, moved: the page keeps its own), the language (auto) and the file\'s name, to this site\'s origin');
    const busy = L.html();
    ok(L.st() === 'run' && /data-sb-act="tqs-words-go" disabled/.test(busy) && /data-sb-act="tqs-words-cancel"/.test(busy) && /<select[^>]*data-tqs-wordslang[^>]*disabled/.test(busy),
      'while the tab works: the button and the language off, a Cancel');
    L.deliver({ gc: 'lyrics', type: 'status', id: j.id, text: 'Getting the model (once): 412 of 1,603 MB <b>x</b>', pct: 0.25 });
    await settle(W.C);
    ok(/Getting the model \(once\): 412 of 1,603 MB &lt;b&gt;x&lt;\/b&gt;</.test(L.html()), 'the status line follows the tab\'s, escaped');
    L.deliver({ gc: 'lyrics', type: 'status', id: 'w-another-job', text: 'Listening: 99%' });
    L.deliver({ gc: 'lyrics', type: 'done', id: 'w-another-job', text: 'Not this job', lines: [{ text: 'Not this job', start: 1 }], lang: 'en' });
    await settle(W.C);
    ok(L.line() === 'Getting the model (once): 412 of 1,603 MB <b>x</b>' && L.st() === 'run' && W.run('tqs.text') === '', 'a status or the words with another job\'s id: not read');
    const LEFT = [{ text: 'Thanks for watching <img src=x onerror=alert(1)>', start: 31.2, why: 'credit' }, { text: 'Gracias', start: 95, why: 'filler' }];
    L.deliver(Object.assign({ gc: 'lyrics', type: 'done', id: j.id, lang: 'en', dropped: LEFT }, WORDS_EN)); await settle(W.C);
    const at = W.run('tqs.wordsAt'), docJ = J(W.run('tqsDocOf()'));
    /* 2026-12-10 (Jonathan: "it is forcing me to put a chord chart"): a box with no chord line after the words gets the
       chords guessed by listening over them, so the box holds the words' lines with chord rows among them */
    ok(J(W.run('qsWordsLines(tqs.text)')) === J(WORDS_WORDS) && W.run('tqsHasChordLine(tqs.text)') && W.run('tqsDocOf().song.text') === W.run('tqsTextOf(tqs.text)') && L.st() === 'done' && at && at.line === 0 && J(at.lines) === J(WORDS_EN.lines) && at.lang === 'en'
      && !/"start"|4\.1|wordsAt/.test(docJ) && L.sent('took').length === 1 && L.sent('took')[0].msg.id === j.id,
      'the words into the EMPTY box at once (chord rows guessed over them); each line\'s start second kept in page state only (tqs.wordsAt), not in the doc; "took" sent back');
    ok(/3 lines of words put in the chart box \(heard in English\), with the chords guessed by listening over them\. The chords are a first guess \(major and minor only\): check each one against the song\./.test(L.html()) && W.run('tqs.touched') && !W.run('tqs.done'),
      'the line says how many lines went in, that the chords over them were guessed by listening, and to check them');
    /* review 6, R6-2: the lines the tab left out, listed under the result, so a real one can be typed back in */
    const left = (L.html().match(/<div class="tqs-note" data-tqs-wordsleft>([\s\S]*?)<\/div>/) || [])[1] || '';
    ok(/^Left out as likely made up by the listening \(type back any that is really sung\):<ul><li>0:31 “Thanks for watching &lt;img src=x onerror=alert\(1\)&gt;” <span class="tqs-opt">\(a made-up credit\)<\/span><\/li><li>1:35 “Gracias” <span class="tqs-opt">\(a lone word where the music is not\)<\/span><\/li><\/ul>$/.test(left)
      && !/<img/.test(L.html()),
      `under the result, the lines left out as made up, each with its time and why, escaped: "${left.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 150)}"`);
    ok(W.since(m0).length === 0, 'the words by listening wrote nothing to the store');
    done(W);
  }

  /* 16b. a box with text: the question, and its three answers; no words; words the chart refuses; the tab's error */
  {
    const L = await lyWorld(), { W } = L;
    const CHART = '[Verse]\nG      C\nMy own typed words here\nD      G\nA second typed line';
    await newWithRec(L, 'Asked Made Up', CHART);
    let id = await L.start();
    L.deliver(Object.assign({ gc: 'lyrics', type: 'done', id, lang: 'es' }, WORDS_EN)); await settle(W.C);
    const q = L.html();
    ok(W.run('tqs.text') === CHART && L.st() === 'ask' && /3 lines of words heard\. The chart box already has 5 lines<\/b> \(it starts “\[Verse\]”\)\. Where do the words go\?/.test(q)
      && /data-sb-act="tqs-words-replace">In place of the box's 5 lines \(they are replaced\)</.test(q) && /data-sb-act="tqs-words-under">Under them</.test(q) && /data-sb-act="tqs-words-keep">Nowhere: keep the box as it is</.test(q),
      'a box with text is not overwritten: a question naming its 5 lines and its first line, with "In place of", "Under them" and "Nowhere"');
    click(W, 'tqs-words-under'); await settle(W.C);
    const at = W.run('tqs.wordsAt');
    ok(W.run('tqs.text') === CHART + '\n\n' + WORDS_EN.text && at.line === 6 && W.run('tqs.text').split('\n')[at.line] === WORDS_EN.lines[0].text && at.lang === 'es' && /, under what was there \(heard in Spanish\)/.test(L.html()),
      '"Under them": the words after a blank line under the chart, the box line where they begin (index 6) kept with their starts');
    /* review 6, R6-8: the question quotes the box's first line, which can come from a pdf off the web: escaped */
    type(W, 'text', '<img src=x onerror=alert(1)> a pasted first line\nG C\nWords under it');
    id = await L.start();
    L.deliver(Object.assign({ gc: 'lyrics', type: 'done', id, lang: 'en' }, WORDS_EN)); await settle(W.C);
    const q8 = L.html();
    ok(L.st() === 'ask' && /\(it starts “&lt;img src=x onerror=alert\(1\)&gt; a pasted first line”\)/.test(q8) && !/<img/.test(q8), 'the question quotes the box\'s first line escaped (a "<img …>" pasted from a pdf stays text)');
    click(W, 'tqs-words-keep'); await settle(W.C);
    /* review 6, R6-4: lines typed while the question shows are never lost to a stale count */
    type(W, 'text', CHART);
    id = await L.start();
    L.deliver(Object.assign({ gc: 'lyrics', type: 'done', id, lang: 'en' }, WORDS_EN)); await settle(W.C);
    const MORE = CHART + '\nC      G\nA third line typed later\nTyped while it asked';
    type(W, 'text', MORE);
    click(W, 'tqs-words-replace'); await settle(W.C);
    const again = L.html();
    ok(W.run('tqs.text') === MORE && L.st() === 'ask' && /The chart box changed since the question was asked/.test(again) && /The chart box already has 8 lines<\/b>/.test(again) && /In place of the box's 8 lines/.test(again),
      `the box typed in after the question showed (5 lines, then 8): "In place of" replaces nothing, the question asked again with 8 lines (${W.run('tqs.text').split('\n').length} lines in the box)`);
    type(W, 'text', MORE + '\nOne more');
    click(W, 'tqs-words-under'); await settle(W.C);
    ok(W.run('tqs.text') === MORE + '\nOne more' && L.st() === 'ask' && /already has 9 lines/.test(L.html()), '"Under them" after more typing: asked again too (9 lines), the box as typed');
    click(W, 'tqs-words-replace'); await settle(W.C);
    ok(J(W.run('qsWordsLines(tqs.text)')) === J(WORDS_WORDS) && L.st() === 'done', 'asked again and answered on the box as it is: "In place of" replaces the 9 lines it named');
    type(W, 'text', CHART);
    id = await L.start();
    L.deliver(Object.assign({ gc: 'lyrics', type: 'done', id, lang: 'en' }, WORDS_EN)); await settle(W.C);
    click(W, 'tqs-words-keep'); await settle(W.C);
    ok(W.run('tqs.text') === CHART && L.st() === 'done' && /The box is as it was\. The words are still in the words tab, to copy\./.test(L.html()), '"Nowhere": the box as it was, the line says the words are still in the words tab');
    id = await L.start();
    L.deliver(Object.assign({ gc: 'lyrics', type: 'done', id, lang: 'en' }, WORDS_EN)); await settle(W.C);
    click(W, 'tqs-words-replace'); await settle(W.C);
    ok(J(W.run('qsWordsLines(tqs.text)')) === J(WORDS_WORDS) && W.run('tqs.wordsAt.line') === 0, '"In place of": the box holds the words alone (with the chords guessed over them)');
    type(W, 'text', CHART);
    id = await L.start();
    L.deliver({ gc: 'lyrics', type: 'done', id, text: '', lines: [], lang: 'en', dropped: [{ text: 'Thank you', start: 200, why: 'filler' }, { text: 'Subtitles by a made-up group', start: 201.5, why: 'credit' }, { text: 'na na na', start: 3, why: 'loop' }] }); await settle(W.C);
    ok(W.run('tqs.text') === CHART && L.st() === 'done' && /No words were heard \(an instrumental, or the words too buried in the music\)\. Nothing was put in the box\./.test(L.html())
      && /data-tqs-wordsleft>Left out[^<]*<ul>(?:<li>[^]*?<\/li>){3}<\/ul><\/div>/.test(L.html()) && /3:20 “Thank you”/.test(L.html()),
      'no words heard: said, the box left as it was, and the 3 lines left out listed (R6-2: every line heard may have been dropped)');
    id = await L.start();
    const junk = [null, 7, 'text', { text: 'Bad' + String.fromCharCode(0x202e) + 'mark', start: 1, why: 'credit' }, { text: '   ', start: 2, why: 'tag' }, { text: 'No time', start: 'x', why: 'weird' },
      ...Array.from({ length: 300 }, (_, k) => ({ text: 'Made up line ' + k + ' ' + 'x'.repeat(k === 0 ? 400 : 0), start: 10 + k, why: 'loop' }))];
    L.deliver(Object.assign({ gc: 'lyrics', type: 'done', id, lang: 'en', dropped: junk }, WORDS_EN)); await settle(W.C);
    const lj = W.run('tqs.words.dropped') || [], hj = L.html();
    ok(lj.length === 195 && lj[0].text === 'No time' && lj[0].start === null && lj[0].why === '' && lj[1].text.length === 200 && (hj.match(/<li>/g) || []).length === 12
      && /<li>“No time” <span class="tqs-opt">\(left out\)<\/span><\/li>/.test(hj) && /And 183 more: the words tab lists them all\./.test(hj),
      `a left-out list that is not clean: at most 200 read, non-objects, blank or refused text dropped, a bad time or reason left out, each cut to 200 characters; 12 shown, "And 183 more"`);
    click(W, 'tqs-words-keep'); await settle(W.C);
    id = await L.start();
    const bad = 'Hidden' + String.fromCharCode(0x202e) + 'mark';
    L.deliver({ gc: 'lyrics', type: 'done', id, text: bad, lines: [{ text: bad, start: 1 }], lang: 'en' }); await settle(W.C);
    ok(W.run('tqs.text') === CHART && L.st() === 'fail' && /sent words this page cannot take/.test(L.html()), 'words with a character the chart refuses: not taken, said');
    id = await L.start();
    L.deliver({ gc: 'lyrics', type: 'error', id, kind: 'nogpu', line: 'This browser cannot use the <graphics> chip (WebGPU).' }); await settle(W.C);
    ok(L.st() === 'fail' && /The words tab: This browser cannot use the &lt;graphics&gt; chip \(WebGPU\)\./.test(L.html()), 'the tab\'s error line shown on the page, escaped');
    id = await L.start();
    L.deliver({ gc: 'lyrics', type: 'stopped', id }); await settle(W.C);
    ok(L.st() === 'stopped' && /Stopped in the words tab\./.test(L.html()), 'Cancel pressed in the words tab: said');
    done(W);
  }

  /* 16c. the language; the stops; a pop-up blocked; a tab that never answers; the tab closed */
  {
    const L = await lyWorld(), { W } = L;
    await newWithRec(L, 'Stops Made Up', '');
    L.lang('es');
    let id = await L.start();
    ok(L.sent('job').at(-1).msg.lang === 'es' && /<option value="es" selected>Spanish</.test(W.run('tqsWordsHtml()').replace(/ disabled/g, '')), 'Spanish chosen: the job says es, and the choice stays');
    L.lang('fr');
    ok(W.run('tqs.wordsLang') === 'auto', 'an unknown language value is Auto');
    click(W, 'tqs-words-cancel'); await settle(W.C);
    const c1 = L.sent('cancel').at(-1);
    ok(c1 && c1.msg.id === id && c1.origin === ORIGIN && L.st() === 'stopped' && /Stopped\./.test(L.html()) && !/tqs-words-cancel/.test(L.html()), 'Cancel: the tab told to stop (cancel, this job\'s id), the line says Stopped');
    L.deliver(Object.assign({ gc: 'lyrics', type: 'done', id }, WORDS_EN)); await settle(W.C);
    ok(W.run('tqs.text') === '', 'a late "done" from the cancelled job changes nothing');
    id = await L.start();
    pick(W, 'mp3', fileOf('made-up-other.mp3', SRC.B, SRC_SEC.B)); await settle(W.C);
    ok(L.sent('cancel').at(-1).msg.id === id && W.run('tqs.words') === null, 'another mp3 picked while the tab works: told to stop, the result dropped');
    L.deliver(Object.assign({ gc: 'lyrics', type: 'done', id }, WORDS_EN)); await settle(W.C);
    ok(W.run('tqs.text') === '', '... and its late words change nothing');
    id = await L.start();
    click(W, 'tqs-rec-remove'); await settle(W.C);
    ok(L.sent('cancel').at(-1).msg.id === id && W.run('tqs.words') === null && !/data-tqs-words/.test(L.html()), 'the recording removed: told to stop, and the block goes (no recording)');
    pick(W, 'mp3', fileOf('made-up-song.mp3', SRC.A, SRC_SEC.A)); await settle(W.C);
    id = await L.start();
    L.box.confirmAnswer = true;
    W.run("setTeacherView('songs')"); await settle(W.C); await L.wait(20); await settle(W.C);
    ok(L.sent('cancel').at(-1).msg.id === id && W.run('tqs') === null, 'the page left while the tab works: told to stop');
    W.run("teacherView = 'songbuilder'");
    L.deliver(Object.assign({ gc: 'lyrics', type: 'done', id }, WORDS_EN)); await settle(W.C);
    ok(W.run('tqs') === null, '... and its late words reach no page');
    await newWithRec(L, 'Blocked Made Up', '');
    L.box.__block = true;
    click(W, 'tqs-words-go'); await settle(W.C);
    ok(L.st() === 'fail' && /The browser blocked the new tab\. Allow pop-ups for this site/.test(L.html()), 'a pop-up blocked: said, with what to do');
    L.box.__block = false;
    const n0 = L.sent('job').length;
    click(W, 'tqs-words-go'); await settle(W.C); await L.wait(600); await settle(W.C);
    ok(L.st() === 'fail' && /The words tab did not answer\. Press again\./.test(L.html()) && L.sent('job').length === n0, `a tab that never answers: after TQS_WORDS_WAITS.ready (shortened to 400 ms here) the page says so`);
    id = await L.start();
    L.tab.closed = true; await L.wait(80); await settle(W.C);
    ok(L.st() === 'stopped' && /The words tab was closed before it finished\./.test(L.html()), 'the words tab closed while it works: said');
    L.tab.closed = false;
    /* review 6, R6-10: the tab reloaded, or gone quiet, while it works: said in one line, never "Listening: 40%" for good */
    id = await L.start();
    L.deliver({ gc: 'lyrics', type: 'status', id, text: 'Listening: 40%', pct: 0.4 });
    L.deliver({ gc: 'lyrics', type: 'ready' }); await settle(W.C); await L.wait(30); await settle(W.C);
    ok(L.st() === 'run' && L.line() === 'Listening: 40%', 'a second "ready" from the same page load (one more answer to a hello) while it works: nothing changes');
    L.deliver({ gc: 'lyrics', type: 'ready', page: 'another-load' }); await settle(W.C);
    ok(L.st() === 'fail' && /The words tab was reloaded before it finished\. Press again\./.test(L.html()) && !/Listening: 40%/.test(L.html()),
      'the words tab reloaded while it works ("ready" from another page load): said at once, "Press again"');
    W.run('TQS_WORDS_WAITS.quiet = 150');
    id = await L.start();
    for(let k = 0; k < 6; k++){ L.deliver({ gc: 'lyrics', type: 'alive', id }); await L.wait(50); }
    await settle(W.C);
    const alive = L.st();
    await L.wait(260); await settle(W.C);
    ok(alive === 'run' && L.st() === 'fail' && /The words tab has said nothing for 0 seconds \(it was left, or the computer slept\)\. Press again\./.test(L.html()),
      `a tab saying "alive" every 50 ms keeps the job (${alive}); silent past TQS_WORDS_WAITS.quiet (150 ms here, 150 s in the page) it is said, "Press again"`);
    W.run('TQS_WORDS_WAITS.quiet = 150000');
    done(W);
  }

  /* 16d. a published song whose recording is only stored: read back and handed over; a read that fails, said */
  {
    const L = await lyWorld(), { W } = L;
    const id = 'sb-wordsstored01', aid = id + '-' + sha(LEVELLED.A).slice(0, 8);
    putCopy(W.F, aid, LEVELLED.A, SRC_SEC.A);
    W.F.S.set('builtSongs/' + id, { savedAt: TS, v: 1, title: 'Stored Made Up', artist: '', audio: { id: aid, bytes: LEVELLED.A.length, sha256: sha(LEVELLED.A), durationSec: SRC_SEC.A, centsOff: 0 },
      song: { kind: 'sheet', text: 'G   C\nwords\nD   G\nmore words' } });
    W.F.S.set('builtSongsMeta/list', { songs: { [id]: 5 }, updatedAt: TS });
    W.run('sbReadAt = 0'); await W.run('teacherSbLoad()'); await settle(W.C);
    W.run(`sbOpen(${J(id)})`); await settle(W.C);
    W.run('window.__wsflb = songFileLoadBytes; window.__wreads = []; songFileLoadBytes = async fid => { __wreads.push(fid); return window.__wbytes; };');
    W.C.box.__wbytes = new Uint8Array(LEVELLED.A);
    const m0 = W.mark();
    const jid = await L.start();
    const j = L.sent('job').at(-1);
    ok(W.run('tqs.rec.stored') && !W.run('tqs.rec.bytes') && J(W.run('__wreads')) === J([aid]) && jid && sha(new Uint8Array(j.msg.bytes)) === sha(LEVELLED.A) && /data-tqs-words/.test(L.html()),
      'a published song whose recording is only stored: the button is there, the stored copy read back once and handed over');
    W.run("songFileLoadBytes = async () => { throw { code: 'offline' }; };");
    click(W, 'tqs-words-go'); await settle(W.C); await L.wait(30); L.deliver({ gc: 'lyrics', type: 'ready' }); await settle(W.C); await L.wait(10);
    ok(L.st() === 'fail' && /The recording could not be read back: .+\. Press again\./.test(L.line()), 'the stored copy unreadable: said in plain words (' + L.line() + ')');
    W.run('songFileLoadBytes = window.__wsflb;');
    ok(W.since(m0).length === 0, 'reading the stored copy for the words wrote nothing (songFileLoadBytes stubbed here)');
    done(W);
  }
}

/* Broken copies (tools/quick-song-console-sim.mjs --breaks runs each): each must turn a case red. */
const P = 'teacher-quicksong-lyrics.js', Q = 'teacher-quicksong.js';
export const LYRICS_BREAKS = [
  ['the words: a message from another window read', 'e.source !== w.win || ', '', P],
  ['the words: a message from another origin read', 'e.origin !== location.origin || ', '', P],
  ['the words: another job\'s message read', "if(m.id !== w.id || w.state !== 'run') return;", "if(w.state !== 'run') return;", P],
  ['the words: a box with text overwritten without the question', "if(!String(me.text).trim()) tqsWordsFill(me, w, 'replace');", "tqsWordsFill(me, w, 'replace');", P],
  ['the words: the page\'s own bytes moved to the tab (no copy)', 'const buf = w.bytes.slice().buffer;', 'const buf = w.bytes.buffer;', P],
  ['the words: a stop does not tell the tab', "{ try { w.win.postMessage({ gc: 'lyrics', type: 'cancel', id: w.id }, location.origin); } catch(e){} }", '{}', P],
  ['the words: English by default', "const TQS_WORDS_LANG_DEFAULT = 'auto';", "const TQS_WORDS_LANG_DEFAULT = 'en';", P],
  ['the words: the status line not escaped', '${w && w.line ? escHtml(w.line) : \'\'}', '${w && w.line ? w.line : \'\'}', P],
  ['the words: the job sent before the tab answers', "if(!w.ready || !w.bytes || w.state !== 'open') return;", "if(!w.bytes || w.state !== 'open') return;", P],
  ['the words: "Under them" replaces the box', "me.text = under ? was + '\\n\\n' + r.text : r.text;", 'me.text = r.text;', P],
  ['the words: a closed tab not noticed', 'if(win.closed){', 'if(false){', P],
  ['the words: a blocked pop-up not said', '  if(!win){\n', '  if(false){\n', P],
  ['the words: refused characters taken', 'if(text.length > QS_MAX_TEXT || QS_CTRL_RE.test(text) || ', 'if(', P],
  ['the words: an unknown language passed on', "tqs.wordsLang = TQS_WORDS_LANGS.some(x => x[0] === v) ? v : TQS_WORDS_LANG_DEFAULT;", 'tqs.wordsLang = v;', P],
  ['the words: the stored copy not read', '  if(rec.bytes) return rec.bytes;\n', '  return rec.bytes;\n', P],
  ['the words: another mp3 does not stop them', '  tqsWordsStop(me);\n  me.guess = null;\n  sbBusy = \'level\';', '  me.guess = null;\n  sbBusy = \'level\';', Q],
  ['the words: leaving the page does not stop them', '  tqsWordsStop(s);\n  tqs = null;', '  tqs = null;', Q],
  ['the words: the question\'s first line not escaped (R6-8)', "escHtml(first.length > 60 ? first.slice(0, 60) + '…' : first)", "(first.length > 60 ? first.slice(0, 60) + '…' : first)", P],
  ['the words: an answer acted on a box changed under the question (R6-4)', "&& String(tqs.text) !== w.askedOn){", "&& false){", P],
  ['the words: a reloaded tab not noticed (R6-10)', "else if(w.state === 'run' && m.page !== w.page) tqsWordsEnd", "else if(false) tqsWordsEnd", P],
  ['the words: a quiet tab not noticed (R6-10)', "if(w.state === 'run' && Date.now() - w.heard > TQS_WORDS_WAITS.quiet){", "if(false){", P],
  ['the words: "alive" not heard (R6-10)', "  w.heard = Date.now();\n  if(m.type === 'alive') return;", "  if(m.type === 'alive') return;", P],
  ['the words: the left-out lines not listed (R6-2)', "    + (w && w.dropped && w.dropped.length && (w.state === 'ask' || w.state === 'done') ? tqsWordsLeftHtml(w.dropped) : '')\n", '', P],
  ['the words: a left-out line not escaped (R6-2)', '“${escHtml(d.text)}”', '“${d.text}”', P],
  ['the words: the left-out list not bounded (R6-2)', 'm.dropped.slice(0, TQS_WORDS_LEFT_MAX)', 'm.dropped', P],
  ['the words: removing the recording does not stop them', "  tqs.recBad = false;\n  tqsWordsStop(tqs);\n", "  tqs.recBad = false;\n", Q],
];
