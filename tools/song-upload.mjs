#!/usr/bin/env node
/* song-upload.mjs — uploads private song files (an .mp3, or a chord sheet .pdf) into the site's SONG FILES store
   from the command line, the way the teacher console's Manage → "Song files" → Upload does (2026-12-10, Jonathan:
   "let's make an upload helper"). The design of the store is in app/songfiles.js and the SONG FILES block of
   firestore.rules; the console's upload is teacherSfPutFile() in teacher-songfiles.js, whose write order this tool
   copies exactly.

     node tools/song-upload.mjs <file> [<file>...] [--dry-run] [--force] [--no-verify]
       --dry-run    steps 1-4 only: say what would be uploaded (id, pieces, MB). No sign-in, no network to Firebase.
       --force      upload a file even when the store already has that song, matching.
       --no-verify  skip the read-back after each upload.
     testing only (all three together; the real project is never touched):
       --emulator <authHost:port>,<firestoreHost:port> --project <id> --list-file <path to a songfiles.js>

   WHO IT SIGNS IN AS. A dedicated Firebase Email/Password account, "the song uploader", made by Jonathan in the
   Firebase console. Its address and password come ONLY from two environment variables:
     GC_SONG_UPLOADER_EMAIL     GC_SONG_UPLOADER_PASSWORD
   They live in the cloud environment's variables (Project settings → Cloud environment) and never in this repo.
   The password is never taken on the command line, never written to disk, and never printed: every message passes
   through scrub(), which hides the password, the tokens and anything shaped like a token. The tool refuses an
   address ending in @seq.org: the uploader must not be a school account.

   WHAT THAT ACCOUNT CAN AND CANNOT DO. See isSongUploader() and the SONG FILES block in firestore.rules: it reads
   songFiles heads and pieces, and creates or updates them in exactly the teacher's shape. It cannot delete
   anything, so this tool never deletes: a shorter re-upload leaves the old, longer upload's extra pieces behind,
   which is harmless (the site reads only pieces 0 … pieces-1). It cannot touch songFilesUsage (the students'
   download counter, so the read-back does not either), built songs, drafts or any other path.
   KILL SWITCH: Firebase console → Authentication → Users → that account → Disable account.

   WHAT IT UPLOADS. Only a file that is on the site's list as it stands LIVE on main (SONG_FILES in
   app/songfiles.js, fetched from GitHub; this checkout's copy is never used), matched by SHA-256 AND size, as the
   console does. So the entry goes live on main first, then the upload. A file that is not on that list is refused
   and nothing is written. The id, the stored file name and the length come from the list entry, not from the local
   file. The project, and its public web key, are read from firebase-config.js.

   ORDER OF WRITES (per file): the head 'uploading'; the pieces 0 … n-1 in order (900,000 bytes each, one commit
   each); the head 'ready'. A failure part-way leaves the head 'uploading', which the site refuses to play: run the
   tool again. Then the read-back: the head, every piece, the joined bytes' SHA-256 against the list.

   Exit 0: every file uploaded and verified, or skipped as already there and matching. 1: any file refused or
   failed (or Firestore refused). 2: usage or credential errors. Node 18+, no packages. */
import { createHash } from 'node:crypto';
import { readFileSync, statSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname, resolve, basename } from 'node:path';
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
const mb = n => (n / 1e6).toFixed(1) + ' MB';

/* ── arguments ── */
export function parseArgs(argv) {
  const o = { files: [], dry: false, force: false, verify: true, emulator: null, project: null, listFile: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const val = () => { if (i + 1 >= argv.length) throw new Error(`${a} needs a value`); return argv[++i]; };
    if (a === '--dry-run') o.dry = true;
    else if (a === '--force') o.force = true;
    else if (a === '--no-verify') o.verify = false;
    else if (a === '--emulator') o.emulator = val();
    else if (a === '--project') o.project = val();
    else if (a === '--list-file') o.listFile = val();
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else o.files.push(a);
  }
  return o;
}

/* The class project's id and web key, from firebase-config.js (the block whose projectId is the class's). */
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
  return { projectId: CLASS_PROJECT, apiKey: k[1] };
}

/* ── the list ── */
async function loadList(o) {
  if (o.emulator) {
    const dir = mkdtempSync(join(tmpdir(), 'gc-song-list-'));
    try {
      mkdirSync(join(dir, 'app'));
      writeFileSync(join(dir, 'app', 'songfiles.js'), readFileSync(o.listFile));
      return readSongFiles(dir);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  let res;
  try { res = await fetch(LIST_URL); } catch (e) { throw new Error(`could not fetch main's song list: ${errText(e)}`); }
  if (!res.ok) throw new Error(`could not fetch main's song list (HTTP ${res.status})`);
  const text = await res.text();
  const dir = mkdtempSync(join(tmpdir(), 'gc-song-list-'));
  try {
    mkdirSync(join(dir, 'app'));
    writeFileSync(join(dir, 'app', 'songfiles.js'), text);
    return readSongFiles(dir);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

const matchEntry = (list, sha, bytes) => Object.keys(list).find(id => list[id] && list[id].sha256 === sha && list[id].bytes === bytes) || null;
function nearEntry(list, name, bytes) {
  const nm = String(name || '').toLowerCase();
  return Object.keys(list).find(id => list[id] && (String(list[id].file || '').toLowerCase() === nm || list[id].bytes === bytes)) || null;
}
const piecesOf = bytes => Math.ceil(bytes / PIECE);

/* ── Firestore REST ── */
function makeClient(o, cfg) {
  const authBase = o.emulator ? `http://${o.emulator.split(',')[0]}/identitytoolkit.googleapis.com/v1` : 'https://identitytoolkit.googleapis.com/v1';
  const fsHost = o.emulator ? `http://${o.emulator.split(',')[1]}` : 'https://firestore.googleapis.com';
  const docsRoot = `projects/${cfg.projectId}/databases/(default)/documents`;
  const base = `${fsHost}/v1/${docsRoot}`;
  const c = { idToken: null, signedAt: 0, uid: null };
  c.signIn = async (email, password) => {
    let res, body;
    try {
      res = await fetch(`${authBase}/accounts:signInWithPassword?key=${encodeURIComponent(cfg.apiKey)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }) });
      body = await res.json();
    } catch (e) { throw new Error(`sign-in failed: ${errText(e)}`); }
    if (!res.ok || !body.idToken) throw new Error(`sign-in failed: ${scrub((body && body.error && body.error.message) || 'HTTP ' + res.status)}`);
    hide(body.idToken); hide(body.refreshToken);
    c.idToken = body.idToken; c.signedAt = Date.now(); c.uid = body.localId;
    c.creds = { email, password };
  };
  c.fresh = async () => { if (Date.now() - c.signedAt > TOKEN_LIFE_MS) { await c.signIn(c.creds.email, c.creds.password); say('Signed in again (the token was nearly an hour old).'); } };
  const call = async (method, url, body) => {
    let res;
    try {
      res = await fetch(url, { method, headers: { Authorization: `Bearer ${c.idToken}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    } catch (e) { throw new Error(errText(e)); }
    if (res.status === 403) throw new Refused('PERMISSION_DENIED');
    if (res.status === 404 && method === 'GET') return null;
    const text = await res.text();
    if (!res.ok) { let m = text; try { m = JSON.parse(text).error.message; } catch { /* keep the text */ } throw new Error(`Firestore HTTP ${res.status}: ${scrub(String(m).slice(0, 300))}`); }
    return text ? JSON.parse(text) : {};
  };
  c.get = path => call('GET', `${base}/${path}`);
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

/* ── main ── */
async function main() {
  let o;
  try { o = parseArgs(process.argv.slice(2)); } catch (e) { warn(`${errText(e)}. Usage: node tools/song-upload.mjs <file>... [--dry-run] [--force] [--no-verify]`); return 2; }
  const email = process.env.GC_SONG_UPLOADER_EMAIL, password = process.env.GC_SONG_UPLOADER_PASSWORD;
  if (!email || !password) { warn('Set the environment variables GC_SONG_UPLOADER_EMAIL and GC_SONG_UPLOADER_PASSWORD (the cloud environment holds them).'); return 2; }
  hide(password);
  if (/@seq\.org$/i.test(email.trim())) { warn('Refusing: the song uploader must not be a school (@seq.org) account.'); return 2; }
  if (o.listFile && !o.emulator) { warn('--list-file is only for testing, together with --emulator.'); return 2; }
  if (o.project && !o.emulator) { warn('--project is only for testing, together with --emulator.'); return 2; }
  if (o.emulator && (!/^[^,\s]+:\d+,[^,\s]+:\d+$/.test(o.emulator) || !o.project || !o.listFile)) { warn('--emulator <authHost:port>,<firestoreHost:port> needs --project <id> and --list-file <path>.'); return 2; }
  if (!o.files.length) { warn('Give at least one file. Usage: node tools/song-upload.mjs <file>... [--dry-run] [--force] [--no-verify]'); return 2; }

  let list, cfg;
  try { list = await loadList(o); } catch (e) { warn(errText(e)); return 1; }
  try { cfg = o.emulator ? { projectId: o.project, apiKey: 'emulator-key' } : readClassProject(REPO); } catch (e) { warn(errText(e)); return 1; }
  say(`The list has ${Object.keys(list).length} entries (${o.emulator ? 'test list' : "main's SONG_FILES"}); project ${cfg.projectId}.`);

  let uploaded = 0, skipped = 0, refused = 0;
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
    say(`dry run: ${plan.length} would be uploaded, 0 skipped, ${refused} refused`);
    return refused ? 1 : 0;
  }
  if (!plan.length) { say(`0 uploaded, 0 skipped, ${refused} refused`); return refused ? 1 : 0; }

  const c = makeClient(o, cfg);
  let code = 0;
  try {
    await c.signIn(email, password);
    say(`Signed in as the song uploader (uid ${c.uid}).`);
    for (const { id, entry, buf } of plan) {
      let head;
      try { head = await c.get(`songFiles/${id}`); }
      catch (e) { if (e instanceof Refused) throw e; warn(`${id}: could not read the store (${errText(e)}); nothing uploaded`); refused++; continue; }
      if (!o.force && headMatches(head, entry)) { say(`${id} is already uploaded and matches; skipped`); skipped++; continue; }
      try { await putFile(c, id, entry, buf); }
      catch (e) {
        if (e instanceof Refused) throw e;
        warn(`${id} failed: ${errText(e)}`);
        warn(`${id} is NOT ready (it stays 'uploading', which the site refuses to play). Run the tool again.`);
        refused++; code = 1; break;
      }
      if (o.verify) {
        try { await verifyFile(c, id, entry); }
        catch (e) { if (e instanceof Refused) throw e; warn(`${errText(e)}. Run the tool again.`); refused++; continue; }
      } else say(`${id} uploaded (not read back: --no-verify).`);
      uploaded++;
    }
  } catch (e) {
    if (e instanceof Refused) warn('Firestore refused (PERMISSION_DENIED). Are the rules with isSongUploader() pasted, and is this the account whose UID they name?');
    else warn(errText(e));
    code = 1;
  }
  say(`${uploaded} uploaded, ${skipped} skipped, ${refused} refused`);
  return code || (refused ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().then(c => { process.exitCode = c; }, e => { warn(errText(e)); process.exitCode = 1; });
}
