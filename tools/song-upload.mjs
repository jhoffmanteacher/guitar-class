#!/usr/bin/env node
/* song-upload.mjs — uploads private song files (an .mp3, or a chord sheet .pdf) into the site's SONG FILES store
   from the command line, the way the teacher console's Manage → "Song files" → Upload does (2026-12-10, Jonathan:
   "let's make an upload helper"). The design of the store is in app/songfiles.js and the SONG FILES block of
   firestore.rules; the console's upload is teacherSfPutFile() in teacher-songfiles.js, whose write order this tool
   copies exactly.

     node tools/song-upload.mjs <file> [<file>...] [--dry-run] [--force] [--no-verify]
       --dry-run    say what would be uploaded (id, pieces, MB). No sign-in, no token needed, no
                    network to Firebase.
       --force      upload a file even when the store already has that song, matching.
       --no-verify  skip the read-back after each upload (and the check of a copy that is already there).
     node tools/song-upload.mjs --create-account --out <file>
       makes the uploader account ONCE (see below); writes its refresh token to <file> (mode 600, never overwrites).
     testing only (the real project is never touched; hosts must be 127.0.0.1 or localhost):
       --emulator <authHost:port>,<firestoreHost:port> --project <id> --list-file <path to a songfiles.js>
       (--create-account needs only --emulator and --project, no --list-file)

   THE TWO VARIABLES. GC_SONG_UPLOADER_TOKEN (the secret: the account's refresh token) and GC_SONG_UPLOADER_API_KEY
   (the uploader's own API key, restricted to Identity Toolkit and Token Service: the site's web key refuses callers
   outside the site). An emulator run reads GC_SONG_UPLOADER_TEST_TOKEN instead, so the real token never goes to a
   test server; no call follows a redirect.

   WHO IT SIGNS IN AS. A dedicated ANONYMOUS Firebase account, "the song uploader". Its credential is the account's
   REFRESH TOKEN, which comes ONLY from the environment variable GC_SONG_UPLOADER_TOKEN (the cloud environment's
   variables, Project settings → Cloud environment; never this repo). Each run trades it for a short-lived id token
   at securetoken.googleapis.com, refuses unless that token's sign_in_provider is 'anonymous', and signs in again
   before 50 minutes on every call, reads too. Nothing is taken on the command line, written to disk (except by
   --create-account, below) or printed: every message passes through scrub(), which hides the tokens and anything
   shaped like a token. Email/Password sign-in stays OFF in the Firebase console, so there is no password to guess
   (why: the comment above isSongUploader() in firestore.rules, which pins the uid AND provider 'anonymous').

   MAKING THE ACCOUNT. Once, from a cloud session that has GC_SONG_UPLOADER_API_KEY, with Anonymous sign-in on:
   node tools/song-upload.mjs --create-account --out <new file outside the repo> (it refuses a path inside the repo).
   Claude copies that file to Jonathan's Downloads without reading it; he puts its line into the environment himself.
   It POSTs accounts:signUp with no email and no password (an anonymous account), writes only the refresh token
   (one line) to the file, and prints the uid and the path, never the token. Put the file's one line into
   GC_SONG_UPLOADER_TOKEN, delete the file, and name the printed uid in isSongUploader() (a rules paste).
   It refuses to overwrite an existing file. Anonymous sign-in must be enabled in the console for it to work.

   WHAT THAT ACCOUNT CAN AND CANNOT DO. See isSongUploader() and the SONG FILES block in firestore.rules: it reads
   songFiles heads and pieces, and creates or updates them in exactly the teacher's shape. It cannot delete
   anything, so this tool never deletes: a shorter re-upload leaves the old, longer upload's extra pieces behind,
   which is harmless (the site reads only pieces 0 … pieces-1). It cannot touch songFilesUsage (the students'
   download counter, so the read-back does not either), built songs, drafts or any other path.
   KILL SWITCH: Firebase console → Authentication → Users → the anonymous account with that uid → Disable account
   (a token it already holds lasts up to an hour at most). Keep the account from any automatic clean-up of old
   anonymous accounts (an Identity Platform setting, off unless someone turns it on): it would delete the uploader.
   Whoever holds the token can also read every private song and spend the free plan's daily reads and writes.

   CALLED BY `node tools/song-build.mjs upload <dir>` for a new song (2026-12-18): it waits for the list on LIVE main
   (this file's loadList/matchEntry, the same URL) before it runs this tool, so an upload right after a push works.

   WHAT IT UPLOADS. Only a file that is on the site's list as it stands LIVE on main (SONG_FILES in
   app/songfiles.js, fetched from GitHub; this checkout's copy is never used), matched by SHA-256 AND size, as the
   console does. So the entry goes live on main first, then the upload. A file that is not on that list is refused
   and nothing is written. The id, the stored file name and the length come from the list entry, not from the local
   file. The project, and its public web key, are read from firebase-config.js.

   APP CHECK. Optional GC_APPCHECK_DEBUG_TOKEN (from the Firebase console; never used with --emulator): traded, with
   the uploader's key, for an App Check token that every Firestore call then carries. Needed only once enforcement is
   on; that key's API restrictions must then allow the Firebase App Check API too.

   ORDER OF WRITES (per file): the head 'uploading'; the pieces 0 … n-1 in order (900,000 bytes each, one commit
   each); the head 'ready'. A failure part-way leaves the head 'uploading', which the site refuses to play: run the
   tool again. Then the read-back: the head, every piece, the joined bytes' SHA-256 against the list. A song whose
   head already matches is read back too; only a verified copy is "skipped", a copy that fails is uploaded again.

   Exit 0: every file uploaded and verified, or skipped as already there and verified. 1: any file refused or
   failed (or Firestore refused). 2: usage or credential errors. Node 18+, no packages. */
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync, statSync, mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync, openSync, writeSync, closeSync, unlinkSync } from 'node:fs';
import { join, dirname, resolve, basename, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readSongFiles, SONG_ID_RE, SONG_BYTES_MAX, SONG_SECONDS_MAX, isSheetName } from './song-files.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, '..');
const LIST_URL = 'https://raw.githubusercontent.com/jhoffmanteacher/guitar-class/main/app/songfiles.js';
const CLASS_PROJECT = 'guitar-class-2fd21';
const PIECE = 900000;
const MAX_PIECES = 40;
const TOKEN_LIFE_MS = 50 * 60 * 1000;
const SHA_RE = /^[0-9a-f]{64}$/;

/* ── keeping secrets out of every message ── */
const secrets = new Set();
export function hide(s) { if (typeof s === 'string' && s.length >= 4) secrets.add(s); }
export function scrub(text) {
  let t = String(text == null ? '' : text);
  for (const s of secrets) t = t.split(s).join('[hidden]');
  return t.replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[hidden]');
}
const say = (...a) => console.log(scrub(a.join(' ')));
const warn = (...a) => console.error(scrub(a.join(' ')));
const errText = e => scrub((e && e.message) || e);
class Refused extends Error {}     // a Firestore PERMISSION_DENIED (403)
class NotAnonymous extends Error {}
class AppCheckFailed extends Refused {}   // stops the run like a refusal, with its own message
const mb = n => (n / 1e6).toFixed(1) + ' MB';

/* ── arguments ── */
export function parseArgs(argv) {
  const o = { files: [], dry: false, force: false, verify: true, emulator: null, project: null, listFile: null, createAccount: false, out: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const val = () => { if (i + 1 >= argv.length) throw new Error(`${a} needs a value`); return argv[++i]; };
    if (a === '--dry-run') o.dry = true;
    else if (a === '--force') o.force = true;
    else if (a === '--no-verify') o.verify = false;
    else if (a === '--emulator') o.emulator = val();
    else if (a === '--project') o.project = val();
    else if (a === '--list-file') o.listFile = val();
    else if (a === '--create-account') o.createAccount = true;
    else if (a === '--out') o.out = val();
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else o.files.push(a);
  }
  return o;
}

/* The class project's id and web key, from firebase-config.js (the block whose projectId is the class's). */
/* The uploader's own API key (GC_SONG_UPLOADER_API_KEY). The site's web key works only from the site's own pages (its
   application restrictions refuse every other caller, 2026-12-10), so the tool needs a key of its own, restricted to
   the two sign-in APIs (Identity Toolkit, Token Service). An API key is not what lets anyone in (the refresh token and
   the rules are); it only says which project the call is for. */
export function classProjectForTool(root) {
  const k = (process.env.GC_SONG_UPLOADER_API_KEY || '').trim();
  if (!k) throw new Error('Set the environment variable GC_SONG_UPLOADER_API_KEY (the uploader\'s own API key; the site\'s web key refuses calls from outside the site).');
  const cfg = readClassProject(root);
  hide(k);
  return { projectId: cfg.projectId, apiKey: k, appId: cfg.appId };
}
export function readClassProject(root) {
  const src = readFileSync(join(root, 'firebase-config.js'), 'utf8');
  const re = new RegExp(`projectId:\\s*["']${CLASS_PROJECT}["']`);
  const m = re.exec(src);
  if (!m) throw new Error(`firebase-config.js has no block whose projectId is "${CLASS_PROJECT}"`);
  const start = src.lastIndexOf('{', m.index);
  const end = src.indexOf('}', m.index);
  const block = src.slice(start, end);
  const k = /apiKey:\s*["']([^"']+)["']/.exec(block);
  if (!k) throw new Error(`the "${CLASS_PROJECT}" block in firebase-config.js has no apiKey`);
  const a = /appId:\s*["']([^"']+)["']/.exec(block);
  return { projectId: CLASS_PROJECT, apiKey: k[1], appId: a ? a[1] : null };
}

/* ── the list ── */
/* Exported for song-build.mjs upload's wait (2026-12-18): it polls THE SAME list this tool reads (live main's, or the
   test --list-file under --emulator), never a second source. */
export async function loadList(o) {
  if (o.emulator) {
    const dir = mkdtempSync(join(tmpdir(), 'gc-song-list-'));
    try {
      mkdirSync(join(dir, 'app'));
      writeFileSync(join(dir, 'app', 'songfiles.js'), readFileSync(o.listFile));
      return readSongFiles(dir);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  let res;
  try { res = await fetch(LIST_URL, { redirect: 'error' }); } catch (e) { throw new Error(`could not fetch main's song list: ${errText(e)}`); }
  if (!res.ok) throw new Error(`could not fetch main's song list (HTTP ${res.status})`);
  const text = await res.text();
  const dir = mkdtempSync(join(tmpdir(), 'gc-song-list-'));
  try {
    mkdirSync(join(dir, 'app'));
    writeFileSync(join(dir, 'app', 'songfiles.js'), text);
    return readSongFiles(dir);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

export const matchEntry = (list, sha, bytes) => Object.keys(list).find(id => list[id] && list[id].sha256 === sha && list[id].bytes === bytes) || null;
function nearEntry(list, name, bytes) {
  const nm = String(name || '').toLowerCase();
  return Object.keys(list).find(id => list[id] && (String(list[id].file || '').toLowerCase() === nm || list[id].bytes === bytes)) || null;
}
const piecesOf = bytes => Math.ceil(bytes / PIECE);

/* ── Firestore REST ── */
function makeClient(o, cfg) {
  const authHost = o.emulator ? `http://${o.emulator.split(',')[0]}` : null;
  const authBase = o.emulator ? `${authHost}/identitytoolkit.googleapis.com/v1` : 'https://identitytoolkit.googleapis.com/v1';
  const tokenUrl = `${o.emulator ? `${authHost}/securetoken.googleapis.com` : 'https://securetoken.googleapis.com'}/v1/token?key=${encodeURIComponent(cfg.apiKey)}`;
  const fsHost = o.emulator ? `http://${o.emulator.split(',')[1]}` : 'https://firestore.googleapis.com';
  const docsRoot = `projects/${cfg.projectId}/databases/(default)/documents`;
  const base = `${fsHost}/v1/${docsRoot}`;
  const c = { idToken: null, signedAt: 0, uid: null, refreshToken: null, authBase };
  const debug = o.emulator ? '' : (process.env.GC_APPCHECK_DEBUG_TOKEN || '').trim();
  hide(debug);
  let check = null;   // the App Check token: { token, until }
  c.appCheck = async () => {
    if (!debug) return {};
    if (!check || Date.now() >= check.until) {
      let res, body;
      try {
        res = await fetch(`https://firebaseappcheck.googleapis.com/v1/projects/${cfg.projectId}/apps/${cfg.appId}:exchangeDebugToken?key=${encodeURIComponent(cfg.apiKey)}`, {
          redirect: 'error', method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ debug_token: debug }) });
        body = await res.json();
      } catch (e) { throw new AppCheckFailed(`App Check: the debug token could not be exchanged (${errText(e)})`); }
      const ttl = parseFloat(body && body.ttl);
      if (!res.ok || !body || !body.token || !(ttl > 0)) throw new AppCheckFailed(`App Check: the debug token was not accepted (${scrub((body && body.error && body.error.message) || 'HTTP ' + res.status)}). Check GC_APPCHECK_DEBUG_TOKEN and that the uploader's key allows the Firebase App Check API.`);
      hide(body.token);
      /* Renewed five minutes before it ends (half-way, for a very short one). */
      check = { token: body.token, until: Date.now() + (ttl - Math.min(300, ttl / 2)) * 1000 };
    }
    return { 'X-Firebase-AppCheck': check.token };
  };
  c.signIn = async refreshToken => {
    let res, body;
    try {
      res = await fetch(tokenUrl, { redirect: 'error', method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(refreshToken)}` });
      body = await res.json();
    } catch (e) { throw new Error(`sign-in failed: ${errText(e)}`); }
    if (!res.ok || !body.id_token) throw new Error(`sign-in failed: ${scrub((body && body.error && (body.error.message || body.error)) || 'HTTP ' + res.status)}`);
    hide(body.id_token); hide(body.refresh_token);
    let provider;
    try { provider = JSON.parse(Buffer.from(String(body.id_token).split('.')[1], 'base64url').toString('utf8')).firebase.sign_in_provider; } catch { provider = null; }
    if (provider !== 'anonymous') throw new NotAnonymous("this token is not an anonymous account's");
    c.idToken = body.id_token; c.signedAt = Date.now(); c.uid = body.user_id;
    c.refreshToken = body.refresh_token || refreshToken;
  };
  c.fresh = async () => { if (Date.now() - c.signedAt > TOKEN_LIFE_MS) { await c.signIn(c.refreshToken); say('Signed in again (the token was nearly an hour old).'); } };
  const call = async (method, url, body) => {
    const appCheck = await c.appCheck();
    let res;
    try {
      res = await fetch(url, { redirect: 'error', method, headers: { Authorization: `Bearer ${c.idToken}`, ...appCheck, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    } catch (e) { throw new Error(errText(e)); }
    if (res.status === 403) throw new Refused('PERMISSION_DENIED');
    if (res.status === 404 && method === 'GET') return null;
    const text = await res.text();
    if (!res.ok) { let m = text; try { m = JSON.parse(text).error.message; } catch { /* keep the text */ } throw new Error(`Firestore HTTP ${res.status}: ${scrub(String(m)).slice(0, 300)}`); }
    return text ? JSON.parse(text) : {};
  };
  c.get = async path => { await c.fresh(); return call('GET', `${base}/${path}`); };
  c.commit = async (path, fields, transforms) => {
    await c.fresh();
    const write = { update: { name: `${docsRoot}/${path}`, fields } };
    if (transforms) write.updateTransforms = transforms;
    return call('POST', `${base}:commit`, { writes: [write] });
  };
  return c;
}

const int = n => ({ integerValue: String(n) });
const num = n => Number.isInteger(n) ? int(n) : { doubleValue: n };
/* The head as the console writes it (teacherSfHead): the whole doc, no mask, uploadedAt by the server's clock. */
function headFields(entry, state) {
  return {
    file: { stringValue: String(entry.file) }, bytes: int(entry.bytes), sha256: { stringValue: entry.sha256 },
    pieces: int(piecesOf(entry.bytes)), pieceBytes: int(PIECE), durationSec: num(entry.durationSec), state: { stringValue: state } };
}
const UPLOADED_AT = [{ fieldPath: 'uploadedAt', setToServerValue: 'REQUEST_TIME' }];
/* The rules' shape, checked before a byte is sent (the console's teacherSfHead does the same). Returns a sentence or null. */
function headProblem(id, e) {
  if (!SONG_ID_RE.test(id)) return 'its id on the list is not one the database takes';
  if (!e.file || String(e.file).length > 200) return 'its file name on the list is empty or longer than 200 letters';
  if (!Number.isInteger(e.bytes) || e.bytes <= 0 || e.bytes > SONG_BYTES_MAX) return 'its size is over 36,000,000 bytes';
  if (!SHA_RE.test(String(e.sha256))) return 'its SHA-256 on the list is not 64 lower-case hex letters';
  if (!(e.durationSec > 0 && e.durationSec <= SONG_SECONDS_MAX)) return 'its length on the list is not above 0 and at most 30 minutes';
  if (piecesOf(e.bytes) > MAX_PIECES) return 'it needs more than 40 pieces';
  return null;
}
const fv = (doc, k) => { const f = doc && doc.fields && doc.fields[k]; return f ? (f.stringValue ?? f.integerValue ?? f.doubleValue ?? f.bytesValue) : undefined; };
function headMatches(doc, e) {
  return !!doc && fv(doc, 'state') === 'ready' && String(fv(doc, 'bytes')) === String(e.bytes) && fv(doc, 'sha256') === e.sha256 && String(fv(doc, 'pieces')) === String(piecesOf(e.bytes));
}

async function putFile(c, id, entry, buf) {
  const n = piecesOf(buf.length);
  await c.commit(`songFiles/${id}`, headFields(entry, 'uploading'), UPLOADED_AT);
  for (let k = 0; k < n; k++) {
    say(`Uploading ${id}… ${k + 1} of ${n}`);
    const slice = buf.subarray(k * PIECE, Math.min(buf.length, (k + 1) * PIECE));
    await c.commit(`songFiles/${id}/pieces/${k}`, { i: int(k), data: { bytesValue: Buffer.from(slice).toString('base64') } });
  }
  await c.commit(`songFiles/${id}`, headFields(entry, 'ready'), UPLOADED_AT);
}

async function verifyFile(c, id, entry) {
  const n = piecesOf(entry.bytes);
  const head = await c.get(`songFiles/${id}`);
  if (!head) throw new Error(`${id}: the head is not there`);
  if (!headMatches(head, entry)) throw new Error(`${id}: the head does not match the list (state ${fv(head, 'state')})`);
  const parts = [];
  for (let k = 0; k < n; k++) {
    const p = await c.get(`songFiles/${id}/pieces/${k}`);
    if (!p) throw new Error(`${id}: piece ${k} is missing`);
    if (String(fv(p, 'i')) !== String(k)) throw new Error(`${id}: piece ${k} says it is piece ${fv(p, 'i')}`);
    const b = Buffer.from(fv(p, 'data') || '', 'base64');
    const want = k < n - 1 ? PIECE : entry.bytes - PIECE * (n - 1);
    if (b.length !== want) throw new Error(`${id}: piece ${k} is ${b.length} bytes, expected ${want}`);
    parts.push(b);
  }
  const all = Buffer.concat(parts);
  if (all.length !== entry.bytes || createHash('sha256').update(all).digest('hex') !== entry.sha256) throw new Error(`${id}: the stored pieces do not add up to the list's SHA-256`);
  say(`${id} verified: ${n} piece${n === 1 ? '' : 's'}, ${mb(entry.bytes)}`);
}

/* --create-account: an anonymous account (no email, no password); only its refresh token is written, to a new file. */
async function createAccount(o) {
  if (!o.out) { warn('--create-account needs --out <a new file>.'); return 2; }
  if (o.files.length) { warn('--create-account takes no song files.'); return 2; }
  /* Not inside this checkout or any git work tree (review round 3: compare real paths, not strings, so a symlink, another
     checkout or a lower-case drive letter on Windows cannot get round it). The file does not exist yet: its folder does. */
  { const real = q => { try { return realpathSync(q); } catch { return resolve(q); } };
    const norm = q => process.platform === 'win32' ? q.toLowerCase() : q;
    const dir = norm(real(dirname(resolve(o.out)))), repo = norm(real(REPO));
    let up = dir, inGit = false;
    for (;;) { if (existsSync(join(up, '.git'))) { inGit = true; break; } const next = dirname(up); if (next === up) break; up = next; }
    if (dir === repo || dir.startsWith(repo + sep) || inGit) { warn(`Refusing: ${o.out} is inside the repo, which is public. Write the token file somewhere else.`); return 2; } }
  if (existsSync(o.out)) { warn(`Refusing: ${o.out} already exists (this never overwrites a file).`); return 2; }
  let cfg;
  try { cfg = o.emulator ? { projectId: o.project, apiKey: 'emulator-key' } : classProjectForTool(REPO); } catch (e) { warn(errText(e)); return 2; }
  const c = makeClient(o, cfg);
  /* The file is opened (new, mode 600) BEFORE the account is made, so a folder that is missing or not writable stops
     here, with no account left behind whose token was lost (round 4, R4-2). It is removed again if the sign-up fails. */
  let fd;
  try { fd = openSync(o.out, 'wx', 0o600); } catch (e) { warn(`could not create ${o.out}: ${errText(e)}. No account was made.`); return 2; }
  const drop = () => { try { closeSync(fd); } catch {} try { unlinkSync(o.out); } catch {} };
  let res, body;
  try {
    res = await fetch(`${c.authBase}/accounts:signUp?key=${encodeURIComponent(cfg.apiKey)}`, {
      redirect: 'error', method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true }) });
    body = await res.json();
  } catch (e) { drop(); warn(`account creation failed: ${errText(e)}`); return 1; }
  if (!res.ok || !body.refreshToken || !body.localId) { drop(); warn(`account creation failed (HTTP ${res.status}): ${scrub((body && body.error && body.error.message) || '')}${body && body.error && Array.isArray(body.error.details) ? ' ' + scrub(JSON.stringify(body.error.details.map(d => d.reason || d.metadata || d['@type']))) : ''} (is Anonymous sign-in on in the console, and does the web key allow calls from outside the site?)`); return 1; }
  hide(body.refreshToken); hide(body.idToken);
  try { writeSync(fd, body.refreshToken + '\n'); closeSync(fd); }
  catch (e) { try { closeSync(fd); } catch {} warn(`could not write ${o.out}: ${errText(e)}; the account exists (uid ${body.localId}) but its token was not saved`); return 1; }
  say(`Made the anonymous song uploader account: uid ${body.localId}.`);
  say(`Its refresh token is in ${o.out} (one line, mode 600).`);
  say(`Put this file's one line into the cloud environment variable GC_SONG_UPLOADER_TOKEN, then delete the file. The rules must name uid ${body.localId} in isSongUploader().`);
  return 0;
}

/* ── main ── */
async function main() {
  let o;
  try { o = parseArgs(process.argv.slice(2)); } catch (e) { warn(`${errText(e)}. Usage: node tools/song-upload.mjs <file>... [--dry-run] [--force] [--no-verify]`); return 2; }
  if (o.listFile && !o.emulator) { warn('--list-file is only for testing, together with --emulator.'); return 2; }
  if (o.project && !o.emulator) { warn('--project is only for testing, together with --emulator.'); return 2; }
  if (o.emulator) {
    const m = /^([^,\s:]+):(\d+),([^,\s:]+):(\d+)$/.exec(o.emulator);
    if (!m || !o.project || (!o.listFile && !o.createAccount)) { warn(`--emulator <authHost:port>,<firestoreHost:port> needs --project <id>${o.createAccount ? '' : ' and --list-file <path>'}.`); return 2; }
    const local = h => h === '127.0.0.1' || h === 'localhost';
    if (!local(m[1]) || !local(m[3])) { warn('--emulator accepts only the hosts 127.0.0.1 or localhost (both parts).'); return 2; }
  }
  if (o.createAccount) return createAccount(o);
  if (o.out) { warn('--out is only for --create-account.'); return 2; }
  if (!o.files.length) { warn('Give at least one file. Usage: node tools/song-upload.mjs <file>... [--dry-run] [--force] [--no-verify]'); return 2; }

  let list, cfg;
  try { list = await loadList(o); } catch (e) { warn(errText(e)); return 1; }
  /* A dry run never signs in, so it needs neither variable (review round 3). */
  try { cfg = o.emulator ? { projectId: o.project, apiKey: 'emulator-key' } : o.dry ? readClassProject(REPO) : classProjectForTool(REPO); } catch (e) { warn(errText(e)); return 2; }
  say(`The list has ${Object.keys(list).length} entries (${o.emulator ? 'test list' : "main's SONG_FILES"}); project ${cfg.projectId}.`);

  let uploaded = 0, skipped = 0, refused = 0, failed = 0;
  const tally = () => `${uploaded} uploaded, ${skipped} skipped, ${refused} refused, ${failed} failed`;
  const plan = [];
  const seen = new Set();
  for (const file of o.files) {
    let st;
    try { st = statSync(file); if (!st.isFile()) throw new Error('not a file'); } catch (e) { warn(`${file}: cannot be read (${errText(e)}); nothing uploaded`); refused++; continue; }
    if (!(st.size > 0)) { warn(`${basename(file)}: the file is empty; nothing uploaded`); refused++; continue; }
    if (st.size > SONG_BYTES_MAX) { warn(`${basename(file)}: ${st.size.toLocaleString('en-US')} bytes; the most a song file may be is 36,000,000; nothing uploaded`); refused++; continue; }
    const buf = readFileSync(file);
    const sha = createHash('sha256').update(buf).digest('hex');
    const id = matchEntry(list, sha, buf.length);
    if (!id) {
      const near = nearEntry(list, basename(file), buf.length);
      warn(`${basename(file)} is not on main's SONG_FILES list (SHA-256 ${sha.slice(0, 12)}…, ${buf.length.toLocaleString('en-US')} bytes); nothing uploaded${near ? ` (the list has ${near} under this name or size, but this is not that file)` : ''}`);
      refused++; continue;
    }
    if (seen.has(id)) { warn(`${basename(file)} is the same song as an earlier file in this run (${id}); refused`); refused++; continue; }
    seen.add(id);
    const entry = list[id];
    const bad = headProblem(id, entry);
    if (bad) { warn(`${id} was not uploaded: ${bad}`); refused++; continue; }
    plan.push({ id, entry, buf });
  }

  if (o.dry) {
    for (const p of plan) say(`Would upload ${p.id}: ${piecesOf(p.buf.length)} piece${piecesOf(p.buf.length) === 1 ? '' : 's'}, ${mb(p.buf.length)} (as ${p.entry.file}${isSheetName(p.entry.file) ? ', a chord sheet' : ''}).`);
    say(`dry run: ${plan.length} would be uploaded, 0 skipped, ${refused} refused, 0 failed`);
    return refused ? 1 : 0;
  }
  if (!plan.length) { say(tally()); return refused ? 1 : 0; }

  /* The emulator never gets the real token: it reads GC_SONG_UPLOADER_TEST_TOKEN instead (review R2-5). */
  const tokenVar = o.emulator ? 'GC_SONG_UPLOADER_TEST_TOKEN' : 'GC_SONG_UPLOADER_TOKEN';
  const token = (process.env[tokenVar] || '').trim();
  if (!token) { warn(`Set the environment variable ${tokenVar} (the song uploader account's refresh token${o.emulator ? ', an emulator account\'s for a test' : '; the cloud environment holds it'}).`); return 2; }
  hide(token);

  const c = makeClient(o, cfg);
  let code = 0;
  try {
    await c.signIn(token);
    say(`Signed in (an anonymous account, uid ${c.uid}).`);
    await c.appCheck();   // a bad debug token is one error here, not one per file
    for (const { id, entry, buf } of plan) {
      let head;
      try { head = await c.get(`songFiles/${id}`); }
      catch (e) { if (e instanceof Refused) throw e; warn(`${id}: could not read the store (${errText(e)}); nothing uploaded`); refused++; continue; }
      if (!o.force && headMatches(head, entry)) {
        if (!o.verify) { say(`${id} is already uploaded and its head matches; skipped (not read back: --no-verify)`); skipped++; continue; }
        try { await verifyFile(c, id, entry); say(`${id} is already uploaded and verified; skipped`); skipped++; continue; }
        catch (e) { if (e instanceof Refused) throw e; warn(`${errText(e)}. The stored copy is not good; uploading it again.`); }
      }
      try { await putFile(c, id, entry, buf); }
      catch (e) {
        if (e instanceof Refused) throw e;
        warn(`${id} failed: ${errText(e)}`);
        warn(`${id} is NOT ready (it stays 'uploading', which the site refuses to play). Run the tool again.`);
        failed++; code = 1; break;
      }
      if (o.verify) {
        try { await verifyFile(c, id, entry); }
        catch (e) { if (e instanceof Refused) throw e; warn(`${errText(e)}. Run the tool again.`); failed++; code = 1; continue; }
      } else say(`${id} uploaded (not read back: --no-verify).`);
      uploaded++;
    }
  } catch (e) {
    if (e instanceof Refused && !(e instanceof AppCheckFailed)) warn('Firestore refused (PERMISSION_DENIED). Are the rules with isSongUploader() pasted, and is this the account whose UID they name?');
    else warn(errText(e));
    failed++; code = 1;
  }
  say(tally());
  return code || (refused ? 1 : 0);
}

const launched = () => { try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } };
if (process.argv[1] && launched()) {
  main().then(c => { process.exitCode = c; }, e => { warn(errText(e)); process.exitCode = 1; });
}
