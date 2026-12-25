/* tools/checks/privacy.mjs — rules and privacy: the school gate, removing one student, the error log, song requests,
   the privacy notice, the student-data hook, recording zips.
   Sections: 1dt, 1ee, 1de, 1dr, 1ec, 1dc, 1dd, 1gq, 1gr.
   Part of tools/checks.mjs (cut into one file per area on 2026-12-05; section numbers, headings and run order
   unchanged): tools/checks.mjs imports these and runs them in its main(), in its fixed order. Shared helpers and the
   run's counts (TALLY) are in ./lib.mjs. */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { siteParts, siteSource } from '../site-src.mjs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { ROOT, rulesGate, C, ok, warn, err, head, TALLY, stripJsComments, jsFunctionBody } from './lib.mjs';

/* ════════════════════════════════════════════════════════════════════
   1de. THE ANONYMOUS ERROR LOG (2026-11-13) — SITE_ERRORS in app/boot.js, the
   siteErrors block of firestore.rules, the console's Error log view
   (teacher-errors.js).
   The logger and the view are RUN by tools/site-errors-sim.mjs (Node, about a
   second: real code in a vm, a stub Firestore, a rule mirror parsed from
   firestore.rules); its count of cases is pinned so deleting one to get green
   fails here. The rest are source pins a run cannot see: the ten field names
   are the same in the doc the logger builds, its FIELDS list, the rules'
   hasOnly and hasAll, and the fields the view reads; the logger's caps, line
   and col maximum, kinds, languages and day pattern equal the rules'; the
   block allows only a create for any school account (isSchool(), since
   2026-11-13) and read + delete for
   the teacher (no update, no write), and the create still requires an SDK
   auto-id (errorId 20 letters and digits); and the logger never names the progress
   save (progress, ensureDb, flushSave, queueSave): it shares Firestore's write
   queue with the save, so it must stay a bystander. The emulator half is
   tools/site-errors-rules-test.mjs (it needs Java; run by hand).
   ════════════════════════════════════════════════════════════════════ */
const SITE_ERRORS_SIM_PIN = 161;
/* ════════════════════════════════════════════════════════════════════
   1dt. THE SCHOOL-ACCOUNTS GATE (2026-11-13, review R1-8; one file since
   2026-11-14) — firestore.rules holds isSchool(): only a verified @seq.org
   address, or an account the teacher allowed (config/access), reads the
   class-wide documents and writes as a student. The second paste waited in
   its own file until paste-2 day (2026-11-14), when one commit moved it
   into firestore.rules and deleted that file.
   TWO LAYERS (Jonathan, 2026-11-14: "Add a fingerprint pin, then ship"):
   1. THE FINGERPRINT, the guard that cannot be talked around:
      RULES_FILE_SHA256 is the sha256 of firestore.rules exactly as on disk
      (bytes; no git, no normalising, so it works in a shallow clone and on
      a dirty tree, and a CRLF checkout fails with a line that says so; a
      missing file fails). ANY change to the file fails until it is
      re-pinned in the same commit, which is the moment the change is
      Always Reviewed (site-reviewer-deep), runs the emulator rules
      tools, and is handed to Jonathan to paste.
   2. THE TEXT READING below, a second layer that catches common slips and
      explains them. It is known NOT to be a proof: it reads the text with
      its own small lexer, and three review rounds found places where that
      reading differs from the real rules compiler's (round 3: a keyword
      glued to a number, an apostrophe or "&" inside a path, a path ending
      in "." before a statement; those now fail closed, but the class of
      hole is "1dt reads the text differently from the compiler"). It
      checks:
     - the four gate functions are each defined ONCE in the whole file (a
       second one, or one inside a block that shadows it, fails) and each
       body is the pinned one: isSchool() (SCHOOL_GATE_BODY: dropping
       email_verified, or "== true" read as "!= false", fails), isTeacher()
       (TEACHER_GATE_BODY), isSignedIn() (SIGNED_IN_BODY), and pmOwner()
       (isSchool() plus the owner). Bodies are compared with the whitespace
       outside strings taken out, so re-wrapping lines is not a change. No
       function may be defined twice anywhere, nor named like a built-in
       (exists, get, string, …: a file that redefines exists() or get()
       makes isSchool() true for everyone);
     - the file is read STRUCTURALLY: the number of allow statements, match
       blocks and function definitions 1dt parsed must equal the number of
       those keywords in the text (outside comments, strings and field
       names), and no condition may contain one of them. A missing ";"
       (which the rules compiler accepts, making the next allow live inside
       the previous condition) therefore fails;
     - isSchool() is used SCHOOL_GATE_USES times (outside comments and strings);
     - every allow rule is GATED. Comments and string literals are taken out
       first (a quote-aware scan, so a ";" or "//" inside a string changes
       nothing). An allow with no condition ("allow read;") is open. A
       condition with a "?" (a ternary) is not read: 1dt fails and says so
       (fail closed: a rules edit is rare and always reviewed). Otherwise
       each top-level "||" alternative must have isSchool(),
       pmOwner(<a wildcard of the rule's own path>), isTeacher() or false
       (a gate may be written "== true") as one of its top-level "&&" parts
       (after taking off outer brackets; spaces ignored); with "?" refused and "||"
       split first, such a part makes the alternative false without it.
       Anything else (true, request.auth != null, isSignedIn(), a helper
       1dt does not know, the owner check alone) fails, unless it is a
       stated exception in SCHOOL_GATE_EXCEPTIONS: today only accessRequests'
       get and create (isSignedIn(): the one door for an account that is not
       let in), whose WHOLE condition is pinned (spaces ignored);
     - the list of allow rules a school account passes (SCHOOL_GATED: the
       path and the operations) is exactly the pinned one, so dropping the
       gate from one block, or adding a student block, fails here until it
       is re-pinned on purpose (and Jonathan pastes the rules);
     - THE GUEST LINK (2026-12-12; firestore.rules, isGuest(), config/guest, guestPasses): isGuest() and its two helpers
     guestCfg() and guestLinkOpen() have pinned bodies (GUEST_BODY, GUEST_CFG_BODY, GUEST_LINK_BODY); the allow rules
     that name isGuest() are exactly GUEST_GATED (seven look-only reads: six, and the song download counter's read
     songFilesUsage, which a guest only READS and never raises: a leaked link must not be able to fill it), each with its
     pinned whole condition (exactly "isSchool() [|| isSongUploader()] || isGuest()", except the counter's: "isSchool() || (isGuest() && songFilesThisMonth(month))", the server's month only); isGuest() is named that many times outside its definition (a use inside another
     function, or a second use in a rule, fails); guestLinkOpen() is named exactly in isGuest() and the pass's
     create/update; the pass rules (guestPasses get, create and update) are stated exceptions with their WHOLE
     condition pinned, like accessRequests; config/guest and the pass's teacher rules are teacher-only, which 1dt
     already accepts (config/guest's whole shape is pinned by tools/guest-rules-test.mjs, not here);
     - no paste-2 file exists, and no tracked file names one (the old
       second-file name, built below from two halves so this file does not
       name it).
   NOT guarded here: WHO within the class (the owner checks such as
   request.auth.uid == userId on progress, answers, songRequests and
   accessRequests), and teacher-only rules (a new or wider isTeacher()
   rule stays green). Those are held by the emulator tools, rules-core-test
   and song-requests-rules-test above all, on GitHub after every push.
   The emulator half is the rules tools (.github/workflows/rules.yml),
   which since 2026-11-14 refuse a rules text without isSchool().
   ════════════════════════════════════════════════════════════════════ */
const SCHOOL_GATE_USES = 25;   // 6 class-wide reads + 11 student writes (progress counts once: read, write); 2026-11-13 +2: songRequests (a student's create, and the read of their own); 2026-11-14 +5: song files (read the files, read the pieces, read the month's counter, create it, raise it); 2026-11-14 +2: built songs (get one song, read the list); 2026-11-17 -2: rankBoard closed (its read and its write); 2026-12-07 +1: a lyric sheet edit (get one, sheetEdits)
/* The FINGERPRINT of firestore.rules: the sha256 of the file's bytes exactly as on disk (no line-ending or whitespace
   normalising). Jonathan, 2026-11-14: "Add a fingerprint pin, then ship". Any change to the file fails 1dt until this
   is re-pinned on purpose, in the same commit as the rules change. 2026-11-14: the school-accounts paste 2 (Paste B).
   2026-11-14, later (Paste C, not published yet): the teacher may delete one student's progress doc and practice-minutes
   docs (teacher-remove.js), and the header no longer offers `firebase deploy` for the class rules.
   2026-11-14, Song builder Part a1 (Paste D): a new add-only block for builtSongs/{id},
   builtSongsMeta/list and songDrafts/{id} (tools/built-songs-rules-test.mjs), the path list, two paste-2 notes.
   2026-11-14, Part a1 review round 1 (still Paste D): a title of spaces only is refused, gainDb and sourceSha256 are
   checked when present, and comments (v is the format version; the list's entries are the page's to check; paste 2).
   2026-11-15 (Paste E): practice minutes have no daily limit (Jonathan: "it should be actual minutes"); the minutes
   ceilings are 24 hours a day (dayCeilingSeconds() = 86400, was dailyCapSeconds() = 1200), 7 x that a week and on
   weekBoard; rankBoard keeps its old number, written out (480000).
   2026-11-17 (Paste F): the rankBoard block is removed (the class rank, unused since 2026-11-13): no account may read,
   write or delete rankBoard/*; the comments that described it say so; SCHOOL_GATE_USES 26 -> 24, SCHOOL_GATED 29 -> 27.
   2026-12-07 (Paste G): sheetEdits (LYRIC SHEET EDITS: a lyric sheet typed in the console, teacher-sheets.js): a
   school account gets one, the teacher lists, writes the exact shape and deletes; tools/sheet-edits-rules-test.mjs.
   2026-12-12 (Paste H): guest link: config/guest (teacher only), guestPasses/{uid}, isGuest() and "|| isGuest()" on
   look-only reads (six at first, seven since round 2, below: GUEST_GATED; a guest never raises the song download
   counter); tools/guest-rules-test.mjs. 2026-12-12 (Paste H, before it was pasted): the counter's three rules were
   first drafted with "|| isGuest()" and taken out again, so they are as at 3e90b46. 2026-12-12 (Paste H, round 2,
   before it was pasted): the counter's READ gains "|| isGuest()" (GUEST_GATED 6 -> 7: a guest honours the month's
   limit like a student); its create and update stay as at 3e90b46, so a guest never raises it. 2026-12-12 (Paste H, round 3, before it was
   pasted): that read becomes "isSchool() || (isGuest() && songFilesThisMonth(month))": a guest reads only the
   server's month, so a wrong device date is refused and the loader stops it ('clock') like a student. */
const RULES_FILE_SHA256 = 'cfc2a04d6790da18cb4da8e398c32b010b6d7bf14c88f644fc4dc70850099166';
const TEACHER_GATE_BODY = "return request.auth != null && request.auth.token.email == 'jhoffman@seq.org' && request.auth.token.email_verified == true && request.auth.token.firebase.sign_in_provider != 'anonymous';";
const SIGNED_IN_BODY = "return request.auth != null;";
const SCHOOL_GATE_BODY = "return request.auth != null && ((request.auth.token.get('email_verified', false) == true && request.auth.token.get('email', '').lower().matches('^[^@]+@seq[.]org$') && request.auth.token.firebase.sign_in_provider != 'anonymous') || (exists(/databases/$(database)/documents/config/access) && get(/databases/$(database)/documents/config/access).data.get('allow', {}).get(request.auth.uid, false) == true));";
/* THE SONG UPLOADER (2026-12-10): one anonymous account, pinned by uid AND sign-in method (firestore.rules,
   isSongUploader(); tools/song-upload.mjs). Its body is pinned with the uid in it, so a new uid is a re-pin here, in the
   same commit as the rules (and a paste). It may pass exactly the four song-file rules below and no other: 1dt reads
   isSongUploader() as a gate of its own and fails any rule outside this list that names it (review round 3: a text
   check in the emulator test could be fooled; this one reads every allow statement). */
const SONG_UPLOADER_UID = 'nKeWmJOG1tc4q9zphvNSJNQExfG2';
const SONG_UPLOADER_BODY = `return request.auth != null && request.auth.uid == '${SONG_UPLOADER_UID}' && request.auth.token.firebase.sign_in_provider == 'anonymous';`;
const UPLOADER_GATED = [
  '/songFiles/{fileId} read',
  '/songFiles/{fileId} create,update',
  '/songFiles/{fileId}/pieces/{pieceId} read',
  '/songFiles/{fileId}/pieces/{pieceId} create,update',
];
/* THE GUEST LINK (2026-12-12): isGuest() = an anonymous sign-in whose guestPasses/{uid} pass holds config/guest's code while
   the link is open (firestore.rules; tools/guest-rules-test.mjs). The three function bodies are pinned. It may pass exactly
   the seven allow rules below, each with its WHOLE condition pinned (the value; keys are "path ops"): a look-only read as
   "isSchool() || isGuest()" (the song-file reads also keep "|| isSongUploader()"). The song download counter
   (songFilesUsage): a guest READS the server's month's (the pinned condition ends "|| (isGuest() && songFilesThisMonth(month))":
   a wrong device date is refused and the loader stops it, so it honours the month's limit) but never creates or raises it
   (those two rules have no isGuest()), so a leaked link cannot fill the month's count and stop every student's song downloads. 1dt fails any other rule that names isGuest(), and any use outside an allow rule. */
const GUEST_CFG_BODY = "return get(/databases/$(database)/documents/config/guest).data;";
const GUEST_LINK_BODY = "return exists(/databases/$(database)/documents/config/guest) && guestCfg().get('on', false) == true && (guestCfg().get('until', null) == null || request.time < guestCfg().get('until', null));";
const GUEST_BODY = "return request.auth != null && request.auth.token.firebase.sign_in_provider == 'anonymous' && guestLinkOpen() && exists(/databases/$(database)/documents/guestPasses/$(request.auth.uid)) && get(/databases/$(database)/documents/guestPasses/$(request.auth.uid)).data.get('code', '') == guestCfg().get('code', 'none');";
const GUEST_GATED = {
  '/config/class read': 'isSchool() || isGuest()',
  '/songFiles/{fileId} read': 'isSchool() || isSongUploader() || isGuest()',
  '/songFiles/{fileId}/pieces/{pieceId} read': 'isSchool() || isSongUploader() || isGuest()',
  '/builtSongs/{songId} get': 'isSchool() || isGuest()',
  '/builtSongsMeta/list read': 'isSchool() || isGuest()',
  '/sheetEdits/{sheetId} get': 'isSchool() || isGuest()',
  '/songFilesUsage/{month} read': 'isSchool() || (isGuest() && songFilesThisMonth(month))',
};
/* The allow rules a school account passes, as "path ops" (the path under /databases/{database}/documents). 28 rules
   (29 until 2026-11-17, when the rankBoard block, read and create/update, was removed). */
const SCHOOL_GATED = [
  '/progress/{userId} read,write',
  '/config/class read',
  '/liveQuiz/current read',
  '/liveQuiz/current/answers/{userId} get',
  '/liveQuiz/current/answers/{userId} create,update',
  '/issueReports/{reportId} create',
  '/micTakes/{takeId} create,update',
  '/micTakes/{takeId}/chunks/{chunkId} create,update',
  '/micTakesMeta/count read',
  '/micTakesMeta/count create',
  '/micTakesMeta/count update',
  '/minutes/{userId}/{document=**} read',
  '/minutes/{userId}/days/{day} create,update',
  '/minutes/{userId}/weeks/{week} create,update',
  '/minutes/{userId}/meta/board create',
  '/weekBoard/{tag} read',
  '/weekBoard/{tag} create,update',
  '/siteErrors/{errorId} create',
  '/songRequests/{requestId} create',
  '/songRequests/{requestId} read',
  '/songFiles/{fileId} read',
  '/songFiles/{fileId}/pieces/{pieceId} read',
  '/songFilesUsage/{month} read',
  '/songFilesUsage/{month} create',
  '/songFilesUsage/{month} update',
  '/builtSongs/{songId} get',
  '/builtSongsMeta/list read',
  '/sheetEdits/{sheetId} get',
];
/* Allow rules an account passes WITHOUT isSchool(), on purpose: the reason, and the whole condition (compared with the
   whitespace outside strings taken out, so any other condition under the same key fails). */
const SCHOOL_GATE_EXCEPTIONS = {
  '/accessRequests/{userId} get': { why: 'an account that is not let in reads its own request (the access screen)',
    cond: 'isSignedIn() && request.auth.uid == userId' },
  '/accessRequests/{userId} create': { why: 'an account that is not let in asks to join (the access screen)',
    cond: ['isSignedIn()', '&& request.auth.uid == userId',
      "&& request.resource.data.keys().hasOnly(['name', 'email', 'at', 'status'])",
      "&& request.resource.data.keys().hasAll(['name', 'email', 'at', 'status'])",
      '&& request.resource.data.name is string', '&& request.resource.data.name.size() <= 200',
      "&& request.resource.data.name == request.auth.token.get('name', '')",
      '&& request.resource.data.email is string', '&& request.resource.data.email.size() > 0',
      '&& request.resource.data.email.size() <= 320',
      "&& request.resource.data.email == request.auth.token.get('email', '')",
      "&& request.auth.token.get('email_verified', false) == true",
      '&& request.resource.data.at == request.time', "&& request.resource.data.status == 'asked'"].join(' ') },
};
/* The guest's own pass (2026-12-12): created, updated and got by the visitor's anonymous account for its own uid, with no
   isSchool() in front on purpose (a guest is not a school account). WHOLE conditions pinned. The teacher-only rules of
   guestPasses and config/guest need no entry (1dt accepts isTeacher()). */
SCHOOL_GATE_EXCEPTIONS['/guestPasses/{userId} get'] = { why: 'a guest reads its own pass (anonymous sign-in, its own uid)',
  cond: "request.auth != null && request.auth.uid == userId && request.auth.token.firebase.sign_in_provider == 'anonymous'" };
SCHOOL_GATE_EXCEPTIONS['/guestPasses/{userId} create,update'] = { why: 'a visitor writes its own pass while the link is open, with the current code, in exactly two keys',
  cond: ['request.auth != null', '&& request.auth.uid == userId', "&& request.auth.token.firebase.sign_in_provider == 'anonymous'",
    "&& request.resource.data.keys().hasOnly(['code', 'at'])", "&& request.resource.data.keys().hasAll(['code', 'at'])",
    '&& request.resource.data.code is string', "&& request.resource.data.code.matches('^[0-9a-f]{32}$')",
    '&& request.resource.data.at == request.time', '&& guestLinkOpen()',
    "&& request.resource.data.code == guestCfg().get('code', 'none')"].join(' ') };
/* Names a rules file must never define as a function: the language's own functions and globals. */
const RULES_BUILTIN_NAMES = ['exists', 'existsAfter', 'get', 'getAfter', 'debug', 'string', 'int', 'float', 'bool', 'path', 'math', 'timestamp', 'duration', 'latlng', 'hashing', 'request', 'resource', 'database', 'map', 'list', 'set', 'bytes', 'true', 'false', 'null'];
/* 1dt, the guard that cannot be talked around: the bytes of firestore.rules against RULES_FILE_SHA256. No git, no
   normalising: works in a shallow clone and on a dirty tree, and a CRLF checkout fails with a line that says so. */
function checkRulesFingerprint(fail) {
  let buf; try { buf = readFileSync(join(ROOT, 'firestore.rules')); } catch { fail('firestore.rules is missing: the database rules are gone from the repo. Restore it (git checkout -- firestore.rules)'); return; }
  const got = createHash('sha256').update(buf).digest('hex');
  if (got === RULES_FILE_SHA256) return;
  const crlf = buf.includes('\r\n') && createHash('sha256').update(buf.toString('latin1').replace(/\r\n/g, '\n'), 'latin1').digest('hex') === RULES_FILE_SHA256;
  if (crlf) { fail(`firestore.rules has Windows line endings (CRLF) in this checkout: its bytes differ from the pinned ones, although the text is the same. Check it out with LF endings (git config core.autocrlf false, then git checkout -- firestore.rules); do NOT re-pin`); return; }
  fail(`firestore.rules changed (sha256 now ${got.slice(0, 12)}…, pinned ${RULES_FILE_SHA256.slice(0, 12)}…). A rules change is Always Reviewed (site-reviewer-deep), runs the emulator rules tools, and needs Jonathan to paste the new text in the Firebase console. When that is the plan, set RULES_FILE_SHA256 in tools/checks/privacy.mjs to ${got} in the same commit`);
}
function checkRulesSchoolGate() {
  head('1dt. School accounts: firestore.rules gates every class-wide read and student write with isSchool(); isSchool() and the gated rules are pinned; no paste-2 file');
  let bad = 0;
  const fail = m => { err('1dt: ' + m); TALLY.problems++; bad++; };
  const OLD_NAME = 'firestore.rules.' + 'paste' + '2';
  if (existsSync(join(ROOT, OLD_NAME))) fail(`${OLD_NAME} exists again: paste 2 moved into firestore.rules on 2026-11-14 and the second file was deleted. A rules change now goes into firestore.rules only (and Jonathan pastes it)`);
  /* No tracked file names a paste-2 file (a tool, the workflow or a doc still pointing at it would test or describe a file that is gone). */
  {
    const ls = spawnSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' });
    if (ls.status !== 0 || !ls.stdout) warn('1dt: git ls-files did not run: the scan for a file that names the old paste-2 file was skipped');
    else {
      const needle = new RegExp('\\.paste' + '2\\b');
      const hits = [];
      for (const f of ls.stdout.split('\0').filter(Boolean)) {
        if (/\.(mp3|wav|ogg|m4a|png|jpe?g|gif|webp|ico|pdf|woff2?|ttf|zip)$/i.test(f)) continue;
        let t; try { t = readFileSync(join(ROOT, f), 'utf8'); } catch { continue; }
        if (needle.test(t)) hits.push(f);
      }
      if (hits.length) fail(`${hits.length} tracked file(s) still name the paste-2 file (${hits.join(', ')}): it is gone since 2026-11-14; say firestore.rules`);
    }
  }
  checkRulesFingerprint(fail);
  let rules; try { rules = readFileSync(join(ROOT, 'firestore.rules'), 'utf8').replace(/\r\n/g, '\n'); } catch { fail('firestore.rules cannot be read'); return; }
  /* One quote-aware pass: comments out (a "//" or "/*" inside a string is text, not a comment), giving two texts of the
     SAME length: `kept` with the strings as written (for the pinned function bodies) and `blank` with every character
     inside a string turned into "x" (for everything else: a ";", "?", "{" or "//" in a string can no longer mislead). */
  let kept = '', blank = '';
  for (let i = 0, q = null; i < rules.length; i++) {
    const c = rules[i], d = rules[i + 1];
    if (q) {
      if (c === '\\' && i + 1 < rules.length) { kept += c + d; blank += 'xx'; i++; continue; }
      if (c === q) { q = null; kept += c; blank += c; continue; }
      kept += c; blank += c === '\n' ? '\n' : 'x'; continue;
    }
    if (c === "'" || c === '"') { q = c; kept += c; blank += c; continue; }
    if (c === '/' && d === '*') { const e = rules.indexOf('*/', i + 2); const n = (e < 0 ? rules.length : e + 2) - i; kept += ' '.repeat(n); blank += ' '.repeat(n); i += n - 1; continue; }
    if (c === '/' && d === '/') { const e = rules.indexOf('\n', i); const n = (e < 0 ? rules.length : e) - i; kept += ' '.repeat(n); blank += ' '.repeat(n); i += n - 1; continue; }
    kept += c; blank += c;
  }
  /* Review R3-2 / R3-3: the compiler reads an apostrophe or "&" inside a path, and a "." that ends a path before a
     statement, as part of the path; 1dt would read them as a string or an "&&". Fail closed on those. */
  { const p = /\/(?:[\w.\-]|\$\([^()]*\))*(?:['"&]|\.\s+(?:allow|match|function)\b)/.exec(blank); if (p) fail(`1dt cannot read a path in firestore.rules: "${p[0].replace(/\s+/g, ' ').slice(0, 80)}" (a quote or "&" inside a path, or a path that ends with "." before a statement: the rules compiler reads those as part of the path; fail closed. Put spaces around "&&" after a path)`); }
  const closeOf = (t, open) => { let d = 0, k = open; for (; k < t.length; k++) { if (t[k] === '{') d++; else if (t[k] === '}' && !--d) break; } return k; };
  /* Whitespace outside string literals taken out (a quote-aware pass), for comparing code that may be re-wrapped. */
  const squeeze = t => { let o = ''; for (let i = 0, q = null; i < t.length; i++) { const c = t[i]; if (q) { o += c; if (c === '\\') { o += t[++i] || ''; continue; } if (c === q) q = null; continue; } if (c === "'" || c === '"') { q = c; o += c; continue; } if (!/\s/.test(c)) o += c; } return o; };
  /* A keyword (outside comments and strings, so in `blank`) that is not a field name such as data.allow or data.\n allow. */
  const kw = w => new RegExp('(?<![A-Za-z_$][\\w$]*)(?<![A-Za-z_$)\\]][\\w$]*\\s*\\.\\s*)' + w + '\\b', 'g');   // review R3-1: skipped only inside an identifier, or as a member name after identifier. / ). / ].
  /* Every function definition, anywhere in the file. */
  const fnDefs = [...blank.matchAll(/\bfunction\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)\s*\{/g)].map(m => { const open = m.index + m[0].length - 1; return { name: m[1], body: kept.slice(open + 1, closeOf(blank, open)) }; });
  const fnKeywords = (blank.match(kw('function')) || []).length;
  if (fnDefs.length !== fnKeywords) fail(`1dt read ${fnDefs.length} function definitions but the file has ${fnKeywords} "function" keywords: a definition 1dt cannot read (fail closed: write it as function name(args) { … }) (a collection, wildcard or variable named exactly match, allow or function counts as the keyword too: rename it)`);
  const seen = {};
  for (const d of fnDefs) seen[d.name] = (seen[d.name] || 0) + 1;
  const twice = Object.keys(seen).filter(n => seen[n] > 1), builtin = Object.keys(seen).filter(n => RULES_BUILTIN_NAMES.includes(n));
  if (twice.length) fail(`firestore.rules defines ${twice.map(n => `${n}() ${seen[n]} times`).join(', ')}: every function exactly once (a second definition, at the top or inside a block, changes what the name means there)`);
  if (builtin.length) fail(`firestore.rules defines a function named like a built-in of the rules language (${builtin.join(', ')}): that replaces the built-in (a file that redefines exists() or get() makes isSchool() true for everyone). Pick another name`);
  for (const [name, want, what] of [
    ['isSchool', SCHOOL_GATE_BODY, 'SCHOOL_GATE_BODY: a verified email, lower case, the anchored @seq.org pattern, not an anonymous sign-in, OR an allow-list entry that is exactly true behind exists()'],
    ['isTeacher', TEACHER_GATE_BODY, 'TEACHER_GATE_BODY: signed in, the teacher\'s exact address, email_verified exactly true, not an anonymous sign-in'],
    ['isSignedIn', SIGNED_IN_BODY, 'SIGNED_IN_BODY: signed in, nothing more (the accessRequests door)'],
    ['pmOwner', 'return isSchool() && request.auth.uid == userId;', 'isSchool() plus the owner'],
    ['isSongUploader', SONG_UPLOADER_BODY, 'SONG_UPLOADER_BODY: signed in, the pinned uid, sign-in method exactly anonymous'],
    ['guestCfg', GUEST_CFG_BODY, 'GUEST_CFG_BODY: the config/guest document'],
    ['guestLinkOpen', GUEST_LINK_BODY, 'GUEST_LINK_BODY: config/guest exists, on exactly true, until empty or still ahead'],
    ['isGuest', GUEST_BODY, 'GUEST_BODY: an anonymous sign-in, the link open, a pass that exists and holds config/guest\'s code'],
  ]) {
    const all = fnDefs.filter(d => d.name === name);
    if (all.length !== 1) { if (!twice.includes(name)) fail(`firestore.rules defines ${name}() ${all.length} times: exactly once`); continue; }
    if (squeeze(all[0].body) !== squeeze(want)) fail(`the body of ${name}() is not the pinned one (${what}; whitespace outside strings does not count). Found: ${all[0].body.replace(/\s+/g, ' ').trim().slice(0, 220)}`);
  }
  if (bad) return;
  const uses = (blank.match(/\bisSchool\s*\(\s*\)/g) || []).length - 1;
  if (uses !== SCHOOL_GATE_USES) fail(`firestore.rules uses isSchool() ${uses} times; pinned at ${SCHOOL_GATE_USES} (6 class-wide reads + 11 student writes + the song request's create and own read + the song files' 3 reads and the counter's create and raise + a built song's get and the built-songs list's read). A new student rule needs the gate too: add it, then re-pin SCHOOL_GATE_USES and SCHOOL_GATED on purpose`);
  /* Every match block, with its own text (nested match blocks taken out) twice, aligned: from `blank` (to parse) and
     from `kept` (the same characters with the strings as written), and the wildcards of its whole path. */
  const blocks = [];
  const walk = (lo, hi, prefix) => {
    const re = /match\s+(\/[^\s{]*(?:\{[^}]*\}[^\s{]*)*)\s*\{/g, ranges = []; let m, last = lo;
    re.lastIndex = lo;
    while ((m = re.exec(blank)) && m.index < hi) { const open = m.index + m[0].length - 1, close = closeOf(blank, open); ranges.push([last, m.index]); last = close + 1; walk(open + 1, close, prefix + m[1]); re.lastIndex = close + 1; }
    ranges.push([last, hi]);
    blocks.push({ path: prefix.replace(/^\/databases\/\{database\}\/documents/, ''), own: ranges.map(([x, y]) => blank.slice(x, y)).join(''), ownKept: ranges.map(([x, y]) => kept.slice(x, y)).join(''), vars: [...prefix.matchAll(/\{([A-Za-z_$][\w$]*)\}/g)].map(v => v[1]) });
  };
  walk(0, blank.length, '');
  const matchKeywords = (blank.match(kw('match')) || []).length;
  if (blocks.length - 1 !== matchKeywords) fail(`1dt read ${blocks.length - 1} match blocks but the file has ${matchKeywords} "match" keywords: a block 1dt cannot read (fail closed) (a collection, wildcard or variable named exactly match, allow or function counts as the keyword too: rename it)`);
  const splitTop = (e, op) => { const out = []; let d = 0, s = 0; for (let i = 0; i < e.length; i++) { const c = e[i]; if ('([{'.includes(c)) d++; else if (')]}'.includes(c)) d--; else if (!d && e.startsWith(op, i)) { out.push(e.slice(s, i)); s = i + op.length; i += op.length - 1; } } out.push(e.slice(s)); return out.map(x => x.trim()); };
  const wrapped = e => { if (e[0] !== '(') return false; let d = 0; for (let i = 0; i < e.length; i++) { if (e[i] === '(') d++; else if (e[i] === ')' && !--d) return i === e.length - 1; } return false; };
  /* The gate a condition (no "?" in it: checked before) puts in front of every account: 'school', 'teacher', 'signed',
     'false', several joined by '|' (one per "||" alternative), or null (some alternative has no gate). `vars` are the
     wildcards of the rule's own path: pmOwner(<one of them>) is the school gate plus the owner. */
  const gateOf = (e, vars) => {
    e = e.trim();
    while (wrapped(e)) e = e.slice(1, -1).trim();
    const alts = splitTop(e, '||');
    if (alts.length > 1) { const ks = alts.map(x => gateOf(x, vars)); return ks.includes(null) ? null : [...new Set(ks.flatMap(k => k.split('|')))].sort().join('|'); }
    const parts = splitTop(e, '&&').map(p => { while (wrapped(p)) p = p.slice(1, -1).trim(); return p.replace(/\s+/g, '').replace(/==true$/, ''); });
    const tokens = [['school', 'isSchool()'], ...vars.map(v => ['school', `pmOwner(${v})`]), ['teacher', 'isTeacher()'], ['false', 'false'], ['signed', 'isSignedIn()'], ['uploader', 'isSongUploader()'], ['guest', 'isGuest()']];
    for (const [k, tok] of tokens) if (parts.includes(tok)) return k;
    /* A part that is itself an "a || b" in brackets, e.g. (isTeacher() || isSongUploader()) && <shape>: its own gate,
       when every alternative in it has one (song uploader, 2026-12-10). */
    for (const p of splitTop(e, '&&')) { let q = p.trim(); while (wrapped(q)) q = q.slice(1, -1).trim(); if (splitTop(q, '||').length > 1) { const k = gateOf(q, vars); if (k) return k; } }
    return null;
  };
  const gated = [], open = [], unread = [], keys = [], uploaderAt = [], guestAt = [], guestConds = {};
  let allows = 0;
  for (const b of blocks) for (const m of b.own.matchAll(/(?<=(?:^|[;{}])\s*)allow\b/g)) {   // a statement (after ; { } or the start), not a field named allow
    allows++;
    const rest = b.own.slice(m.index), head = /^allow\s+([a-z]+(?:\s*,\s*[a-z]+)*)\s*(;|:\s*if\b)/.exec(rest);
    if (!head) { unread.push(`${b.path}: ${rest.slice(0, 60).replace(/\s+/g, ' ')}`); continue; }
    const key = `${b.path} ${head[1].replace(/\s+/g, '')}`;
    keys.push(key);
    if (head[2] === ';') { open.push(`${key}: no condition (always allowed)`); continue; }
    const end = rest.indexOf(';', head[0].length), stop = end < 0 ? rest.length : end;
    const cond = rest.slice(head[0].length, stop).replace(/\s+/g, ' ').trim(), condKept = b.ownKept.slice(m.index + head[0].length, m.index + stop).replace(/\s+/g, ' ').trim();
    if (end < 0 || /[?]/.test(cond)) { unread.push(`${key}: if ${cond.slice(0, 90)}`); continue; }
    if (kw('(?:allow|match|function)').test(cond)) { unread.push(`${key}: if ${cond.slice(0, 120)} (a missing ";" before the next statement?)`); continue; }
    const ex = SCHOOL_GATE_EXCEPTIONS[key];
    if (ex && (typeof ex !== 'object' || typeof ex.cond !== 'string' || typeof ex.why !== 'string')) { fail(`SCHOOL_GATE_EXCEPTIONS["${key}"] needs { why: '…', cond: '…' } (cond = the rule's whole condition as written, a string)`); continue; }
    if (ex) { if (squeeze(condKept) !== squeeze(ex.cond)) open.push(`${key}: if ${condKept} (a stated exception, but not its pinned condition; if the change is meant, copy this whole condition into its cond)`); continue; }
    const g = gateOf(cond, b.vars);
    if (g && g.split('|').includes('school')) gated.push(key);
    if (/\bisSongUploader\s*\(/.test(cond)) uploaderAt.push(key);
    if (/\bisGuest\s*\(/.test(cond)) { guestAt.push(key); guestConds[key] = condKept; }
    /* The uploader passes the teacher's own shape, never a branch of its own (round 4, R4-1: a rule rewritten as
       "teacher && shape || isSongUploader() && <weaker shape>" passed 1dt): a read is exactly "isSchool() ||
       isSongUploader()"; a write is "(isTeacher() || isSongUploader()) && <shape>" with no top-level "||". */
    if (UPLOADER_GATED.includes(key)) {
      const sq = squeeze(cond), one = (sq.match(/isSongUploader\(/g) || []).length === 1;
      const good = / read$/.test(key) ? sq === 'isSchool()||isSongUploader()' + (GUEST_GATED[key] ? '||isGuest()' : '')
        : one && splitTop(cond, '||').length === 1 && sq.startsWith('(isTeacher()||isSongUploader())&&');
      if (!good) fail(`${key}: the song uploader must pass exactly the teacher's shape: "(isTeacher() || isSongUploader()) && <shape>" with no top-level "||" (a read: exactly "isSchool() || isSongUploader()"). Found: if ${condKept.slice(0, 200)}`);
    }
    if (!g || g.split('|').includes('signed')) open.push(`${key}: if ${condKept}`);
  }
  const allowKeywords = (blank.match(kw('allow')) || []).length;
  if (allows !== allowKeywords) fail(`1dt read ${allows} allow statements but the file has ${allowKeywords} "allow" keywords: a statement is not terminated (a missing ";" makes the next allow part of the previous condition, and the rules compiler accepts it) (a collection, wildcard or variable named exactly match, allow or function counts as the keyword too: rename it)`);
  if (unread.length) fail(`1dt cannot read ${unread.length} allow rule(s): ${unread.join(' · ')}. It reads only "allow <ops>;" and "allow <ops>: if <condition>;" with no "?" (ternary) outside strings and no allow / match / function inside the condition: write the condition as gate && …, or pin this shape by hand in 1dt (it fails closed on purpose)`);
  for (const k of Object.keys(SCHOOL_GATE_EXCEPTIONS)) if (!keys.includes(k)) fail(`SCHOOL_GATE_EXCEPTIONS lists "${k}", which firestore.rules no longer has: take it off the list`);
  if (open.length) fail(`${open.length} allow rule(s) let an account through with no isSchool(), isTeacher() or pmOwner() in front: ${open.join(' · ')}. Every class-wide read and student write needs isSchool() (1dt does not look inside other helper functions); a rule that must be open goes in SCHOOL_GATE_EXCEPTIONS with its reason and its exact condition`);
  { const w = [...UPLOADER_GATED].sort(), h = [...uploaderAt].sort();
    const gone = w.filter(k => !h.includes(k)), more = h.filter(k => !w.includes(k));
    if (gone.length || more.length) fail(`the allow rules that name isSongUploader() differ from UPLOADER_GATED (the song uploader may pass the four song-file rules only): ${more.length ? 'new: ' + more.join(', ') : ''}${gone.length && more.length ? '; ' : ''}${gone.length ? 'gone: ' + gone.join(', ') : ''}`); }
  { const named = (blank.match(/\bisSongUploader\s*\(/g) || []).length - 1;
    if (named !== UPLOADER_GATED.length) fail(`firestore.rules names isSongUploader() ${named} times outside its definition; pinned at ${UPLOADER_GATED.length} (one per UPLOADER_GATED rule). A use inside another function or a second use in a rule widens the uploader: take it out`); }
  { const w = Object.keys(GUEST_GATED).sort(), h = [...guestAt].sort();
    const gone = w.filter(k => !h.includes(k)), more = h.filter(k => !w.includes(k));
    if (gone.length || more.length) fail(`the allow rules that name isGuest() differ from GUEST_GATED (a guest may pass the seven look-only reads only): ${more.length ? 'new: ' + more.join(', ') : ''}${gone.length && more.length ? '; ' : ''}${gone.length ? 'gone: ' + gone.join(', ') : ''}`);
    for (const k of w) if (guestConds[k] !== undefined && squeeze(guestConds[k]) !== squeeze(GUEST_GATED[k])) fail(`${k}: the guest's rule is not its pinned condition "${GUEST_GATED[k]}" (if the change is meant, copy the whole condition into GUEST_GATED). Found: if ${guestConds[k].slice(0, 220)}`);
    const named = (blank.match(/\bisGuest\s*\(/g) || []).length - 1;
    if (named !== Object.keys(GUEST_GATED).length) fail(`firestore.rules names isGuest() ${named} times outside its definition; pinned at ${Object.keys(GUEST_GATED).length} (one per GUEST_GATED rule). A use inside another function or a second use in a rule widens the guest: take it out`);
    const linkNamed = (blank.match(/\bguestLinkOpen\s*\(/g) || []).length - 1;
    if (linkNamed !== 2) fail(`firestore.rules names guestLinkOpen() ${linkNamed} times outside its definition; pinned at 2 (isGuest() and the pass's create/update)`); }
  const want = [...SCHOOL_GATED].sort(), have = [...gated].sort();
  const lost = want.filter(k => !have.includes(k)), extra = have.filter(k => !want.includes(k));
  if (lost.length || extra.length) fail(`the allow rules a school account passes differ from SCHOOL_GATED: ${lost.length ? 'no longer gated by isSchool() (or gone): ' + lost.join(', ') : ''}${lost.length && extra.length ? '; ' : ''}${extra.length ? 'new: ' + extra.join(', ') : ''}. If this is on purpose, re-pin SCHOOL_GATED (and SCHOOL_GATE_USES) and tell Jonathan to paste the rules`);
  if (!bad) ok(`firestore.rules: ${fnDefs.length} functions, each defined once, none named like a built-in; isSchool(), isTeacher(), isSignedIn(), pmOwner() and isSongUploader() and the guest link's three functions have the pinned bodies; isSchool() used ${uses} times (pinned); all ${allows} allow statements, ${blocks.length - 1} match blocks and ${fnDefs.length} functions read (as many as the keywords in the text, comments and strings taken out); ${gated.length} school-gated, exactly the pinned list; the other ${allows - gated.length} are teacher-only (${UPLOADER_GATED.length - 2} of them also the song uploader, in the teacher's shape) except the ${Object.keys(SCHOOL_GATE_EXCEPTIONS).length} stated exceptions (accessRequests, guestPasses) with their pinned conditions; ${guestAt.length} rules name isGuest(), exactly GUEST_GATED with their pinned conditions; no paste-2 file and no tracked file names one`);
}

/* ════════════════════════════════════════════════════════════════════
   1ee. ONE STUDENT: START OVER · DELETE (2026-11-14, teacher-remove.js).
   THE GUARD IS THE DATABASE RULES, not this check: firestore.rules lets the
   teacher read and DELETE a progress doc and never create or update one (the
   emulator tools, rules-core-test above all, hold that on every push). Two
   review rounds showed a text check cannot tell every console write from an
   innocent .set(), so this one is narrow and exact:
     - in teacher-remove.js, teacherRemoveDeleteProgress(uid) is the pinned
       delete of ONE doc built from its one uid, defined once;
     - it is called from exactly one place, the confirmed Delete dialog's
       last step (`await teacherRemoveDeleteProgress(uid);`), and nowhere else
       in the console script;
     - tools/remove-one-sim.mjs runs teacher-remove.js against a stub
       Firestore and must pass all REMOVE_ONE_SIM_PIN cases (its delete case
       proves the one progress write is that delete, the last write);
     - a WARNING (never a failure) for any line of a teacher-*.js part, other
       than that function, that names the progress collection next to a
       write call: read it, it may be innocent.
   ════════════════════════════════════════════════════════════════════ */
const REMOVE_ONE_SIM_PIN = 85;
const CONSOLE_PROGRESS_DELETE = "\nfunction teacherRemoveDeleteProgress(uid){\n  return db.collection('progress').doc(uid).delete();\n}\n";
function checkRemoveOne() {
  head('1ee. One student: the one console delete of a progress doc (teacher-remove.js) is pinned and called once; the remove-one sim runs; the rules are the guard');
  let bad = 0;
  const fail = m => { err('1ee: ' + m); TALLY.problems++; bad++; };
  let rm = '', all = '';
  try { rm = stripJsComments(readFileSync(join(ROOT, 'teacher-remove.js'), 'utf8')).replace(/\r\n/g, '\n'); all = stripJsComments(siteSource('teacher.js', ROOT)).replace(/\r\n/g, '\n'); }
  catch { fail('teacher-remove.js or the console script could not be read'); return; }
  const defs = rm.split(CONSOLE_PROGRESS_DELETE).length - 1;
  const anyDefs = (all.match(/function\s+teacherRemoveDeleteProgress\s*\(/g) || []).length;
  if (defs !== 1 || anyDefs !== 1) fail(`teacherRemoveDeleteProgress must be defined once, in teacher-remove.js, exactly as "${CONSOLE_PROGRESS_DELETE.trim().replace(/\n\s*/g, ' ')}" (the delete of ONE doc from its one uid) — found ${defs} pinned and ${anyDefs} definition(s) in the console script`);
  const calls = (all.split(CONSOLE_PROGRESS_DELETE).join('\n').match(/\bteacherRemoveDeleteProgress\b/g) || []).length;
  const theCall = (rm.match(/\n\s*await teacherRemoveDeleteProgress\(uid\);\n/g) || []).length;
  if (calls !== 1 || theCall !== 1) fail(`teacherRemoveDeleteProgress must be called from exactly one place, the Delete dialog's last step ("await teacherRemoveDeleteProgress(uid);" in teacher-remove.js) — found ${calls} use(s) in the console script`);
  /* The warning: a teacher-*.js line naming the progress collection next to a write (the pinned function taken out). */
  const warnLines = [];
  for (const part of siteParts('teacher.js', ROOT)) {
    let t; try { t = stripJsComments(readFileSync(join(ROOT, part), 'utf8')).split(CONSOLE_PROGRESS_DELETE).join('\n'); } catch { continue; }
    t.split('\n').forEach((l, i) => { if (/(?:collection\s*\(\s*['"`]progress['"`]|doc\s*\(\s*['"`]\/?progress\/)/.test(l) && /\.\s*(?:set|update|delete|add)\s*\(|\bbatch\s*\(|runTransaction\s*\(/.test(l)) warnLines.push(`${part}:${i + 1} "${l.trim().slice(0, 90)}"`); });
  }
  if (warnLines.length) warn(`1ee: ${warnLines.length} console line(s) name the progress collection next to a write — read each; the rules refuse a teacher create or update, but they allow a delete: ${warnLines.slice(0, 4).join(' · ')}`);
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'remove-one-sim.mjs'), '--root', ROOT], { encoding: 'utf8', timeout: 120000 });
  const m = /remove-one-sim: (\d+) passed, (\d+) failed/.exec(r.stdout || '');
  if (r.status !== 0 || !m) {
    fail('tools/remove-one-sim.mjs failed (exit ' + r.status + ')' + (r.error ? ': ' + r.error.message : ''));
    for (const l of ((r.stdout || '') + (r.stderr || '')).trim().split('\n').filter(l => /✗|Error|not found/.test(l)).slice(0, 6)) console.log(`${C.dim}      ${l}${C.reset}`);
  } else if (+m[1] !== REMOVE_ONE_SIM_PIN || +m[2] !== 0) fail(`remove-one-sim ran ${m[1]} cases (${m[2]} failed); pinned at ${REMOVE_ONE_SIM_PIN} — re-pin only for a case added or removed on purpose (never lower it to hide one)`);
  if (!bad) ok(`teacherRemoveDeleteProgress: pinned, defined once, called once (the Delete dialog); ${warnLines.length} warning line(s); remove-one-sim ${m ? m[1] : '?'} of ${REMOVE_ONE_SIM_PIN} cases. The rules are the guard (teacher: read and delete, never create or update)`);
}

function checkSiteErrors() {
  head('1de. Error log: the logger and the view are run; fields, caps and the rules block are pinned');
  let bad = 0;
  const fail = m => { err('1de: ' + m); TALLY.problems++; bad++; };
  const strip = t => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const read = f => { try { return readFileSync(join(ROOT, f), 'utf8'); } catch { return ''; } };
  const sameSet = (a, b) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

  // 1. run the sim
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'site-errors-sim.mjs')], { encoding: 'utf8', timeout: 120000 });
  const m = /(\d+) passed, (\d+) failed/.exec(r.stdout || '');
  if (r.status !== 0 || !m) {
    fail('tools/site-errors-sim.mjs failed (exit ' + r.status + ')' + (r.error ? ': ' + r.error.message : ''));
    for (const l of ((r.stdout || '') + (r.stderr || '')).trim().split('\n').filter(l => /✗|cannot|could not|Error/.test(l)).slice(0, 6)) console.log(`${C.dim}      ${l}${C.reset}`);
  } else if (+m[1] !== SITE_ERRORS_SIM_PIN || +m[2] !== 0) fail(`site-errors-sim ran ${m[1]} cases (${m[2]} failed); pinned at ${SITE_ERRORS_SIM_PIN} — if you changed the simulation on purpose, re-pin SITE_ERRORS_SIM_PIN (never lower it to hide a deleted case)`);

  // 2. the pieces
  const boot = read('app/boot.js'), rules = strip(read('firestore.rules')), view = strip(read('teacher-errors.js'));
  const L0 = boot.indexOf('/* ── Error log (2026-11-13)'), L1 = boot.indexOf('/* ── Global safety net ──');
  const logger = L0 >= 0 && L1 > L0 ? strip(boot.slice(L0, L1)) : '';
  if (!logger) { fail('the error log block is not in app/boot.js (its "Error log (2026-11-13)" / "Global safety net" markers moved?)'); return; }
  const ri = rules.indexOf('match /siteErrors/{errorId} {');
  let block = '';
  if (ri >= 0) { let d = 0; for (let k = rules.indexOf('{', ri + 20); k < rules.length; k++) { if (rules[k] === '{') d++; else if (rules[k] === '}') { d--; if (!d) { block = rules.slice(ri, k + 1); break; } } } }
  if (!block) { fail('no match /siteErrors/{errorId} block in firestore.rules'); return; }

  // 3. the ten fields, everywhere
  const list = re => { const x = re.exec(block); return x ? x[1].split(',').map(t => t.trim().replace(/^'|'$/g, '')) : null; };
  const only = list(/keys\(\)\.hasOnly\(\[([^\]]*)\]\)/), all = list(/keys\(\)\.hasAll\(\[([^\]]*)\]\)/);
  const fieldsLit = (/const FIELDS = \[([^\]]*)\]/.exec(logger) || [, ''])[1].split(',').map(t => t.trim().replace(/^'|'$/g, '')).filter(Boolean);
  const docLit = (/const doc = \{([\s\S]*?)\n\s*\};/.exec(logger) || [, ''])[1];
  const docKeys = [...docLit.matchAll(/(?:^|[,{]\s*|\n\s*)([a-z]+)\s*(?=:|,\s*$|,\s*\n)/gm)].map(x => x[1]);
  const viewFn = (/function teacherErrorGroups\([\s\S]*?\n\}/.exec(view) || [''])[0];
  const viewKeys = [...new Set([...viewFn.matchAll(/\bd\.([a-z]+)\b/g)].map(x => x[1]))];
  if (!only || only.length !== 10) fail(`the rules' hasOnly lists ${only ? only.length : 'no'} fields; the error log has 10`);
  else {
    for (const [name, got] of [["the rules' hasAll", all || []], ['FIELDS in app/boot.js', fieldsLit], ['the doc app/boot.js builds', docKeys], ['the fields teacherErrorGroups() reads', viewKeys]])
      if (!sameSet(got, only)) fail(`${name} (${got.join(', ')}) is not the rules' ten fields (${only.join(', ')})`);
  }

  // 4. the caps, the int maximum, the lists, the day pattern
  const capLit = /const CAP = \{([^}]*)\}/.exec(logger);
  const caps = capLit ? Object.fromEntries([...capLit[1].matchAll(/(\w+):\s*(\d+)/g)].map(x => [x[1], +x[2]])) : {};
  const rcaps = Object.fromEntries([...block.matchAll(/data\.(\w+)\.size\(\) <= (\d+)/g)].map(x => [x[1], +x[2]]));
  if (Object.keys(rcaps).length !== 5 || JSON.stringify(Object.entries(caps).sort()) !== JSON.stringify(Object.entries(rcaps).sort())) fail(`the logger's caps ${JSON.stringify(caps)} are not the rules' ${JSON.stringify(rcaps)} (a doc over a rules cap is dropped by fits(), or refused)`);
  const intMax = +((/INT_MAX = (\d+)/.exec(logger) || [])[1]);
  for (const f of ['line', 'col']) { const x = new RegExp(`data\\.${f} <= (\\d+)`).exec(block); if (!x || +x[1] !== intMax) fail(`the rules' ${f} maximum (${x ? x[1] : 'none'}) is not the logger's INT_MAX (${intMax})`); }
  for (const f of ['kind', 'lang']) {
    const rl = list(new RegExp(`data\\.${f} in \\[([^\\]]*)\\]`)) || [];
    const cl = [...logger.matchAll(new RegExp(`d\\.${f} !== '(\\w+)'`, 'g'))].map(x => x[1]);
    if (!rl.length || !sameSet(rl, cl)) fail(`the rules' ${f} list (${rl.join(', ')}) is not the one fits() accepts (${cl.join(', ')})`);
  }
  const rday = (/data\.day\.matches\('([^']*)'\)/.exec(block) || [])[1], cday = (/!\/(\^\[0-9\]\{4\}[^/]*)\/\.test\(day\)/.exec(logger) || [])[1];
  if (!rday || rday !== cday) fail(`the rules' day pattern (${rday}) is not dayOk()'s (${cday})`);
  if (!/&& siteErrorDayNear\(request\.resource\.data\.day\)/.test(block) || !/Math\.abs\(t - Date\.UTC\(/.test(logger)) fail('the day window (one day either side of the UTC date) is missing from the rules or from dayOk()');

  // 5. who may do what
  const allows = [...block.matchAll(/allow ([a-z, ]+):\s*if\s+([^\n;]*)/g)].map(x => [x[1].replace(/\s+/g, ''), x[2].trim()]);
  /* create: the rules' gate (rulesGate: isSchool() since the school-accounts paste 2 moved into firestore.rules, 2026-11-14). */
  const gate = rulesGate(read('firestore.rules'));
  const want = [['create', gate], ['read,delete', 'isTeacher()']];
  if (JSON.stringify(allows) !== JSON.stringify(want)) fail(`the siteErrors block must allow exactly "create: if ${gate} && …" and "read, delete: if isTeacher()" — found ${JSON.stringify(allows)}`);
  // the create's doc id: an SDK auto-id (20 letters and digits), so nobody can pick ids (review R2-6a)
  const create = (/allow create: if ([\s\S]*?);/.exec(block) || [, ''])[1];
  if (!/(?:^|\n)\s*&& errorId\.matches\('\^\[A-Za-z0-9\]\{20\}\$'\)\s*\n/.test(create)) fail("the siteErrors create no longer requires errorId.matches('^[A-Za-z0-9]{20}$') (an SDK auto-id) as one of its && lines");

  // 6. a bystander to the save
  for (const w of ['progress', 'ensureDb', 'flushSave', 'queueSave']) if (new RegExp('\\b' + w + '\\b').test(logger)) fail(`the error log's code names ${w}: it must never touch the progress save or load Firestore itself (it shares the save's write queue)`);

  if (!bad) ok(`site-errors-sim: ${m ? m[1] : '?'} cases pass (pinned ${SITE_ERRORS_SIM_PIN}); 10 fields match in 5 places, ${Object.keys(rcaps).length} caps + line/col + kind/lang + day agree, the block allows only create (signed in, an auto-id) and read/delete (teacher), the logger never names the save`);
}

/* ════════════════════════════════════════════════════════════════════
   1dr. SONG REQUESTS (2026-11-13) — the student's form (app/songrequests.js),
   the console's view (teacher-songrequests.js) and the songRequests block of
   firestore.rules. RUN by tools/song-requests-sim.mjs (Node, under a second:
   the real code in a vm with the real i18n.js and escHtml / escAttr): the link
   parser on a table of 60 pasted links (every YouTube form accepted with the
   right id and the one stored link; javascript:, data:, look-alike hosts such
   as youtube.com.evil.example and notyoutube.com, an @ or backslash trick, a
   port, channels, playlists, wrong-length ids, spaces and newlines inside a
   link, an over-long paste refused); the form's rule (a No needs a reason; two
   Yes drop one; caps without half an emoji); the caps and id shape equal to
   the rules'; every student-written value escaped in the console's blocks and
   the student's own list, no link built from a doc's url or a bad id, no
   inline handler; the grouping; the console's "Copy download commands" (one
   yt-dlp line per waiting video, nothing in them but a valid 11-character id:
   hostile ids and titles never reach the lines; 0 waiting → button off; a
   refused clipboard → a read-only box); and the form walked through srSend in English
   and Spanish (sent, refused as a second request this week, rules not
   published, a wrong device date, a dropped connection, the dev bypass, a
   shared Chromebook). Its count of cases is pinned so deleting one to get
   green fails here. The emulator half is tools/song-requests-rules-test.mjs
   (it needs Java; GitHub runs it after every push, .github/workflows/rules.yml).
   2026-12-13 "On the site": +47 cases (143 → 190): the new state and its song, the student's row and pop-up, the
   console's picker and writes (see the sim's header). Review rounds 1-2: +5 (190 → 195): the aria-modal and typing
   waits, the Spanish key match, focus on Close, stepping aside for a live-game invite.
   ════════════════════════════════════════════════════════════════════ */
const SONG_REQUESTS_SIM_PIN = 195;
function checkSongRequests() {
  head('1dr. Song requests: the link parser, the form, the escaping and the rules caps are run');
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'song-requests-sim.mjs')], { encoding: 'utf8', timeout: 120000 });
  const m = /song-requests-sim: (\d+) cases, (\d+) failed \(links: (\d+) of (\d+) accepted, (\d+) of (\d+) refused\)/.exec(r.stdout || '');
  if (r.status !== 0 || !m) {
    err('1dr: tools/song-requests-sim.mjs failed (exit ' + r.status + ')' + (r.error ? ': ' + r.error.message : '')); TALLY.problems++;
    for (const l of ((r.stdout || '') + (r.stderr || '')).trim().split('\n').filter(l => /✗|could not|would not|Error/.test(l)).slice(0, 8)) console.log(`${C.dim}      ${l}${C.reset}`);
    return;
  }
  if (+m[1] !== SONG_REQUESTS_SIM_PIN || +m[2] !== 0) { err(`1dr: song-requests-sim ran ${m[1]} cases (${m[2]} failed); pinned at ${SONG_REQUESTS_SIM_PIN} — if you changed the simulation on purpose, re-pin SONG_REQUESTS_SIM_PIN (never lower it to hide a deleted case)`); TALLY.problems++; return; }
  ok(`song-requests-sim: ${m[1]} cases pass (pinned ${SONG_REQUESTS_SIM_PIN}): links ${m[3]} of ${m[4]} accepted and ${m[5]} of ${m[6]} refused, the form's "a No needs a reason", escaping in the console and the student's list, the console's download commands (only valid ids reach them), the rules' caps, the form walked in English and Spanish`);
}

/* ════════════════════════════════════════════════════════════════════
   1ec. THE PRIVACY NOTICE (privacy.html, 2026-11-14). Jonathan wrote the
   words, in English and Spanish, and approves every change to them. The page
   is the one copy in the repo: its two <section data-notice lang="en|es">
   blocks. This fails:
     - the page missing, or a language missing (one h1 and 9 h2 questions each);
     - either language's text changing at all: the text of each h1 / h2 / p,
       tags stripped, entities decoded, spaces collapsed, one block per line,
       is hashed and pinned in PRIVACY_NOTICE_SHA (a re-pin is a wording change
       Jonathan approved, in the same commit);
     - the page loading anything that can send: a script file, Firebase, a
       form, a frame, an outside URL, fetch / XHR / beacon / socket, a storage
       write, or a Content-Security-Policy without default-src, connect-src and
       form-action 'none';
     - the "Privacy" / "Privacidad" link gone from the sign-in screen or from
       beside "Report a problem" (index.html), or btn.privacy missing a language;
     - the page out of sw.js ASSETS (the rail link must open offline);
     - teacher-mic.js MIC_TAKE_KEEP_DAYS (the "Delete recordings older than
       30 days" button) differing from the number of days the notice states,
       in English and in Spanish.
   ════════════════════════════════════════════════════════════════════ */
const PRIVACY_NOTICE_SHA = {
  en: '2e058c5b80f7b35cbe049b78d3e87187a9312d2b230beebb0705780fa892b234',   // 2026-12-25: a take holds "up to 60 seconds" (was 30; the strum check records up to 60: Jonathan, "Change wording")
  es: 'd81a58708685f523bd89b81b9d606c7a3eb247faff9376e7ef077cfe33cc47f1',
};
function privacyNoticeText(html, lang) {
  const m = html.match(new RegExp(`<section data-notice lang="${lang}"[^>]*>([\\s\\S]*?)</section>`));
  if (!m) return null;
  const ent = s => s.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&');
  const blocks = [...m[1].matchAll(/<(h1|h2|p)\b[^>]*>([\s\S]*?)<\/\1>/g)];
  return { tags: blocks.map(b => b[1]), text: blocks.map(b => ent(b[2].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()).join('\n') };
}
function checkPrivacyNotice(i18nTable) {
  head('1ec. The privacy notice: Jonathan\'s wording pinned (EN and ES), the page sends nothing, its two links, the 30 days');
  let bad = 0;
  const fail = m => { err('1ec: ' + m); TALLY.problems++; bad++; };
  let html;
  try { html = readFileSync(join(ROOT, 'privacy.html'), 'utf8'); }
  catch { fail('privacy.html is missing'); return; }
  const days = {};
  for (const lang of ['en', 'es']) {
    const n = privacyNoticeText(html, lang);
    if (!n) { fail(`privacy.html has no <section data-notice lang="${lang}">`); continue; }
    const h1 = n.tags.filter(t => t === 'h1').length, h2 = n.tags.filter(t => t === 'h2').length;
    if (n.tags[0] !== 'h1' || h1 !== 1 || h2 !== 9) fail(`privacy.html ${lang}: the notice must open with its one h1 title and ask its 9 questions as h2 (found ${h1} h1, ${h2} h2)`);
    const sha = createHash('sha256').update(n.text).digest('hex');
    if (sha !== PRIVACY_NOTICE_SHA[lang]) fail(`the privacy notice wording changed (${lang === 'en' ? 'English' : 'Spanish'}): Jonathan approves wording changes; re-pin PRIVACY_NOTICE_SHA.${lang} in the same commit (now ${sha})`);
    const dm = lang === 'en' ? /deletes recordings after (\d+) days/.exec(n.text) : /borra las grabaciones después de (\d+) días/.exec(n.text);
    days[lang] = dm ? +dm[1] : null;
  }
  // Sends nothing, loads no Firebase. Comments are left out first: the page's own comments say "No Firebase".
  const code = html.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const csp = (/<meta http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(code) || [])[1] || '';
  for (const d of ["default-src 'none'", "connect-src 'none'", "form-action 'none'", "script-src 'unsafe-inline';"])
    if (!csp.includes(d)) fail(`privacy.html: its Content-Security-Policy must hold ${d} (the browser then refuses any request the page could make)`);
  if (/<script\b[^>]*\bsrc=/i.test(code)) fail('privacy.html loads a script file: it is standalone (no app script, no i18n.js, no Firebase)');
  /* The practice-copy block (<script data-practice-copy>, 1ed runs it on every address) compares the page's own
     hostname with the practice copy's two names, one of them …firebaseapp.com: a name it reads, not a host it loads.
     Only this word test leaves that one block out; every other test here reads it. */
  if (/firebase|firestore|gstatic|googleapis/i.test(code.replace(/<script data-practice-copy>[\s\S]*?<\/script>/, ''))) fail('privacy.html names Firebase or a Google script host: the page loads no Firebase');
  if (/<(form|iframe|object|embed)\b/i.test(code)) fail('privacy.html has a form, frame or embed: the page sends nothing');
  if (/\b(src|href|action)="(https?:)?\/\//i.test(code)) fail('privacy.html points at an outside URL: it loads only the site\'s own stylesheet, fonts and icon');
  if (/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\.setItem\s*\(|indexedDB|sessionStorage|\bimport\s*\(|new Image\b/.test(code)) fail('privacy.html: its script sends or saves something (fetch, XHR, beacon, socket, a storage write…): it only reads gc-lang and swaps the language');
  const links = [...code.matchAll(/<link\b[^>]*>/g)].map(m => m[0]);
  for (const l of links) if (!/href="(styles\.css|icon-192\.png|apple-touch-icon\.png)"/.test(l)) fail(`privacy.html links ${l}: only styles.css and the icons`);
  // The two links (index.html) and their words.
  const idx = readFileSync(join(ROOT, 'index.html'), 'utf8');
  const signin = (/<div id="auth-signin"[\s\S]*?<\/div>/.exec(idx) || [''])[0];
  if (!/<a href="privacy\.html" data-i18n="btn\.privacy">Privacy<\/a>/.test(signin)) fail('index.html: the sign-in screen (#auth-signin) lost its "Privacy" link (<a href="privacy.html" data-i18n="btn.privacy">)');
  const foot = (/id="sf-report"[\s\S]*?<\/a>([\s\S]*?<\/a>)/.exec(idx) || [])[1] || '';
  if (!/href="privacy\.html"/.test(foot) || !/data-i18n="btn\.privacy">Privacy</.test(foot)) fail('index.html: the "Privacy" link (href="privacy.html", data-i18n="btn.privacy") must come right after "Report a problem" (#sf-report) at the foot of the rail');
  const k = i18nTable && i18nTable['btn.privacy'];
  if (!k || k.en !== 'Privacy' || k.es !== 'Privacidad') fail(`i18n.js btn.privacy must be { en: 'Privacy', es: 'Privacidad' } (found ${JSON.stringify(k)})`);
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  if (!/'\.\/privacy\.html'/.test(sw)) fail('sw.js ASSETS lacks ./privacy.html: the rail link must open offline');
  // The 30 days: the console button and the notice say the same number.
  const tm = /const MIC_TAKE_KEEP_DAYS = (\d+);/.exec(siteSource('teacher.js', ROOT));
  const keep = tm ? +tm[1] : null;
  if (keep === null) fail('teacher-mic.js has no `const MIC_TAKE_KEEP_DAYS = <n>;` (the "Delete recordings older than N days" button)');
  for (const lang of ['en', 'es']) if (days[lang] !== keep) fail(`the privacy notice (${lang}) says recordings are deleted after ${days[lang]} days but teacher-mic.js MIC_TAKE_KEEP_DAYS is ${keep}: change both or neither (the notice wording is Jonathan's)`);
  if (!bad) ok(`privacy.html: EN and ES wording match the pins (1 h1 + 9 h2 each), CSP forbids every request, no script file / Firebase / form / outside URL / storage write; "Privacy" on the sign-in screen and under "Report a problem"; in sw.js ASSETS; MIC_TAKE_KEEP_DAYS ${keep} = the notice's ${days.en} (EN) and ${days.es} (ES)`);
}
/* ════════════════════════════════════════════════════════════════════
   1dc. STUDENT DATA NEVER GOES TO CLAUDE (Jonathan, 2026-11-13: "I am allowed to
        store data in google/firestore but not in claude"; "let's block student
        names from claude").
   The guard is a Claude Code PreToolUse hook, .claude/hooks/no-student-data.mjs,
   wired in .claude/settings.json. A hook that is missing, unwired or broken fails
   SILENTLY (it fails open so it can never brick a session), so this check runs
   its own test cases on every push and pins the wiring: the hook on the tools
   that can read a file, the Read deny rules beside it, and no auto-allow for the
   real-browser tools (a page with the roster may be on screen).
   ════════════════════════════════════════════════════════════════════ */
function checkNoStudentDataHook() {
  head('1dc. Student data never goes to Claude (the hook and its wiring)');
  let bad = 0;
  const fail = m => { err('1dc: ' + m); TALLY.problems++; bad++; };
  const hook = join(ROOT, '.claude', 'hooks', 'no-student-data.mjs');
  if (!existsSync(hook)) { fail('.claude/hooks/no-student-data.mjs is missing'); return; }
  const r = spawnSync(process.execPath, [hook, '--self-test'], { encoding: 'utf8', timeout: 30000 });
  const m = /no-student-data: ✓ (\d+) of (\d+) cases/.exec(r.stdout || '');
  if (r.status !== 0 || !m) fail('the hook\'s own test failed: ' + ((r.stdout || '').trim().split('\n').slice(-3).join(' | ') || (r.error && r.error.message) || 'no output'));
  else if (+m[2] < 32) fail(`the hook's own test has ${m[2]} cases; it had 32 (never remove a case to get green)`);
  let cfg = null;
  try { cfg = JSON.parse(readFileSync(join(ROOT, '.claude', 'settings.json'), 'utf8')); } catch (e) { fail('.claude/settings.json is not valid JSON (a broken file switches off EVERY hook in it)'); return; }
  const pre = ((cfg.hooks || {}).PreToolUse || []).filter(h => (h.hooks || []).some(x => /no-student-data\.mjs/.test(x.command || '')));
  if (pre.length !== 1) fail(`.claude/settings.json wires the hook ${pre.length} times under PreToolUse (expected 1)`);
  else for (const t of ['Bash', 'Read', 'Grep', 'Glob', 'Edit', 'Write', 'mcp__']) if (!String(pre[0].matcher || '').includes(t)) fail(`the hook's matcher no longer covers ${t}`);
  const deny = (cfg.permissions || {}).deny || [], allow = (cfg.permissions || {}).allow || [];
  for (const need of ['mic-recordings-', 'guitar-class-backup-', 'guitar-class-' + 'private']) if (!deny.some(d => /^Read\(/.test(d) && d.includes(need))) fail(`permissions.deny has no Read rule for ${need}`);
  const auto = allow.filter(a => /^mcp__claude-in-chrome|^mcp__claude_ai_(Google_Drive|Gmail|Google_Classroom)/i.test(a));
  if (auto.length) fail(`permissions.allow lets ${auto.length} real-browser or Google-connector tool(s) run without asking: ${auto.join(', ')}`);
  if (!bad && m) ok(`the hook's own ${m[1]} of ${m[2]} cases hold; wired once under PreToolUse on 7 tool families; 3 of 3 Read deny rules; 0 real-browser or Google-connector tools auto-allowed`);
}

/* ════════════════════════════════════════════════════════════════════
   1dd. THE CONSOLE'S RECORDING ZIPS CARRY NO NAMES (2026-11-13, with 1dc).
   "Download all" and "Download everything" clean each take in the browser by
   the same rules tools/mic-sim/anon-takes.mjs uses on the Mac. Two copies of
   a rule drift, so the three key patterns must be identical in both files,
   the zips must be packed through teacherMicAnon() with the leak search, and
   a file in the zip may never be named from the student (teacherMicFileBase).
   Since 2026-11-16 a take stores no name (micRecSaveNow; the save test in
   checkStrumCheck pins that): the console's own screens name it from the
   roster by uid (teacherMicWho). RUN here on made-up takes: the list's
   Student cell, the per-row file name and the Delete confirm say the
   roster's name for a new take, an older take's stored name when the uid is
   not on the roster, the roster's name over a stored one, the short uid when
   neither exists, and a name with markup comes out escaped.
   ════════════════════════════════════════════════════════════════════ */
async function checkMicZipsAnonymous() {
  head('1dd. Console recording zips carry no names');
  let bad = 0;
  const fail = m => { err('1dd: ' + m); TALLY.problems++; bad++; };
  let tSrc = '', aSrc = '';
  try { tSrc = siteSource('teacher.js', ROOT); aSrc = readFileSync(join(ROOT, 'tools', 'mic-sim', 'anon-takes.mjs'), 'utf8'); } catch (e) { fail('could not read the console or tools/mic-sim/anon-takes.mjs'); return; }
  const lit = (src, name) => { const m = new RegExp('const ' + name + ' = (\\/.*\\/[a-z]*);').exec(src); return m ? m[1] : null; };
  for (const [t, a] of [['TEACHER_MIC_ID_KEY', 'ID_KEY'], ['TEACHER_MIC_KEEP_KEY', 'KEEP_KEY'], ['TEACHER_MIC_DROP_KEY', 'DROP_KEY']]) {
    const x = lit(tSrc, t), y = lit(aSrc, a);
    if (!x || !y) fail(`${t} or anon-takes.mjs ${a} not found`);
    else if (x !== y) fail(`${t} is ${x} but anon-takes.mjs ${a} is ${y}: the console and the Mac must remove the same keys`);
  }
  const pack = jsFunctionBody(tSrc, 'teacherMicPackFiles');
  if (!pack) { fail('teacherMicPackFiles not found'); return; }
  if (!/teacherMicAnon\(teacherMicJsonable\(d\), removed\)/.test(pack)) fail('teacherMicPackFiles does not clean each take with teacherMicAnon()');
  if (!/if\s*\(teacherMicAnonLeaks\(clean, removed\)\)\s*throw/.test(pack)) fail('teacherMicPackFiles no longer refuses a take whose cleaned data still holds a removed value');
  if (/teacherMicFileBase|\.name\b|\.uid\b|\.email\b/.test(pack)) fail('teacherMicPackFiles names a zip entry from the student (teacherMicFileBase, .name, .uid or .email)');
  if (!/JSON\.stringify\(clean,/.test(pack) || /JSON\.stringify\(teacherMicJsonable\(d\)/.test(pack)) fail('teacherMicPackFiles writes the uncleaned data into the zip');
  for (const fn of ['teacherMicDownloadAll', 'teacherMicDownloadEverything']) {
    const b = jsFunctionBody(tSrc, fn);
    if (!b || !/teacherMicPackFiles\(takes, btn\)/.test(b)) fail(`${fn} does not pack its zip through teacherMicPackFiles()`);
  }
  /* Whose take, on the console's own screens (teacherMicWho), run on the real renderTeacherMic / teacherMicFileBase / teacherMicDelete */
  const CASES = [
    { take: { id: 'stub-uid-00-coach', uid: 'stub-uid-00', mode: 'coach' }, cell: 'Test 0', title: 'Test 0', file: 'mic-coach-Test-0-take', confirm: 'Delete Test 0’s Listening Coach' },
    { take: { id: 'stub-uid-01-nr', uid: 'stub-uid-01', name: 'Test 1', mode: 'nr' }, cell: 'Test 1', title: 'Test 1', file: 'mic-nr-Test-1-take', confirm: 'Delete Test 1’s Note Runner' },
    { take: { id: 'stub-uid-02-pw', uid: 'stub-uid-02', mode: 'pw' }, cell: 'stub-uid', title: 'stub-uid-02', file: 'mic-pw-stub-uid-02-take', confirm: 'Delete this student’s Power Chord Switch' },
    { take: { id: 'stub-uid-03-coach', uid: 'stub-uid-03', name: 'Old 3', mode: 'coach' }, cell: 'Test 3', title: 'Test 3', file: 'mic-coach-Test-3-take', confirm: 'Delete Test 3’s Listening Coach' },
    { take: { id: 'stub-uid-04-coach', uid: 'stub-uid-04', mode: 'coach' }, cell: 'Test &lt;4&gt;', title: 'Test &lt;4&gt;', file: 'mic-coach-Test-4-take', confirm: 'Delete Test <4>’s Listening Coach' },
    { take: { id: 'stub-uid-03-fret', uid: 'stub-uid-03', mode: 'fret', expected: [{ i: 0, kind: 'prompt', midi: 40 }], events: [{ kind: 'ok', midi: 40 }] }, cell: 'Test 3', title: 'Test 3', file: 'mic-fret-Test-3-take', confirm: 'Delete Test 3’s Note Hunt' }];
  const ROSTER = [{ uid: 'stub-uid-00', name: 'Test 0' }, { uid: 'stub-uid-03', name: 'Test 3' }, { uid: 'stub-uid-04', name: 'Test <4>' }];
  try {
    const appSrc = siteSource('app.js', ROOT);
    const esc = ['escAttr', 'escHtml'].map(n => { const m = appSrc.match(new RegExp('^const ' + n + ' = .*;$', 'm')); if (!m) throw new Error('no ' + n + ' in app.js'); return m[0]; }).join('\n');
    const lift = n => { const m = new RegExp('(?:async\\s+)?function\\s+' + n + '\\s*\\(').exec(tSrc), b = jsFunctionBody(tSrc, n); if (!m || !b) throw new Error('no ' + n + ' in teacher.js'); return tSrc.slice(m.index, tSrc.indexOf('{', m.index)) + b; };
    /* The game names (2026-12-07): the const and the two helpers the list and the Delete confirm read. */
    const games = (tSrc.match(/^const TEACHER_MIC_GAMES = \{[\s\S]*?\};$/m) || [])[0];
    if (!games) throw new Error('no TEACHER_MIC_GAMES in teacher.js');
    const fns = games + '\n' + ['micTakeDate', 'micTakeExpected', 'teacherMicWho', 'teacherMicLabel', 'teacherMicGameName', 'teacherMicIsOneNote', 'teacherMicFileBase', 'renderTeacherMic', 'teacherMicDelete'].map(lift).join('\n');
    const page = new Function('ctx', `${esc}
      const gcIco = () => '<svg></svg>';   /* app/boot.js's icon helper: markup only, not what this check reads */
      let teacherMicTakes = [], teacherMicEvalRows = [], allStudentsRaw = ctx.roster, teacherView = 'mic', teacherClassConfigReadOk = true, teacherClassConfig = {};
      const document = { getElementById: id => id === 't-grid-container' ? ctx.box : null }, confirm = m => { ctx.confirms.push(m); return false; };
      const loadTeacherClassConfig = async () => ({}), ensureDb = async () => {}, teacherMicOldHtml = () => '', teacherMicEvalHtml = () => '';
      const db = { collection: c => ({ doc: () => ({ get: async () => ({ exists: false }) }), get: async () => ({ docs: ctx.takes.map(t => ({ id: t.id, data: () => Object.assign({}, t) })) }) }) };
      ${fns}
      return { render: renderTeacherMic, file: d => teacherMicFileBase(d), del: teacherMicDelete, takes: () => teacherMicTakes };`);
    const ctx = { box: { innerHTML: '' }, confirms: [], roster: ROSTER, takes: CASES.map(c => c.take) };
    const p = page(ctx);
    await p.render();
    const cells = [...ctx.box.innerHTML.matchAll(/<td class="nc" title="([^"]*)">([^<]*)<\/td>/g)].map(m => ({ title: m[1], cell: m[2] }));
    if (cells.length !== CASES.length) fail(`the Mic recordings list drew ${cells.length} Student cells for ${CASES.length} takes`);
    for (let i = 0; i < CASES.length; i++) {
      const c = CASES[i], got = cells[i] || {}, d = p.takes()[i];
      if (got.cell !== c.cell || got.title !== c.title) fail(`take ${i + 1}: the list's Student cell is "${got.cell}" (title "${got.title}"), want "${c.cell}" (title "${c.title}")`);
      const f = d ? p.file(d) : '';
      if (f !== c.file) fail(`take ${i + 1}: the per-row file name is "${f}", want "${c.file}"`);
      ctx.confirms.length = 0; await p.del(i);
      if (!(ctx.confirms[0] || '').startsWith(c.confirm)) fail(`take ${i + 1}: Delete asks "${ctx.confirms[0]}", want it to start "${c.confirm}"`);
    }
  } catch (e) { fail(`could not run the Mic recordings list on made-up takes (${e.message})`); }
  if (!bad) ok(`3 of 3 key patterns identical in teacher-mic.js and anon-takes.mjs; both zips are packed through teacherMicAnon() with the leak search; no zip entry is named from the student; ${CASES.length} of ${CASES.length} made-up takes named from the roster, an older take's name or the short uid in the list, the file name and the Delete confirm`);
}

/* 1gq. The vendored pdf.js (3.11.174) builds font code with new Function from a pdf's own bytes unless a read passes
   isEvalSupported: false (CVE-2024-4367, found by the 2026-12-25 security review). Every getDocument( call the
   browser makes (the app parts and the console parts) must pass it inside that same call. */
function checkPdfNoEval() {
  head('1gq. Every pdf the browser reads is opened with isEvalSupported: false');
  const fail = m => { err('1gq: ' + m); TALLY.problems++; };
  let n = 0, bad = 0;
  for (const logical of ['app.js', 'teacher.js']) {
    let src; try { src = stripJsComments(siteSource(logical, ROOT)); } catch (e) { fail(`could not read ${logical} (${e.message})`); return; }
    const re = /\.getDocument\(/g; let m;
    while ((m = re.exec(src))) {
      n++;
      const end = src.indexOf('.promise', m.index), call = src.slice(m.index, end < 0 ? m.index + 400 : end);
      if (end < 0 || end - m.index > 400 || !/isEvalSupported:\s*false\b/.test(call)) { bad++; fail(`a getDocument( call in ${logical} does not pass isEvalSupported: false: "${call.slice(0, 90).replace(/\s+/g, ' ')}…". Add it inside the call: without it a crafted pdf can run script in the page`); }
    }
  }
  if (n < 3) fail(`found only ${n} getDocument( call(s) in the site, expected at least 3: this check no longer reads the pdf readers (app/cards-sheet.js, teacher-quicksong.js, teacher-sb-pdf.js)`);
  else if (!bad) ok(`${n} of ${n} getDocument( calls pass isEvalSupported: false`);
}

/* ════════════════════════════════════════════════════════════════════
   1gr. APP CHECK (2026-12-25), built and switched off — appcheck.js.
   RUN by tools/app-check-sim.mjs (its case count pinned). The rest are source
   pins: every page that loads firebase-config.js loads appcheck.js right after
   it; the three hooks are guarded (no key = today's path); only ensureDb() and
   journey.js start it (never signIn() or page load: the Google popup would be
   blocked); journey.js's wait is chained before its sign-in-changed test, and
   fbUser is set only after that test; the
   shared CSP is one text on every page and lets reCAPTCHA in; and
   a project with a key needs privacy.html to say "reCAPTCHA" in both languages.
   ════════════════════════════════════════════════════════════════════ */
const APP_CHECK_SIM_PIN = 48;
function checkAppCheck() {
  head('1gr. App Check (off with no key): the sim runs; script tags, hooks, CSP and the privacy notice are pinned');
  let bad = 0;
  const fail = m => { err('1gr: ' + m); TALLY.problems++; bad++; };
  const read = f => { try { return readFileSync(join(ROOT, f), 'utf8').replace(/\r\n/g, '\n'); } catch { return ''; } };

  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'app-check-sim.mjs')], { encoding: 'utf8', timeout: 120000 });
  const m = /app-check-sim: (\d+) passed, (\d+) failed/.exec(r.stdout || '');
  if (r.status !== 0 || !m) {
    fail('tools/app-check-sim.mjs failed (exit ' + r.status + ')' + (r.error ? ': ' + r.error.message : ''));
    for (const l of ((r.stdout || '') + (r.stderr || '')).trim().split('\n').filter(l => /✗|Error/.test(l)).slice(0, 6)) console.log(`${C.dim}      ${l}${C.reset}`);
  } else if (+m[1] !== APP_CHECK_SIM_PIN || +m[2] !== 0) fail(`app-check-sim ran ${m[1]} cases (${m[2]} failed); pinned at ${APP_CHECK_SIM_PIN} — re-pin only for a case added or removed on purpose`);

  let tabs = [];
  try { tabs = readdirSync(join(ROOT, 'tabs')).filter(f => f.endsWith('.html')).map(f => 'tabs/' + f); } catch { fail('tabs/ could not be read'); }
  const loaders = ['index.html', ...tabs];
  for (const p of loaders) {
    const pre = p.startsWith('tabs/') ? '../' : '';
    if (!read(p).includes(`<script defer src="${pre}firebase-config.js"></script>\n<script defer src="${pre}appcheck.js"></script>`)) fail(`${p} must load ${pre}appcheck.js on the line right after ${pre}firebase-config.js`);
  }

  const boot = stripJsComments(read('app/boot.js')), journey = stripJsComments(read('tabs/journey.js')), minutes = stripJsComments(read('practice-minutes.js'));
  const GUARD = "typeof APP_CHECK !== 'undefined' && APP_CHECK.on()";
  const ensure = jsFunctionBody(boot, 'ensureDb') || '';
  const at = (t, s) => t.indexOf(s);
  if (!(at(ensure, GUARD) >= 0 && at(ensure, 'APP_CHECK.start()') > at(ensure, GUARD) && at(ensure, 'if(check) await check;') > 0 && at(ensure, 'firebase.firestore()') > at(ensure, 'if(check) await check;'))) fail('app/boot.js ensureDb() must wait for APP_CHECK.start(), behind the guard, before db = firebase.firestore()');
  if ((boot.match(/APP_CHECK\.start\(/g) || []).length !== 1) fail('app/boot.js must call APP_CHECK.start() in ensureDb() only: started at page load or in signIn(), the Google popup is blocked');
  if (!(at(journey, GUARD) >= 0 && at(journey, 'APP_CHECK.start()') > at(journey, GUARD) && at(journey, 'return check;') > 0 && at(journey, 'fbDb = firebase.firestore()') > at(journey, 'return check;'))) fail('tabs/journey.js must wait for APP_CHECK.start(), behind the guard, before fbDb = firebase.firestore()');
  if (!minutes.includes(GUARD + " ? APP_CHECK.token() : ''") || !minutes.includes("if(appCheck) headers['X-Firebase-AppCheck'] = appCheck;")) fail("practice-minutes.js keepaliveFlush() must send X-Firebase-AppCheck only for a non-empty APP_CHECK.token(), behind the guard");

  /* No other start, in any script or page the site serves; signIn() gets neither db nor App Check. */
  const signIn = jsFunctionBody(boot, 'signIn');
  if (!signIn || /ensureDb\s*\(|APP_CHECK/.test(signIn)) fail('app/boot.js signIn() must not reach ensureDb() or APP_CHECK (App Check active before the Google popup blocks it)' + (signIn ? '' : ': signIn() not found'));
  let served = [];
  try {
    for (const dir of ['', 'app', 'tabs']) served.push(...readdirSync(join(ROOT, dir)).filter(f => /\.(js|html)$/.test(f)).map(f => dir ? dir + '/' + f : f));
  } catch { fail('the site\'s folders could not be read'); }
  for (const p of served) {
    if (p !== 'app/boot.js' && p !== 'tabs/journey.js' && /APP_CHECK\s*\??\.\s*start\b/.test(stripJsComments(read(p)))) fail(`${p} calls APP_CHECK.start(): only app/boot.js ensureDb() and tabs/journey.js may`);
  }
  const chained = at(journey, 'return check;'), then = journey.indexOf('sdk.then(function(){', chained + 'return check;'.length);
  const genTest = journey.indexOf('if(gen !== loadGen) return null;', then), made = journey.indexOf('fbDb = firebase.firestore()');
  const joined = at(journey, 'sdk = sdk.then(function(){ return check; });'), userSet = journey.indexOf('fbUser = user', then);
  if (!(joined > 0 && chained > joined && then > chained && genTest > then && made > genTest && userSet > genTest)) fail("tabs/journey.js: App Check's wait must be chained (`sdk = sdk.then(function(){ return check; });`) before `sdk.then`, whose first test is `if(gen !== loadGen) return null;`, before fbDb is made and `fbUser = user` (a sign-out during the wait)");
  if (!journey.includes('!fbDb && ' + GUARD)) fail('tabs/journey.js must skip the App Check wait once fbDb exists (fbUser would stay the previous student for longer)');

  const cspPages = [...loaders, '404.html'];
  const csps = cspPages.map(p => (/<meta http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(read(p)) || [])[1] || '');
  const differ = cspPages.filter((p, i) => csps[i] !== csps[0]);
  if (!csps[0] || differ.length) fail(`the shared Content-Security-Policy differs from index.html's on: ${differ.join(', ') || 'index.html has none'}`);
  const dir = name => ((new RegExp(name + '\\s([^;]*);').exec(csps[0]) || [])[1] || '').split(/\s+/);
  if (!dir('script-src').includes('https://www.google.com/recaptcha/') || !dir('frame-src').includes('https://recaptcha.google.com/recaptcha/')) fail('the shared CSP needs https://www.google.com/recaptcha/ in script-src and https://recaptcha.google.com/recaptcha/ in frame-src');

  const table = (/var APP_CHECK_KEYS = \{([^}]*)\};/.exec(read('appcheck.js')) || [])[1] || '';
  const keys = [...table.matchAll(/'[\w-]+':\s*'([^']*)'/g)].map(x => x[1]);
  if (keys.length !== 2) fail(`appcheck.js APP_CHECK_KEYS must list the two projects as plain quoted strings (found ${keys.length})`);
  const on = keys.filter(Boolean).length;
  if (on) for (const lang of ['en', 'es']) {
    const n = privacyNoticeText(read('privacy.html'), lang);
    if (!n || !n.text.includes('reCAPTCHA')) fail(`appcheck.js has a site key, so the privacy notice (${lang}) must say the site uses reCAPTCHA (its badge is hidden; the wording is Jonathan's)`);
  }
  if (!bad) ok(`app-check-sim ${m[1]} of ${APP_CHECK_SIM_PIN} cases; ${loaders.length} pages load it; 3 hooks guarded; ${cspPages.length} CSP copies identical; ${on} of 2 projects have a key`);
}

export { checkAppCheck, checkPdfNoEval, checkRulesSchoolGate, checkRemoveOne, checkSiteErrors, checkSongRequests, checkPrivacyNotice,
  checkNoStudentDataHook, checkMicZipsAnonymous };
