#!/usr/bin/env node
/* song-requests-sim.mjs — song requests (2026-11-13), proved in Node. checks.mjs 1dr runs it and pins its count.

     node tools/song-requests-sim.mjs              every case; exit 0 = all held, 1 = a ✗ line
     node tools/song-requests-sim.mjs --walk       also prints the form's states, English and Spanish
     node tools/song-requests-sim.mjs --root DIR   another site folder (a break-it copy)

   Runs the REAL code, no copy: app/songrequests.js (the student side) and teacher-songrequests.js (the
   console view), with the site's own escHtml / escAttr lines from app/boot.js, the real i18n.js, and the week
   maths of practice-minutes.js (its `calc` functions, cut out by their own lines), in a vm with a stub page.

   What it proves (each case prints ✓ or ✗; the last block, "added", is "On the site" of 2026-12-13: the song's shape and
   cap equal in the page, the console and the rules; the list row that opens the song; the pop-up once per page load
   (only a student, the seen list per uid and pruned, never over a dialog or the gate, title fallbacks, EN and ES words,
   escaping); the console's picker, Save, the other buttons deleting `song`, a refused Save naming the rules paste):
     links    srParseYouTube on a table of pasted links: every form a student copies from YouTube is
              accepted and gives the right 11-character id and the one stored link; javascript:, data:, ftp:,
              look-alike hosts (youtube.com.evil.example, notyoutube.com, youtube.co, an @ trick, a backslash,
              a port), a channel, a playlist, a search, an id of the wrong length or with other characters,
              spaces or a newline inside the link, and an over-long paste are refused.
     form     srCheckForm: empty link, bad link, a question unanswered, a No without a reason (also only
              spaces), a No with one, two Yes (a typed reason dropped), the caps (title 80, reason 200) and
              text cut without leaving half an emoji.
     rules    the caps and the video-id shape in the code equal firestore.rules' songRequests block.
     escape   every student-written value (name, email, period, title, reason, note, video id, doc id, url)
              drawn by the console's view (both filters, a group of three) and by the student's own list is
              escaped; no link is built from a doc's url field or from a video id of the wrong shape; the
              console has no inline handler that carries a value.
     group    three requests for one video show as one block, "3 students asked", newest first.
     download the console's "Copy download commands" (2026-11-15): 3 waiting requests for 2 videos give the
              folder line + 2 yt-dlp lines in the one shape; "Not this one" and "Adding it" videos are left out;
              hostile video ids (quotes, $(…), backticks, a newline, 10 and 12 characters, null, a number) and
              hostile titles never reach the lines (the line builder checks the id again); 0 waiting → no lines
              and the button off; the clipboard gets exactly the lines, a refused one shows them in a read-only box.
     walk     the form's states through srSend with a stub page and a stub Firestore: empty, a bad link,
              both Yes (sent: the doc written), one No without a reason, one No with one, this week's request
              already in (the box says when the student can ask again), the send refused (already asked,
              rules not published, the device's date) and a connection failure. English and Spanish. */
import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const args = process.argv.slice(2);
const argOf = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const ROOT = resolve(argOf('--root') || join(dirname(fileURLToPath(import.meta.url)), '..'));
const WALK = args.includes('--walk');
let cases = 0, fails = 0;
const ok = (cond, line) => { cases++; if(!cond) fails++; if(!cond || WALK) console.log((cond ? '  ✓ ' : '  ✗ ') + line); return cond; };
const read = f => readFileSync(join(ROOT, f), 'utf8');

/* ── The real code in a vm ── */
const BOOT = read('app/boot.js');
const escSrc = ['escAttr', 'escHtml'].map(n => (BOOT.match(new RegExp(`^const ${n} = .*$`, 'm')) || [''])[0]).join('\n');
const PMSRC = read('practice-minutes.js');
const calcFrom = PMSRC.indexOf('  var calc = {};'), calcTo = PMSRC.indexOf('\n', PMSRC.indexOf('  calc.weekAdd = function'));
if(!/escHtml/.test(escSrc) || calcFrom < 0 || calcTo < calcFrom) { console.log('song-requests-sim: could not find escHtml/escAttr in app/boot.js or calc in practice-minutes.js'); process.exit(1); }
const calcSrc = `var PM = (function(){ ${PMSRC.slice(calcFrom, calcTo)}\n return { calc: calc }; })();`;
const els = {};
const LS = {};   // the stub page's localStorage
const box = {
  console: { log() {}, warn() {}, error() {} }, URL, Object, setTimeout: (f, ms) => { (box.__timers = box.__timers || []).push([f, ms]); return 0; }, clearTimeout() {},
  localStorage: { getItem: k => (k in LS ? LS[k] : null), setItem(k, v) { LS[k] = String(v); }, removeItem(k) { delete LS[k]; } }, CustomEvent: function(){}, dispatchEvent() {},
  document: { documentElement: {}, querySelectorAll: () => [], querySelector: () => null, getElementById: id => els[id] || null,
    addEventListener() {}, removeEventListener() {}, contains: () => true, body: { appendChild() {}, classList: { contains: () => false } }, createElement: () => ({ addEventListener() {} }) },
  firebaseReady: true, currentUser: null, IS_TEACHER_MODE: false, teacherView: 'songrequests', studentPeriod: '4', periodOverride: '',
  isDevBypassUser: () => !!(box.currentUser && box.currentUser.uid === 'dev-user'),
  isLookOnlyUser: () => !!(box.currentUser && box.currentUser.uid === 'dev-user'),
  isGuestUser: () => false,
  openOverlay() {}, closeOverlay() {}, addEventListener() {},
  firebase: { firestore: { FieldValue: { serverTimestamp: () => '<server time>' } } },
};
box.window = box;
vm.createContext(box);
const run = (code, file) => vm.runInContext(code, box, file ? { filename: file } : undefined);
try {
  run(read('i18n.js'), 'i18n.js');
  run(escSrc + '\nvar currentUser = null, db = null; async function ensureDb(){ return db; }');
  /* From other parts (boot.js, lesson.js, shell.js, explore.js): the same lines, so the code under test finds them. */
  run("function _uidKey(base){ return (currentUser && currentUser.uid) ? base+':'+currentUser.uid : base; }\nconst jsonAttrArg = s => escAttr(JSON.stringify(String(s)));\nfunction isGatePreviewer(){ return isLookOnlyUser() || !!(currentUser && currentUser.email === 'teacher@example.test'); }");
  run(calcSrc, 'practice-minutes.js (calc)');
  run(read('app/songrequests.js'), 'app/songrequests.js');
  run(read('teacher-songrequests.js'), 'teacher-songrequests.js');
} catch(e) { console.log('song-requests-sim: the code would not load: ' + e.message); process.exit(1); }
run('function __setUser(u){ currentUser = u; }');

/* ══ links ══ */
const ID = 'dQw4w9WgXcQ', URL1 = 'https://www.youtube.com/watch?v=' + ID;
const YES = [
  'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  'https://youtube.com/watch?v=dQw4w9WgXcQ',
  'http://www.youtube.com/watch?v=dQw4w9WgXcQ',
  'www.youtube.com/watch?v=dQw4w9WgXcQ',
  'youtube.com/watch?v=dQw4w9WgXcQ',
  'https://m.youtube.com/watch?v=dQw4w9WgXcQ&feature=share',
  'https://music.youtube.com/watch?v=dQw4w9WgXcQ&si=AbCdEfGh123',
  'https://www.youtube.com/watch?feature=shared&v=dQw4w9WgXcQ&t=42s',
  'https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL0123456789abcdef&index=3',
  'https://youtu.be/dQw4w9WgXcQ',
  'https://youtu.be/dQw4w9WgXcQ?si=Xy-_z1234567&t=10',
  'youtu.be/dQw4w9WgXcQ',
  'https://www.youtube.com/shorts/dQw4w9WgXcQ',
  'https://youtube.com/shorts/dQw4w9WgXcQ?feature=share',
  'https://www.youtube.com/embed/dQw4w9WgXcQ',
  'https://www.youtube.com/live/dQw4w9WgXcQ?si=abc',
  'HTTPS://WWW.YOUTUBE.COM/watch?v=dQw4w9WgXcQ',
  '  https://youtu.be/dQw4w9WgXcQ  ',
  '\nhttps://www.youtube.com/watch?v=dQw4w9WgXcQ\n',
  'https://www.youtube.com/watch/?v=dQw4w9WgXcQ',
  'https://www.youtube.com/watch?v=dQw4w9WgXcQ#comments',
];
const NO = [
  '', '   ', 'hello', 'dQw4w9WgXcQ',
  'javascript:alert(1)', 'javascript://www.youtube.com/watch?v=dQw4w9WgXcQ', 'JaVaScRiPt:alert(document.cookie)//youtube.com/watch?v=dQw4w9WgXcQ',
  'data:text/html,<script>alert(1)</script>', 'ftp://www.youtube.com/watch?v=dQw4w9WgXcQ', 'file:///etc/passwd',
  'https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ', 'https://notyoutube.com/watch?v=dQw4w9WgXcQ', 'https://youtube.co/watch?v=dQw4w9WgXcQ',
  'https://www.youtube.com.@evil.example/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com@evil.example/watch?v=dQw4w9WgXcQ',
  'https://evil.example\\@www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://evil.example/?u=https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  'https://www.youtube.com:8080/watch?v=dQw4w9WgXcQ', 'https://user:pw@www.youtube.com/watch?v=dQw4w9WgXcQ',
  'https://youtu.be.evil.example/dQw4w9WgXcQ', 'https://www.youtube.com./watch?v=dQw4w9WgXcQ',
  'https://www.youtube.com/channel/UC0123456789abcdefghij', 'https://www.youtube.com/@SomeChannel', 'https://www.youtube.com/playlist?list=PL0123456789',
  'https://www.youtube.com/results?search_query=dQw4w9WgXcQ', 'https://www.youtube.com/watch?list=PL0123456789', 'https://www.youtube.com/watch?v=',
  'https://www.youtube.com/watch?v=dQw4w9WgXc', 'https://www.youtube.com/watch?v=dQw4w9WgXcQQ', 'https://www.youtube.com/watch?v=dQw4w9WgX$Q',
  'https://www.youtube.com/watch?v=dQw4w9WgX%22Q', 'https://youtu.be/dQw4w9WgXcQ/extra', 'https://youtu.be/',
  'https://www.youtube.com/shorts/dQw4w9WgXcQ/x', 'https://www.youtube.com/watchv=dQw4w9WgXcQ',
  'https://www.youtube.com/watch?v=dQw4w9 WgXcQ', 'https://youtu.be/dQw4w9WgXcQ\nhttps://evil.example', 'https://www.you tube.com/watch?v=dQw4w9WgXcQ',
  'https://www.youtube.com/watch?v=dQw4w9WgXcQ&x=' + 'a'.repeat(480),
];
let yesOk = 0, noOk = 0;
for(const s of YES){
  const r = run(`srParseYouTube(${JSON.stringify(s)})`);
  const good = r && r.id === ID && r.url === URL1;
  if(good) yesOk++;
  ok(good, `accepted ${JSON.stringify(s)} → ${JSON.stringify(r)}`);
}
for(const s of NO){
  const r = run(`srParseYouTube(${JSON.stringify(s)})`);
  if(r === null) noOk++;
  ok(r === null, `refused ${JSON.stringify(s.length > 90 ? s.slice(0, 90) + '…' : s)} → ${JSON.stringify(r)}`);
}
{
  const r = run('srParseYouTube("https://youtu.be/a-b_c-d_e-F")');
  ok(r && r.id === 'a-b_c-d_e-F', `an id with - and _ is kept as it is: ${JSON.stringify(r)}`);
}

/* ══ form ══ */
const L = 'https://youtu.be/' + ID;
const form = f => run(`srCheckForm(${JSON.stringify(f)})`);
const FORM = [
  ['empty link', { link: '', lyricsOk: true, topicOk: true }, r => r.err === 'sr.errNoLink'],
  ['only spaces', { link: '   ', lyricsOk: true, topicOk: true }, r => r.err === 'sr.errNoLink'],
  ['a link that is not YouTube', { link: 'https://notyoutube.com/watch?v=' + ID, lyricsOk: true, topicOk: true }, r => r.err === 'sr.errBadLink'],
  ['no answers', { link: L, lyricsOk: null, topicOk: null }, r => r.err === 'sr.errAnswer'],
  ['one answer missing', { link: L, lyricsOk: true, topicOk: null }, r => r.err === 'sr.errAnswer'],
  ['an answer as the string "yes"', { link: L, lyricsOk: 'yes', topicOk: true }, r => r.err === 'sr.errAnswer'],
  ['lyrics No, no reason', { link: L, lyricsOk: false, topicOk: true, why: '' }, r => r.err === 'sr.errWhy'],
  ['subject No, no reason', { link: L, lyricsOk: true, topicOk: false }, r => r.err === 'sr.errWhy'],
  ['both No, a reason of spaces and a newline', { link: L, lyricsOk: false, topicOk: false, why: '  \n ' }, r => r.err === 'sr.errWhy'],
  ['lyrics No, with a reason', { link: L, lyricsOk: false, topicOk: true, why: ' There is a radio edit. ' }, r => r.ok && r.why === 'There is a radio edit.' && r.lyricsOk === false && r.topicOk === true],
  ['both Yes: a typed reason is dropped', { link: L, lyricsOk: true, topicOk: true, why: 'left over' }, r => r.ok && r.why === ''],
  ['both Yes, a title', { link: L, lyricsOk: true, topicOk: true, title: '  Made-up Song — Test Band ' }, r => r.ok && r.title === 'Made-up Song — Test Band' && r.video.id === ID && r.video.url === URL1],
  ['a title of 300 characters is cut to 80', { link: L, lyricsOk: true, topicOk: true, title: 't'.repeat(300) }, r => r.ok && r.title.length === 80],
  ['a reason of 300 characters is cut to 200', { link: L, lyricsOk: false, topicOk: true, why: 'w'.repeat(300) }, r => r.ok && r.why.length === 200],
  ['a cut that lands inside an emoji leaves no half of it', { link: L, lyricsOk: true, topicOk: true, title: 'x'.repeat(79) + '😀😀' }, r => r.ok && r.title === 'x'.repeat(79)],
  ['a lone half emoji and a control character become U+FFFD', { link: L, lyricsOk: false, topicOk: true, why: 'a\uD800b\u0007c' }, r => r.ok && r.why === 'a�b�c'],
];
for(const [label, f, want] of FORM){ const r = form(f); ok(!!(r && want(r)), `form: ${label} → ${JSON.stringify(r)}`); }

/* ══ rules = code ══ */
{
  const rules = read('firestore.rules');
  const blk = (rules.match(/match \/songRequests\/\{requestId\} \{[\s\S]*?\n    \}/) || [''])[0];
  const why = run('SR_WHY_MAX'), title = run('SR_TITLE_MAX');
  const capIn = (field, n) => [...blk.matchAll(new RegExp(`request\\.resource\\.data\\.${field}\\.size\\(\\) <= (\\d+)`, 'g'))].map(m => +m[1]);
  ok(JSON.stringify(capIn('why', why)) === JSON.stringify([why]), `the reason cap is ${why} in the code and in firestore.rules (${capIn('why').join(', ')})`);
  ok(JSON.stringify(capIn('title', title)) === JSON.stringify([title]), `the title cap is ${title} in the code and in firestore.rules (${capIn('title').join(', ')})`);
  ok(blk.includes("request.resource.data.videoId.matches('^[A-Za-z0-9_-]{11}$')") && run('SR_ID_RE.source') === '^[A-Za-z0-9_-]{11}$' && run('TEACHER_SR_ID_RE.source') === '^[A-Za-z0-9_-]{11}$',
    'the video id shape is ^[A-Za-z0-9_-]{11}$ in the page, the console and the rules');
  ok(blk.includes("request.resource.data.url == 'https://www.youtube.com/watch?v=' + request.resource.data.videoId") && run(`srParseYouTube("youtu.be/${ID}").url`) === URL1,
    'the stored link is https://www.youtube.com/watch?v=<id> in the page and in the rules');
  ok(/'title', 'createdAt', 'state'\]\)/.test(blk) && blk.includes("request.resource.data.state == 'asked'") && blk.includes("allow update: if isTeacher()"),
    'the rules block pins the field list, state asked, and update for the teacher only');
}

/* ══ escape ══ */
const EVIL = '<img src=x onerror=alert(1)>"\'&';
const RAW = /<img|<script|onerror=alert\(1\)>|javascript:/i;
const docs = [
  { id: 'fake-uid-1_2026-W46', uid: 'fake-uid-1', name: EVIL + ' Test Student', email: EVIL + '@x.test', period: EVIL, week: '2026-W46', videoId: ID, url: 'javascript:alert(1)', lyricsOk: false, topicOk: true, why: EVIL + ' clean version', title: EVIL + ' title', createdAt: { seconds: 1763000300, nanoseconds: 0 }, state: 'asked', note: EVIL + ' note' },
  { id: 'fake-uid-2_2026-W46', uid: 'fake-uid-2', name: 'Test Student 2', email: 's2@x.test', period: '7', week: '2026-W46', videoId: ID, url: URL1, lyricsOk: true, topicOk: true, why: '', title: '', createdAt: { seconds: 1763000200, nanoseconds: 0 }, state: 'adding' },
  { id: 'fake-uid-3_2026-W46', uid: 'fake-uid-3', name: 'Test Student 3', email: 's3@x.test', period: '4', week: '2026-W46', videoId: ID, url: URL1, lyricsOk: true, topicOk: false, why: 'radio edit', title: 'Made-up Song', createdAt: { seconds: 1763000100, nanoseconds: 0 }, state: 'asked' },
  { id: '"><img src=x onerror=alert(1)>', uid: 'fake-uid-4', name: 'Test Student 4', email: '', period: '', week: '2026-W45', videoId: 'x" onmouseover="alert(1)', url: 'javascript:alert(1)', lyricsOk: true, topicOk: true, why: '', title: '', createdAt: { seconds: 1762000000, nanoseconds: 0 }, state: '<b>constructor</b>' },
  { id: 'fake-uid-5_2026-W44', uid: 'fake-uid-5', name: 'Test Student 5', email: '', period: '', week: '2026-W44', videoId: 'aaaaaaaaaaa', url: 'https://www.youtube.com/watch?v=aaaaaaaaaaa', lyricsOk: true, topicOk: true, why: '', title: 'toString', createdAt: { seconds: 1761000000, nanoseconds: 0 }, state: 'declined' },
];
for(const f of ['waiting', 'all']){
  run(`teacherSrFilter = ${JSON.stringify(f)};`);
  const h = run(`teacherSrHtml(${JSON.stringify(docs)})`);
  ok(!RAW.test(h), `console (${f}): no student-written value reaches the HTML unescaped`);
  ok(!/ on[a-z]+="/i.test(h.replace(/ data-[a-z-]+="[^"]*"/g, '')), `console (${f}): no inline handler`);
  const links = [...h.matchAll(/href="([^"]*)"/g)].map(m => m[1]);
  ok(links.length && links.every(u => u === URL1 || u === 'https://www.youtube.com/watch?v=aaaaaaaaaaa') && h.includes('rel="noopener noreferrer"'),
    `console (${f}): every link is rebuilt from a valid video id (${links.length}: ${[...new Set(links)].join(', ')}), new tab, noopener noreferrer`);
  ok(h.includes(run(`escHtml(${JSON.stringify(EVIL + ' clean version')})`)) && h.includes(run(`escHtml(${JSON.stringify(EVIL + ' note')})`)) && h.includes(run(`escAttr(${JSON.stringify(docs[3].id)})`)),
    `console (${f}): the reason, the note and a hostile doc id are shown, escaped`);
}
{
  run('teacherSrFilter = "all";');
  const groups = run(`teacherSrGroups(${JSON.stringify(docs)})`);
  const g = groups[0];
  ok(groups.length === 3 && g.videoId === ID && g.rows.length === 3 && g.waiting === 2 && g.rows.map(r => r.uid).join() === 'fake-uid-1,fake-uid-2,fake-uid-3' && g.title === EVIL + ' title',
    `group: 3 requests for one video are one block, newest first, 2 waiting (${groups.length} blocks: ${groups.map(x => x.rows.length).join(', ')})`);
  const h = run(`teacherSrHtml(${JSON.stringify(docs)})`);
  ok(h.includes('3 students asked') && h.includes('1 student asked') && (h.match(/class="tsr-no"/g) || []).length === 2,
    'group: "3 students asked", "1 student asked", and the two No answers stand out (tsr-no)');
  ok(h.includes('Mixed: Waiting, Adding it') && h.includes('Not this one'), 'group: a block with mixed states says so; a declined one reads "Not this one"');
  run('teacherSrFilter = "waiting";');
  const w = run(`teacherSrHtml(${JSON.stringify(docs)})`);
  ok(!w.includes('toString') && w.includes('Waiting (3)') && w.includes('All (5)'), 'filter: Waiting hides the declined-only block; the counts read Waiting (3), All (5)');
}
{
  run(`__setUser({ uid: 'fake-uid-1', displayName: 'Test Student', email: 's1@x.test' });`);
  const list = [docs[0], docs[3]].map(d => Object.assign({}, d));
  const h = run(`srListHtml(${JSON.stringify(list)})`);
  ok(!RAW.test(h) && h.includes(run(`escHtml(${JSON.stringify(EVIL + ' title')})`)) && h.includes(run(`escHtml(t('sr.note', { note: ${JSON.stringify(EVIL + ' note')} }))`)),
    "student's list: the title and the teacher's note are escaped");
  const links = [...h.matchAll(/href="([^"]*)"/g)].map(m => m[1]);
  ok(links.length === 1 && links[0] === URL1 && !/ on[a-z]+="/i.test(h), `student's list: one link, rebuilt from the valid video id (${links.join(', ')}); the bad id gets none; no inline handler`);
  const many = Array.from({ length: 8 }, (_, i) => ({ week: '2026-W' + String(46 - i).padStart(2, '0'), videoId: ID, title: 'Song ' + i, state: 'asked' }));
  const hm = run(`srListHtml(${JSON.stringify(many)})`);
  ok((hm.match(/class="sr-item"/g) || []).length === 5 && hm.includes('Song 0') && !hm.includes('Song 5'), "student's list: 8 requests show the newest 5");
}

/* ══ identity: the console names a request from the roster by uid, never from the doc's name (review R1-1) ══ */
{
  run(`var allStudentsRaw = [{ uid: 'fake-uid-1', name: 'Roster Name One', email: 's1@seq.test' }];`);
  run('teacherSrFilter = "all";');
  const forged = [{ id: 'fake-uid-1_2026-W46', uid: 'fake-uid-1', name: 'Test Student 2 (a classmate)', email: 's1@seq.test', period: '4', week: '2026-W46', videoId: ID, lyricsOk: false, topicOk: true, why: '   ', title: '', createdAt: { seconds: 1763000300, nanoseconds: 0 }, state: 'asked' },
    { id: 'fake-uid-8_2026-W46', uid: 'fake-uid-8', name: 'Test Student 2 (a classmate)', email: 's8@seq.test', period: '7', week: '2026-W46', videoId: 'aaaaaaaaaaa', lyricsOk: true, topicOk: true, why: '', title: '', createdAt: { seconds: 1763000200, nanoseconds: 0 }, state: 'asked' }];
  const h = run(`teacherSrHtml(${JSON.stringify(forged)})`);
  ok(h.includes('Roster Name One') && h.includes('s8@seq.test') && !h.includes('a classmate'), "identity: the roster's name for a known uid, the email for an unknown one, never the doc's own name");
  ok(run(`teacherSrWho(${JSON.stringify(forged[0])}, 'this student')`) === 'Roster Name One' && run(`teacherSrWho(${JSON.stringify(forged[1])}, 'this student')`) === 's8@seq.test',
    "identity: Delete's confirm names the same person (teacherSrWho)");
  ok(h.includes('<i>no reason given</i>'), 'a No whose reason is only spaces shows "no reason given" (the trimmed value)');
  /* R2-1: the roster name is student-writable too, so the token-tied email is always drawn, visibly. */
  run(`allStudentsRaw = [{ uid: 'fake-uid-1', name: 'Test Student 2 (a classmate)', email: 's1@seq.test' }];`);
  const cell = (run(`teacherSrRowHtml(${JSON.stringify(Object.assign({}, forged[0], { email: 's1@seq.test' }))})`).match(/<td class="nc"[^>]*>([\s\S]*?)<\/td>/) || ['', ''])[1];
  ok(/<div class="tsr-email">s1@seq\.test<\/div>/.test(cell) && cell.includes('Test Student 2 (a classmate)'), `identity: a forged ROSTER name still shows the true email visibly in the cell: ${JSON.stringify(cell)}`);
  const conf = run(`teacherSrDeleteText(${JSON.stringify(forged[0])}, true)`);
  ok(conf.includes('Test Student 2 (a classmate) (s1@seq.test)'), `identity: Delete's confirm names the name and the email: ${JSON.stringify(conf)}`);
  /* R2-2: a reason made only of invisible characters is no reason. */
  const inv = Object.assign({}, forged[0], { why: '\u200B\u200C\u200D \u2060\u3164\uFEFF\t' });
  ok(run(`teacherSrRowHtml(${JSON.stringify(inv)})`).includes('<i>no reason given</i>'), 'a No whose reason is only invisible characters (zero-width, word joiner, Hangul filler, BOM) shows "no reason given"');
  run('var allStudentsRaw = [];');
}

/* ══ download: "Copy download commands" (2026-11-15). These lines are pasted into a shell, so the only value
   in them may be an 11-character video id; every line must be the folder line or the one yt-dlp shape. ══ */
{
  const HEAD = 'mkdir -p ~/Downloads/song-requests && cd ~/Downloads/song-requests';
  const LINE = id => `yt-dlp -x --audio-format mp3 --audio-quality 192K -o "%(title)s [%(id)s].%(ext)s" "https://www.youtube.com/watch?v=${id}"`;
  const SHAPE = /^yt-dlp -x --audio-format mp3 --audio-quality 192K -o "%\(title\)s \[%\(id\)s\]\.%\(ext\)s" "https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}"$/;
  const B = 'bbbbbbbbbbb', C = 'Cc_-0123456';
  const EVIL_TITLE = '$(touch /tmp/x) `id` "; rm -rf ~ #\nnext';
  const at = s => ({ seconds: s, nanoseconds: 0 });
  const req = (n, videoId, state, extra) => Object.assign({ id: `fake-uid-${n}_2026-W46`, uid: `fake-uid-${n}`, email: `s${n}@x.test`, period: '4', week: '2026-W46', videoId, lyricsOk: true, topicOk: true, why: '', title: EVIL_TITLE, createdAt: at(1763000000 + n), state }, extra || {});
  const plan = d => run(`teacherSrDownloadPlan(${JSON.stringify(d)})`);
  const shapeOk = p => p.lines.every((l, i) => i === 0 ? l === HEAD : SHAPE.test(l));
  /* 3 waiting requests for 2 videos, plus a declined and an "Adding it" video. */
  const mix = [req(1, B, 'asked'), req(2, B, 'asked'), req(3, C, 'asked'), req(4, 'ddddddddddd', 'declined'), req(5, 'eeeeeeeeeee', 'adding')];
  let p = plan(mix);
  ok(p.songs === 2 && p.lines.length === 3 && p.lines[0] === HEAD && p.lines[1] === LINE(C) && p.lines[2] === LINE(B) && p.noVideo === 0,
    `download: 3 waiting requests for 2 videos → the folder line + 2 command lines, newest first (${p.lines.length} lines)`);
  ok(!p.lines.join('\n').includes('ddddddddddd') && !p.lines.join('\n').includes('eeeeeeeeeee'), 'download: a "Not this one" video and an "Adding it" video are left out');
  /* A block with one request still waiting and one declined is in (the Waiting filter shows it). */
  p = plan([req(1, B, 'declined'), req(2, B, 'asked')]);
  ok(p.songs === 1 && p.lines[1] === LINE(B), 'download: a block with one request still waiting is in, once');
  /* Hostile ids: quotes, $(…), backticks, a newline, 12 characters, 10, a shell ; — never reach the output. */
  const BAD = ['aaaa"$(id)"a', '$(rm -rf ~)', '`touch x`aa', 'aaaaa\naaaaa', 'aaaaaaaaaaaa', 'aaaaaaaaaa', "aaaa'; ls #", 'aaaaa aaaaa', 'aaaaaaaaaa\n'];
  const hostile = BAD.map((v, i) => req(10 + i, v, 'asked')).concat([req(30, B, 'asked'), req(31, null, 'asked'), req(32, 123, 'asked')]);
  p = plan(hostile);
  const out = p.lines.join('\n');
  ok(p.songs === 1 && p.noVideo === BAD.length + 2 && shapeOk(p) && BAD.every(v => !out.includes(v)) && !/[`$;']|\(id\)"a|rm -rf/.test(out.replace(/%\((title|id|ext)\)s/g, '')),
    `download: ${BAD.length + 2} hostile or missing video ids never reach the output (${p.noVideo} left out, ${p.songs} good one kept, every line the one shape)`);
  ok(run(`teacherSrDlLine(${JSON.stringify('aaaaaaaaaaa\n')})`) === '' && run(`teacherSrDlLine(${JSON.stringify(B + '"')})`) === '' && run(`teacherSrDlLine(${JSON.stringify(B)})`) === LINE(B),
    "download: the line builder checks the id again (a trailing newline, a quote → nothing)");
  ok(!out.includes('touch') && !out.includes('rm -rf') && !out.includes('s30@') && !out.includes('fake-uid') && !out.includes('next'),
    "download: no title, name, email or uid reaches the output (every title here is hostile)");
  /* 0 waiting → no commands, the button off. */
  const none = [req(1, B, 'declined'), req(2, C, 'adding')];
  p = plan(none);
  run('teacherSrFilter = "waiting"; teacherSrNote = ""; teacherSrCmdBox = "";');
  let h = run(`teacherSrHtml(${JSON.stringify(none)})`);
  ok(p.songs === 0 && p.lines.length === 0 && /<button[^>]*data-tsr-act="copycmds"[^>]* disabled>No waiting songs to download<\/button>/.test(h) && !h.includes('savecmds'),
    'download: 0 waiting → no commands, the button is off and says "No waiting songs to download"');
  h = run(`teacherSrHtml(${JSON.stringify(hostile)})`);
  ok(/data-tsr-act="copycmds"[^>]*>Copy for Terminal: download 1 mp3<\/button>/.test(h) && h.includes('11 waiting requests have no valid video and are left out.'),
    'download: the button counts songs ("1 song") and the note counts the requests left out (11)');
  h = run(`teacherSrHtml(${JSON.stringify([req(1, B, 'asked'), req(2, 'x', 'asked')])})`);
  ok(h.includes('1 waiting request has no valid video and is left out.'), 'download: one request left out reads "1 waiting request has … is left out."');
  /* The copy: the clipboard gets exactly the plan; a refused clipboard shows the lines in a read-only box. */
  els['t-grid-container'] = { innerHTML: '' };
  run(`teacherSrDocs = ${JSON.stringify(mix)}; teacherSrFilter = "waiting"; teacherSrNote = ""; teacherSrCmdBox = "";`);
  let copied = null;
  box.navigator = { clipboard: { writeText: t => { copied = t; return Promise.resolve(); } } };
  run('teacherSrCopyCommands()');
  await new Promise(r => setImmediate(r));
  const want = [HEAD, LINE(C), LINE(B)].join('\n') + '\n';
  ok(copied === want && els['t-grid-container'].innerHTML.includes('<b>Copied 3 lines (2 songs). Paste into Terminal.</b>') && !els['t-grid-container'].innerHTML.includes('<textarea'),
    'download: Copy puts the 3 lines on the clipboard and says "Copied 3 lines (2 songs). Paste into Terminal."');
  box.navigator = { clipboard: { writeText: () => Promise.reject(new Error('NotAllowedError')) } };
  run('teacherSrCopyCommands()');
  await new Promise(r => setImmediate(r));
  const unesc = x => x == null ? x : x.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const ta = unesc((els['t-grid-container'].innerHTML.match(/<textarea readonly[^>]*>([\s\S]*?)<\/textarea>/) || ['', null])[1]);
  ok(ta !== null && ta === want.trimEnd() && els['t-grid-container'].innerHTML.includes('The browser would not copy. Select the 3 lines below'),
    'download: a refused clipboard shows the same 3 lines in a read-only box, with a note');
  box.navigator = {};
  run('teacherSrCopyCommands()');
  ok(els['t-grid-container'].innerHTML.includes('<textarea readonly'), 'download: no clipboard at all (an http page) also gets the box');
  run(`teacherSrDocs = ${JSON.stringify(hostile.map(d => Object.assign({}, d, { title: '<img src=x onerror=alert(1)>' })))}; teacherSrCmdBox = ""; teacherSrNote = "";`);
  run('teacherSrCopyCommands()');
  await new Promise(r => setImmediate(r));
  const ta2 = unesc((els['t-grid-container'].innerHTML.match(/<textarea readonly[^>]*>([\s\S]*?)<\/textarea>/) || ['', ''])[1]);
  ok(ta2.split('\n').length === 2 && ta2.split('\n').every((l, i) => i === 0 ? l === HEAD : SHAPE.test(l)), `download: the box from hostile data holds only the folder line and the 1 good line`);
  run('teacherSrDocs = null; teacherSrNote = ""; teacherSrCmdBox = "";');
  delete els['t-grid-container']; delete box.navigator;
}

/* ══ walk: the form through srSend, with a stub page and Firestore ══ */
function page(f){
  for(const k of Object.keys(els)) delete els[k];
  const el = (id, extra) => (els[id] = Object.assign({ id, value: '', disabled: false, hidden: false, textContent: '', className: '', innerHTML: '', remove() { delete els[id]; } }, extra || {}));
  el('sr-link', { value: f.link || '' }); el('sr-song', { value: f.title || '' }); el('sr-why', { value: f.why || '' });
  el('sr-why-box', { hidden: true }); el('sr-status'); el('sr-send-btn', { textContent: run("t('sr.send')") }); el('sr-slot');
  box.document.querySelector = sel => {
    const m = /name="(sr-lyrics|sr-topic)"\]:checked/.exec(sel);
    if(!m) return null;
    const v = m[1] === 'sr-lyrics' ? f.lyricsOk : f.topicOk;
    return v === true ? { value: 'yes' } : v === false ? { value: 'no' } : null;
  };
  box.document.querySelectorAll = () => [];
}
function fakeDb(store, mode){
  const writes = [];
  const denied = () => Promise.reject(Object.assign(new Error('denied'), { code: 'permission-denied' }));
  return { writes, collection: () => ({
    where: (f, op, v) => ({ get: () => mode === 'closed' ? denied() : Promise.resolve({ forEach: fn => Object.values(store).filter(d => d[f] === v).forEach(d => fn({ id: d.id, data: () => d })) }) }),
    doc: id => ({ set: d => {
      writes.push([id, d]);
      if(mode === 'closed' || mode === 'date') return denied();
      if(mode === 'offline') return Promise.reject(Object.assign(new Error('unavailable'), { code: 'unavailable' }));
      if(store[id]) return denied();
      store[id] = Object.assign({ id }, d); return Promise.resolve();
    } }),
  }) };
}
const WEEK = run('srWeekNow()');
const walkOut = [];
async function walk(lang, label, f, opts){
  run(`setLang(${JSON.stringify(lang)})`);
  run(`__setUser({ uid: 'fake-uid-9', displayName: 'Test Student 9', email: 's9@x.test' }); srState = { uid: '', status: 'idle', list: [] };`);
  const store = {};
  if(opts.had) store['fake-uid-9_' + WEEK] = { id: 'fake-uid-9_' + WEEK, uid: 'fake-uid-9', week: WEEK, videoId: ID, title: 'Made-up Song', state: opts.had };
  const fdb = fakeDb(store, opts.mode);
  box.__db = fdb; run('db = __db;');
  page(f);
  await run('srLoad()');
  const slotBefore = els['sr-slot'].innerHTML;
  run('srFormSync()');
  await run('srSend()');
  await new Promise(r => setImmediate(r));
  const status = els['sr-status'].textContent, cls = els['sr-status'].className;
  const slot = els['sr-slot'].innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const out = { status, cls, slot, slotBefore: slotBefore.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), whyShown: !els['sr-why-box'].hidden, writes: fdb.writes, sendBtn: !!els['sr-send-btn'], disabled: els['sr-send-btn'] && els['sr-send-btn'].disabled };
  walkOut.push([lang, label, out]);
  return out;
}
const T = (k, p) => run(`t(${JSON.stringify(k)}${p ? ', ' + JSON.stringify(p) : ''})`);
for(const lang of ['en', 'es']){
  let o = await walk(lang, 'empty form', {}, {});
  ok(o.status === T('sr.errNoLink') && /err/.test(o.cls) && !o.writes.length && !o.whyShown, `walk ${lang}: empty → "${o.status}", nothing written`);
  o = await walk(lang, 'bad link', { link: 'https://notyoutube.com/watch?v=' + ID, lyricsOk: true, topicOk: true }, {});
  ok(o.status === T('sr.errBadLink') && !o.writes.length, `walk ${lang}: bad link → "${o.status}"`);
  o = await walk(lang, 'one No without a reason', { link: L, lyricsOk: false, topicOk: true }, {});
  ok(o.status === T('sr.errWhy') && o.whyShown && !o.writes.length, `walk ${lang}: one No, no reason → the box shows, "${o.status}"`);
  o = await walk(lang, 'both Yes', { link: L, lyricsOk: true, topicOk: true, title: 'Made-up Song — Test Band' }, {});
  const w = o.writes[0] && o.writes[0][1];
  ok(o.status === T('sr.sent') && /ok/.test(o.cls) && o.writes.length === 1 && o.writes[0][0] === 'fake-uid-9_' + WEEK && w.state === 'asked' && w.why === '' && w.url === URL1 && w.week === WEEK && w.period === '4' && !o.sendBtn,
    `walk ${lang}: both Yes → "${o.status}", one doc fake-uid-9_${WEEK}, state asked, no reason`);
  ok(o.slot.includes(T('sr.weekUsed', { day: run(`srNextWeekDay(${JSON.stringify(WEEK)})`) })) && o.slot.includes(T('sr.stateAsked')), `walk ${lang}: after sending, the box says "${o.slot.slice(0, 140)}"`);
  o = await walk(lang, 'one No with a reason', { link: L, lyricsOk: true, topicOk: false, why: 'There is a radio edit.' }, {});
  ok(o.status === T('sr.sent') && o.writes[0] && o.writes[0][1].why === 'There is a radio edit.' && o.writes[0][1].topicOk === false, `walk ${lang}: one No with a reason → sent with it`);
  o = await walk(lang, "this week's request already in", { link: L, lyricsOk: true, topicOk: true }, { had: 'adding' });
  ok(o.slotBefore.includes(T('sr.weekUsed', { day: run(`srNextWeekDay(${JSON.stringify(WEEK)})`) })) && o.slotBefore.includes(T('sr.stateAdding')) && !o.slotBefore.includes(T('sr.btn')),
    `walk ${lang}: this week used → no button, "${o.slotBefore.slice(0, 160)}"`);
  ok(o.status === T('sr.errAlready') && !o.sendBtn, `walk ${lang}: a second send the same week (refused by the rules) → "${o.status}"`);
  o = await walk(lang, 'rules not published', { link: L, lyricsOk: true, topicOk: true }, { mode: 'closed' });
  ok(o.slotBefore === T('sr.closed') && o.status === T('sr.closed') && !/sent/i.test(o.status), `walk ${lang}: rules not published → the box says "${o.slotBefore}", a send says "${o.status}"`);
  o = await walk(lang, "the device's date is off", { link: L, lyricsOk: true, topicOk: true }, { mode: 'date' });
  ok(o.status === T('sr.errDate') && o.sendBtn && !o.disabled, `walk ${lang}: refused with no request this week → "${o.status}", the button is back`);
  o = await walk(lang, 'connection fails', { link: L, lyricsOk: true, topicOk: true }, { mode: 'offline' });
  ok(o.status === T('sr.errFailed') && o.sendBtn && !o.disabled, `walk ${lang}: connection fails → "${o.status}", the button is back`);
}
run('setLang("en")');
{
  run(`__setUser({ uid: 'dev-user', displayName: 'Dev', email: '' }); srState = { uid: '', status: 'idle', list: [] };`);
  const h = run('srSlotHtml()');
  ok(h.includes(run("escHtml(t('sr.devBypass'))")) && !h.includes('srOpen') && run('srCanSend()') === false, 'the dev bypass: no button, "cannot send"');
  run(`__setUser({ uid: 'fake-uid-7', displayName: 'Seven', email: '' }); srState = { uid: 'fake-uid-6', status: 'ready', list: [{ week: ${JSON.stringify(WEEK)}, videoId: ${JSON.stringify(ID)}, title: 'SECRET of student 6', state: 'asked' }] };`);
  const h2 = run('srSlotHtml()');
  ok(!h2.includes('SECRET') && h2.includes(run("escHtml(t('sr.loading'))")), "a shared Chromebook: the last student's list is not drawn for the next uid");
}
/* Look 1, Part 3 (2026-11-17): on the Songs page the line and button sit in the top bar (#sr-slot.sr-box--bar) and the
   student's list in #sr-list-slot; the bar slot never takes the list, even while a re-render has removed the list slot. */
{
  run(`__setUser({ uid: 'fake-uid-8', displayName: 'Eight', email: '' }); srState = { uid: 'fake-uid-8', status: 'ready', list: [{ week: '2020-W01', videoId: ${JSON.stringify(ID)}, title: 'Made-up Old Song', state: 'declined', note: 'Test note' }] };`);
  for (const k of Object.keys(els)) delete els[k];
  const mk = (id, cls) => (els[id] = { id, hidden: true, innerHTML: '', classList: { contains: c => (cls || []).includes(c) } });
  mk('sr-slot', ['sr-box', 'sr-box--bar']); mk('sr-list-slot', ['sr-box']);
  run('srPaint()');
  ok(!els['sr-slot'].hidden && els['sr-slot'].innerHTML.includes('srOpen') && !els['sr-slot'].innerHTML.includes('sr-list') && !els['sr-list-slot'].hidden && els['sr-list-slot'].innerHTML.includes('Made-up Old Song'),
    'two slots: the line and the button in the bar, the list in #sr-list-slot');
  delete els['sr-list-slot'];
  run('srPaint()');
  ok(els['sr-slot'].innerHTML.includes('srOpen') && !els['sr-slot'].innerHTML.includes('sr-list'), 'the bar slot alone (mid re-render): no list in the bar');
  for (const k of Object.keys(els)) delete els[k];
  mk('sr-slot', ['sr-box']);
  run('srPaint()');
  ok(els['sr-slot'].innerHTML.includes('srOpen') && els['sr-slot'].innerHTML.includes('Made-up Old Song'), 'one plain slot (no bar): the line, the button and the list together, as before');
  for (const k of Object.keys(els)) delete els[k];
}

/* ══ added: "On the site" (2026-12-13). A request the teacher answers with a song: the console's picker and its
   writes, the student's list row, the pop-up once per page load, the seen list per student. ══ */
{
  /* the rules and the code agree on the song's shape */
  const rules = read('firestore.rules');
  const blk = (rules.match(/match \/songRequests\/\{requestId\} \{[\s\S]*?\n    \}/) || [''])[0];
  const reSrc = run('SR_SONG_RE.source');
  ok(blk.includes(`matches('${reSrc}')`) && run('TEACHER_SR_SONG_RE.source') === reSrc && blk.includes(`song.size() <= ${run('SR_SONG_MAX')}`) && run('SR_SONG_MAX') === 80,
    `added: the song's shape ${reSrc} and cap 80 are the same in the page, the console and the rules`);
  ok(blk.includes("state in ['asked', 'adding', 'declined', 'added']") && blk.includes("hasOnly(['state', 'note', 'song'])") && blk.includes("state != 'added' || 'song' in request.resource.data"),
    "added: the rules let the teacher set 'added', change only state, note and song, and need a song for 'added'");
  ok(run('TEACHER_SR_STATES.added') === 'On the site' && JSON.stringify(run('TEACHER_SR_PLAIN')) === '["adding","declined","asked"]', "added: the console's state label is \"On the site\"; the plain buttons never set it");
  ok(run('t("sr.stateAdded")') === 'On the site' && run('setLang("es"); t("sr.stateAdded")') === 'Ya está en el sitio', 'added: the list state reads "On the site" / "Ya está en el sitio"');
  run('setLang("en")');

  /* the student's list: the name opens the song */
  const GOOD = 'let it be';
  const mk = (n, extra) => Object.assign({ id: `fake-uid-1_2026-W${40 + n}`, uid: 'fake-uid-1', week: `2026-W${40 + n}`, videoId: ID, title: 'Made-up ' + n, state: 'added', song: GOOD }, extra);
  run(`__setUser({ uid: 'fake-uid-1', displayName: 'Test Student', email: 's1@x.test' });`);
  const h1 = run(`srListHtml(${JSON.stringify([mk(1)])})`);
  ok(/<button type="button" class="sr-song-link" onclick="srOpenSong\(&quot;let it be&quot;\)">Made-up 1<\/button>/.test(h1) && !/href=/.test(h1) && h1.includes('sr-state-added') && h1.includes('>On the site<'),
    "added: the list row's name is a button that opens the song (no YouTube link), the state reads \"On the site\"");
  const bad = [mk(2, { song: EVIL }), mk(3, { song: 'Let It Be' }), mk(4, { song: 'a'.repeat(81) }), mk(5, { song: 5 }), mk(6, { state: 'asked' })];
  const hb = run(`srListHtml(${JSON.stringify(bad)})`);
  ok(!RAW.test(hb) && !/srOpenSong/.test(hb) && (hb.match(/href="[^"]*"/g) || []).length === 5, "added: a song that is not a key (markup, a capital, 81 characters, a number) or a request not 'added' gets no button: the YouTube link as before (5 of 5)");
  run('setLang("es")');
  ok(run(`srListHtml(${JSON.stringify([mk(1)])})`).includes('>Ya está en el sitio<'), 'added: the Spanish list row reads "Ya está en el sitio"');
  run('setLang("en")');

  /* the pop-up */
  const entry = (n, extra) => mk(n, extra);
  const SONGS = [{ key: 'let it be', title: 'Let It Be' }, { key: 'wonderwall', title: 'Wonderwall' }];
  /* songsAllSongs / songsSongKey stand in for app/explore.js (a lookup by key; the key of an ASCII title). */
  run(`function songsTakeModuleSongs(){}  function songsAllSongs(){ return ${JSON.stringify(SONGS)}; }  function songsSongKey(x){ return String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }`);
  run('var __shown = []; var __realShow = srAddedShow; srAddedShow = function(e){ __shown.push(e); }');
  els.app = { style: { display: 'block' }, inert: false };
  const seenKey = u => 'gc-srSeen:' + u;
  const seenList = u => { try { return JSON.parse(LS[seenKey(u)]); } catch (e) { return null; } };
  const tryShow = (uid, list, tag) => {
    run(`__setUser({ uid: ${JSON.stringify(uid)}, displayName: 'T', email: '${uid}@x.test' }); srState = { uid: ${JSON.stringify(uid)}, status: 'ready', list: ${JSON.stringify(list)} }; __shown.length = 0; srAddedTry(${JSON.stringify(uid)}, 0);`);
    return run('__shown.slice()');
  };
  for (const k of Object.keys(LS)) delete LS[k];
  let shown = tryShow('fake-uid-1', [entry(1), entry(2, { song: 'wonderwall' }), entry(3, { state: 'asked', song: undefined })]);
  ok(shown.length === 1 && shown[0].length === 2 && shown[0][0].song === 'let it be' && shown[0][0].title === 'Let It Be' && shown[0][1].title === 'Wonderwall',
    `added pop-up: 2 added requests of 3 → one pop-up, 2 songs, with the Songs-page titles (${JSON.stringify(shown)})`);
  ok((seenList('fake-uid-1') || []).join() === 'fake-uid-1_2026-W41|let it be,fake-uid-1_2026-W42|wonderwall', `added pop-up: both marked seen the moment it showed, under the student's own key (${LS[seenKey('fake-uid-1')]})`);
  shown = tryShow('fake-uid-1', [entry(1), entry(2, { song: 'wonderwall' })]);
  ok(shown.length === 0, 'added pop-up: the same two again (a second look in the same load, or the next load) show nothing');
  shown = tryShow('fake-uid-1', [entry(1), entry(2, { song: 'wonderwall' }), entry(8, { song: 'wonderwall', title: '' })]);
  ok(shown.length === 1 && shown[0].length === 1 && shown[0][0].song === 'wonderwall', 'added pop-up: a new added request for a song shows alone');
  ok((seenList('fake-uid-1') || []).length === 3, 'added pop-up: three seen now');
  shown = tryShow('fake-uid-1', [entry(1, { song: 'wonderwall' })]);
  ok(shown.length === 1 && shown[0][0].song === 'wonderwall', 'added pop-up: the same request re-linked to another song is told again');
  LS[seenKey('fake-uid-1')] = JSON.stringify(['fake-uid-1_2026-W41|wonderwall', 'fake-uid-1_2026-W30|gone', 'fake-uid-1_2026-W31|let it be']);
  shown = tryShow('fake-uid-1', [entry(1, { song: 'wonderwall' }), entry(3, { state: 'declined', song: undefined })]);
  ok((seenList('fake-uid-1') || []).join() === 'fake-uid-1_2026-W41|wonderwall' && shown.length === 0, 'added pop-up: nothing new → nothing shown, and ids no longer in the list (or no longer added) are dropped from the stored list');
  shown = tryShow('fake-uid-1', []);
  ok(!(seenKey('fake-uid-1') in LS), 'added pop-up: no added request left → the stored key is removed');
  /* a second student on the same Chromebook */
  shown = tryShow('fake-uid-2', [entry(1, { uid: 'fake-uid-2', id: 'fake-uid-2_2026-W41' })]);
  ok(shown.length === 1 && (seenList('fake-uid-2') || []).join() === 'fake-uid-2_2026-W41|let it be', 'added pop-up: another student on this device is told for their own request');
  shown = tryShow('fake-uid-1', [entry(1)]);
  ok(shown.length === 1 && Object.keys(LS).join() === `${seenKey('fake-uid-2')},${seenKey('fake-uid-1')}`, 'added pop-up: the first student is still told (the second student\'s list never counted for them); one key per student, nothing else stored');
  /* typed title, then the untitled line, for a song the page does not know */
  for (const k of Object.keys(LS)) delete LS[k];
  shown = tryShow('fake-uid-1', [entry(1, { song: 'no such song', title: 'Typed Title' }), entry(2, { song: 'other missing', title: '' })]);
  ok(shown.length === 1 && shown[0].map(e => e.title).join('|') === 'Typed Title|YouTube video', `added pop-up: an unknown song shows the title the student typed, then the list's untitled line (${shown[0] && shown[0].map(e => e.title).join('|')})`);
  /* two requests for one song: one line */
  for (const k of Object.keys(LS)) delete LS[k];
  shown = tryShow('fake-uid-1', [entry(1), entry(2)]);
  ok(shown.length === 1 && shown[0].length === 1 && (seenList('fake-uid-1') || []).length === 2, 'added pop-up: two requests for the same song are one line, both marked seen');
  /* not over another dialog, not behind the gate, not before the app is up */
  for (const k of Object.keys(LS)) delete LS[k];
  const cases = [
    ['another dialog is open', () => { els.app.inert = true; }, () => { els.app.inert = false; }],
    ['the app is not on screen', () => { els.app.style.display = 'none'; }, () => { els.app.style.display = 'block'; }],
    ['the activity gate is up', () => { box.document.body.classList.contains = () => true; }, () => { box.document.body.classList.contains = () => false; }],
    /* R1-1 (review 2026-12-13): the Games screen, Live In-Class Games and its invite are aria-modal, not .daily5-overlay. */
    ['a shown aria-modal screen is up (Games, the live-game invite)', () => { box.document.__qsaWas = box.document.querySelectorAll; box.document.querySelectorAll = q => (/aria-modal/.test(q) ? [{ closest: () => null, getClientRects: () => [{}] }] : []); }, () => { box.document.querySelectorAll = box.document.__qsaWas; }],
    ['the student is typing in a box', () => { box.document.activeElement = { tagName: 'INPUT' }; }, () => { box.document.activeElement = null; }],
  ];
  for (const [label, on, off] of cases) {
    on(); run('__timers = []');
    shown = tryShow('fake-uid-1', [entry(1)]);
    const waited = run('__timers.length') === 1 && run('__timers[0][1]') === 2000;
    ok(shown.length === 0 && waited && !(seenKey('fake-uid-1') in LS), `added pop-up: not shown while ${label}; looks again in 2 s; nothing marked seen`);
    off();
  }
  run('__timers = []');
  shown = tryShow('fake-uid-1', [entry(1)]);
  ok(shown.length === 1, 'added pop-up: shown once the way is clear');
  /* who gets it */
  const startCalls = async (u) => {
    run(`__setUser(${JSON.stringify(u)}); srAddedStarted = false; srState = { uid: '', status: 'idle', list: [] }; var __loads = 0; srLoad = async function(){ __loads++; }; true`);
    await run('srAddedStart()');
    return run('__loads');
  };
  ok(await startCalls({ uid: 'dev-user', displayName: 'Dev', email: '' }) === 0, 'added pop-up: the dev bypass is never asked');
  ok(await startCalls({ uid: 'fake-teacher', displayName: 'T', email: 'teacher@example.test' }) === 0, 'added pop-up: the teacher previewing the student site is never asked');
  run('IS_TEACHER_MODE = true');
  ok(await startCalls({ uid: 'fake-uid-1', displayName: 'T', email: 't@x.test' }) === 0, 'added pop-up: the console is never asked');
  run('IS_TEACHER_MODE = false');
  ok(await startCalls({ uid: 'fake-uid-1', displayName: 'T', email: 't@x.test' }) === 1, 'added pop-up: a student is asked: one list read');
  ok(await run('(async () => { await srAddedStart(); return __loads; })()') === 1, 'added pop-up: only once per page load (a second start reads nothing)');
  /* the dialog's words, English and Spanish, no exclamation point, every value escaped */
  const html = (lang, entries) => run(`setLang(${JSON.stringify(lang)}); srAddedHtml(${JSON.stringify(entries)})`);
  const one = html('en', [{ song: 'let it be', title: 'Let It Be' }]);
  ok(one.includes('A song you asked for is on the site') && one.includes('Let It Be is on the Songs page now.') && one.includes('>Open it<') && one.includes('>Close<') && !/!/.test(one.replace(/&[a-z]+;|<[^>]*>/g, '')),
    'added pop-up (English): title, "{title} is on the Songs page now.", Open it, Close, no exclamation point');
  const es = html('es', [{ song: 'let it be', title: 'Let It Be' }]);
  ok(es.includes('Una canción que pediste ya está en el sitio') && es.includes('Let It Be ya está en la página Canciones.') && es.includes('>Abrirla<') && es.includes('>Cerrar<') && !/!/.test(es.replace(/&[a-z]+;|<[^>]*>/g, '')),
    'added pop-up (Spanish): title, "{title} ya está en la página Canciones.", Abrirla, Cerrar, no exclamation point');
  run('setLang("en")');
  const evil = html('en', [{ song: 'let it be', title: EVIL }, { song: 'wonderwall', title: 'Wonderwall' }]);
  ok(!RAW.test(evil) && evil.includes(run(`escHtml(${JSON.stringify(EVIL)})`)) && (evil.match(/srOpenSong\(&quot;[a-z ]+&quot;\)/g) || []).length === 2 && (evil.match(/ on[a-z]+="/g) || []).length === 3,
    'added pop-up: a typed title is escaped; two songs, two Open buttons with their key as a JSON argument, one Close; no other handler');

  /* R2-2 (review 2026-12-13): the round-1 fixes, each guarded here. */
  ok(run(`(srRowFor([{ key: 'blues de 12 compases en e', title: 'Blues de 12 compases en E', sg: { name: '12-Bar Blues in E' } }, { key: 'other', title: 'Other' }], '12 bar blues in e') || {}).title`) === 'Blues de 12 compases en E'
    && run(`(srRowFor([{ key: 'x', sg: { name: 'Let It Be' } }, { key: 'let it be', title: 'Exact' }], 'let it be') || {}).title`) === 'Exact'
    && run(`srRowFor([{ key: 'x', sg: { name: 'Y' } }], 'let it be')`) === null,
    'added pop-up: a Spanish page finds the song by its English key (the console writes English keys); an exact key wins; an unknown key finds nothing');
  {
    let focused = null;
    const wasCreate = box.document.createElement, wasOpen = box.openOverlay;
    box.document.createElement = () => ({ addEventListener() {}, querySelector: q => ({ sel: q }) });
    box.openOverlay = (ov, el) => { focused = el && el.sel; };
    run(`__realShow([{ song: 'let it be', title: 'Let It Be' }])`);
    box.document.createElement = wasCreate; box.openOverlay = wasOpen;
    ok(focused === '.sr-added-close', `added pop-up: focus starts on Close, not Open it (a Space meant for another box opens nothing) (${focused})`);
  }
  {
    for (const k of Object.keys(LS)) delete LS[k];
    run('__timers = []');
    shown = tryShow('fake-uid-1', [entry(1)]);
    const markedAtShow = (seenList('fake-uid-1') || []).length === 1;
    els['sr-added-overlay'] = { remove() {} };
    run('__timers = []; srAddedYield()');
    const unmarked = !(seenKey('fake-uid-1') in LS);
    const again = run('__timers.length') === 1 && run('__timers[0][1]') === 2000;
    shown = tryShow('fake-uid-1', [entry(1)]);
    run('srAddedClose()');
    run('srAddedUnmark()');   // what the page's pagehide does: after a real Close nothing is taken back
    delete els['sr-added-overlay'];
    ok(markedAtShow && unmarked && again && shown.length === 1 && (seenList('fake-uid-1') || []).length === 1,
      'added pop-up: a live-game invite arriving on top makes it step aside, un-told, and look again in 2 s; after the student closes it, an unload takes nothing back');
  }

  /* the console: block, filters, picker */
  const at = s => ({ seconds: s, nanoseconds: 0 });
  const cdocs = [
    { id: 'fake-uid-1_2026-W46', uid: 'fake-uid-1', email: 's1@x.test', period: '4', week: '2026-W46', videoId: ID, lyricsOk: true, topicOk: true, why: '', title: 'Let It Be', state: 'added', song: 'let it be', createdAt: at(1763000001) },
    { id: 'fake-uid-2_2026-W46', uid: 'fake-uid-2', email: 's2@x.test', period: '7', week: '2026-W46', videoId: ID, lyricsOk: true, topicOk: true, why: '', title: 'Let It Be', state: 'added', song: 'let it be', createdAt: at(1763000002) },
    { id: 'fake-uid-3_2026-W46', uid: 'fake-uid-3', email: 's3@x.test', period: '4', week: '2026-W46', videoId: 'aaaaaaaaaaa', lyricsOk: true, topicOk: true, why: '', title: 'Wonderwall', state: 'asked', createdAt: at(1763000003) },
  ];
  run(`teacherSrPickSongs = ${JSON.stringify([{ key: 'let it be', title: 'Let It Be', label: 'Let It Be – The Test Band' }, { key: 'wonderwall', title: 'Wonderwall', label: 'Wonderwall' }])}; teacherSrPickKey = ''; teacherSrFilter = 'waiting';`);
  const w = run(`teacherSrHtml(${JSON.stringify(cdocs)})`);
  ok(w.includes('Waiting (1)') && w.includes('All (3)') && !w.includes('Let It Be') && w.includes('Wonderwall'), 'added console: "On the site" is not waiting: Waiting (1), the Waiting filter hides that block');
  run('teacherSrFilter = "all";');
  const a = run(`teacherSrHtml(${JSON.stringify(cdocs)})`);
  ok(a.includes('On the site: Let It Be') && a.includes('data-tsr-act="pick"') && a.includes('On the site…') && !/ on[a-z]+="/i.test(a.replace(/ data-[a-z-]+="[^"]*"/g, '')),
    'added console: the block says "On the site: <title>", every block has an "On the site…" button, no inline handler');
  ok(run(`teacherSrState('added')`) === 'added' && run(`teacherSrStateLabel('added')`) === 'On the site', 'added console: teacherSrState keeps "added"');
  run(`teacherSrPickKey = ${JSON.stringify(run(`teacherSrGroups(${JSON.stringify(cdocs)})`).find(g => g.title === 'Wonderwall').key)};`);
  const p = run(`teacherSrHtml(${JSON.stringify(cdocs)})`);
  ok(/<select data-tsr-pick-sel[^>]*>/.test(p) && p.includes('<option value="let it be">Let It Be – The Test Band</option>') && p.includes('<option value="wonderwall" selected>Wonderwall</option>') && p.includes('data-tsr-act="savesong"') && p.includes('Choose a song…'),
    "added console: the picker lists the songs \"Title – Artist\", pre-selects the song whose key is the block's title, has Save");
  run(`teacherSrPickKey = ${JSON.stringify(run(`teacherSrGroups(${JSON.stringify(cdocs)})`).find(g => g.title === 'Wonderwall').key)}; teacherSrPickSongs = [{ key: 'let it be', title: ${JSON.stringify(EVIL)}, label: ${JSON.stringify(EVIL + ' – ' + EVIL)} }];`);
  const pe = run(`teacherSrHtml(${JSON.stringify(cdocs)})`);
  ok(!RAW.test(pe) && pe.includes(run(`escHtml(${JSON.stringify(EVIL + ' – ' + EVIL)})`)), 'added console: a hostile song title is escaped in the picker');
  /* writes */
  const ops = [];
  const mkDb = (mode) => ({ collection: n => ({ doc: id => ({ path: n + '/' + id }) }), batch: () => { const mine = []; return { update: (ref, f) => mine.push([ref.path, f]), commit: async () => { if (mode) { const e = new Error('x'); e.code = mode; throw e; } ops.push(...mine); } }; } });
  box.__db = mkDb(''); run('db = __db;');
  box.firebase.firestore.FieldValue.delete = () => '<delete>';
  const wdocs = JSON.parse(JSON.stringify(cdocs));
  run(`teacherSrDocs = ${JSON.stringify(wdocs)}; teacherView = 'other'; teacherSrWritesOpen = 0; teacherSrBusy = new Set(); teacherSrPickSongs = ${JSON.stringify(SONGS.map(x => ({ key: x.key, title: x.title, label: x.title })))};`);
  const gkey = ttl => run(`teacherSrGroups(teacherSrDocs).find(g => g.title === ${JSON.stringify(ttl)}).key`);
  const sel = v => { els['t-grid-container'] = { querySelector: () => null, addEventListener() {}, innerHTML: '' }; box.document.querySelector = q => (/data-tsr-pick-sel/.test(q) ? { value: v } : null); };
  /* Save "On the site" on the Wonderwall block (1 request, asked) */
  sel('wonderwall');
  run(`teacherSrSaveSong(${JSON.stringify(gkey('Wonderwall'))})`);
  await new Promise(r => setImmediate(r));
  ok(ops.length === 1 && ops[0][0] === 'songRequests/fake-uid-3_2026-W46' && JSON.stringify(ops[0][1]) === '{"state":"added","song":"wonderwall"}', `added console: Save writes {state:'added', song} on the block's request (${JSON.stringify(ops)})`);
  ok(run('teacherSrDocs.find(d => d.id === "fake-uid-3_2026-W46").state') === 'added' && run('teacherSrDocs.find(d => d.id === "fake-uid-3_2026-W46").song') === 'wonderwall' && /set to "On the site" as Wonderwall/.test(run('teacherSrNote')), `added console: after the write the screen's copy and the note agree ("${run('teacherSrNote')}")`);
  /* Save on a two-request block already added with that song: nothing to write; another song: both change */
  ops.length = 0; sel('let it be');
  run(`teacherSrSaveSong(${JSON.stringify(gkey('Let It Be'))})`);
  await new Promise(r => setImmediate(r));
  ok(ops.length === 0 && /^Already "On the site" as Let It Be/.test(run('teacherSrNote')), 'added console: Save with the song they already have writes nothing');
  sel('wonderwall');
  run(`teacherSrSaveSong(${JSON.stringify(gkey('Let It Be'))})`);
  await new Promise(r => setImmediate(r));
  ok(ops.length === 2 && ops.every(o => o[1].state === 'added' && o[1].song === 'wonderwall'), 'added console: Save with another song sets it on every request of the block in one batch (2 of 2)');
  /* Save with nothing chosen */
  ops.length = 0; sel('');
  run(`teacherSrSaveSong(${JSON.stringify(gkey('Let It Be'))})`);
  ok(ops.length === 0 && run('teacherSrNote') === 'Choose a song first.', 'added console: Save with "Choose a song…" writes nothing and says so');
  /* the other buttons delete the song (only where there is one) */
  run(`teacherSrSetState(${JSON.stringify(gkey('Let It Be'))}, 'asked')`);
  await new Promise(r => setImmediate(r));
  ok(ops.length === 2 && ops.every(o => o[1].state === 'asked' && o[1].song === '<delete>') && run('teacherSrDocs.filter(d => d.song !== undefined).length') === 1, 'added console: "Back to Waiting" sets the state and deletes `song` on both requests; the screen copy has no song (only Wonderwall\'s left: 1)');
  ops.length = 0;
  run(`teacherSrSetState(${JSON.stringify(gkey('Wonderwall'))}, 'declined')`);
  await new Promise(r => setImmediate(r));
  ok(ops.length === 1 && ops[0][1].state === 'declined' && ops[0][1].song === '<delete>', '"Not this one" on an added request deletes its song too');
  ops.length = 0;
  run(`teacherSrSetState(${JSON.stringify(gkey('Wonderwall'))}, 'adding')`);
  await new Promise(r => setImmediate(r));
  ok(ops.length === 1 && JSON.stringify(ops[0][1]) === '{"state":"adding"}', '"Adding it" on a request with no song writes the state alone (no delete of a field that is not there)');
  /* a refused write */
  const addedBefore = run('teacherSrDocs.filter(d => d.state === "added").length');
  ops.length = 0; box.__db = mkDb('permission-denied'); run('db = __db;'); sel('wonderwall');
  run(`teacherSrSaveSong(${JSON.stringify(gkey('Let It Be'))})`);
  await new Promise(r => setImmediate(r));
  ok(ops.length === 0 && /^Nothing was saved: the rules refused it\. "On the site" needs the newest firestore\.rules pasted into the Firebase console/.test(run('teacherSrNote')), `added console: a refused Save says the rules paste is needed ("${run('teacherSrNote').slice(0, 110)}…")`);
  ok(run('teacherSrDocs.filter(d => d.state === "added").length') === addedBefore && addedBefore === 0, 'added console: a refused Save changes nothing on screen (0 added before, 0 after)');
  /* the plain click path never sets 'added' without a song */
  run('teacherView = "songrequests"');
  els['t-grid-container'] = { querySelector: () => null, addEventListener() {}, innerHTML: '' };
  box.__db = mkDb(''); run('db = __db;');
  run(`teacherSrClick({ target: { closest: q => (q === '[data-tsr-act]' ? { disabled: false, dataset: { tsrAct: 'added', tsrKey: ${JSON.stringify(gkey('Let It Be'))} } } : null) } })`);
  await new Promise(r => setImmediate(r));
  ok(run('teacherSrDocs.filter(d => d.state === "added").length') === 0 && ops.length === 0, "added console: a click that names act 'added' without the picker does nothing");
  run('teacherView = "other"');
  delete els['t-grid-container']; box.document.querySelector = () => null;
  for (const k of Object.keys(LS)) delete LS[k];
  run(`__setUser(null)`);
}
if(WALK){
  console.log('\n── The form, state by state ──');
  for(const [lang, label, o] of walkOut) console.log(`[${lang}] ${label}\n      box before: ${o.slotBefore || '(empty)'}\n      status: ${o.status || '(none)'}${o.whyShown ? '   [the reason box is showing]' : ''}\n      box after: ${o.slot}`);
}
console.log(`\nsong-requests-sim: ${cases} cases, ${fails} failed (links: ${yesOk} of ${YES.length} accepted, ${noOk} of ${NO.length} refused)`);
process.exit(fails ? 1 : 0);
