#!/usr/bin/env node
/* tools/song-build/upload-loop.mjs — runs `song-build.mjs upload` end to end WITHOUT the real project (work order
   "make the song builder's upload step one reliable step", Part 1, 2026-12-18). No Firebase emulator: a small stub HTTP
   server on 127.0.0.1 answers the exact REST calls song-upload.mjs makes (the refresh-token exchange, GET of a document,
   documents:commit) and keeps the documents in memory, so the loop runs offline in well under a minute. song-upload.mjs
   is pointed at it through its own testing flags (--emulator, --project, --list-file), which refuse any host but
   127.0.0.1 / localhost and read GC_SONG_UPLOADER_TEST_TOKEN, never the real token.

   The real token never reaches this loop: every child gets DECOY values in GC_SONG_UPLOADER_TOKEN and
   GC_SONG_UPLOADER_API_KEY (the real ones are never read), and the stub counts any request that carries a decoy.
   Not in checks.mjs (it spawns processes and takes ~30 s). Run it after a change to tools/song-upload.mjs or the
   `upload` part of tools/song-build.mjs.

   Cases: fresh upload; re-run skips; a half-written upload (head 'uploading') is finished; a part-way failure then a
   re-run; a file not on the list is refused and nothing is written; the list-wait times out cleanly; the list-wait
   succeeds when the entries land a moment after the call; no token -> a zip and exit 3.
   Usage: node tools/song-build/upload-loop.mjs   (exit 0 when every case passes) */
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const sha = (b) => createHash('sha256').update(b).digest('hex');
const DECOY_TOKEN = 'DECOY-REAL-TOKEN-never-sent-0123456789', DECOY_KEY = 'DECOY-REAL-KEY-never-sent-0123456789';

/* ── the stub: documents in memory, a log of every request ── */
function startStub() {
  const S = { docs: new Map(), writes: [], requests: 0, leaks: 0, unexpected: [], failPieceCommitsAfter: null, pieceCommits: 0 };
  const jwt = (o) => ['eyJhbGciOiJub25lIn0', Buffer.from(JSON.stringify(o)).toString('base64url'), 'sig'].join('.');
  S.server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', d => chunks.push(d));
    req.on('end', () => {
      S.requests++;
      const body = Buffer.concat(chunks).toString('utf8');
      if (body.includes(DECOY_TOKEN) || body.includes(DECOY_KEY) || req.url.includes(DECOY_KEY) || String(req.headers.authorization || '').includes('DECOY')) S.leaks++;
      const send = (code, o) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
      const url = new URL(req.url, 'http://x');
      if (req.method === 'POST' && url.pathname === '/securetoken.googleapis.com/v1/token')
        return send(200, { id_token: jwt({ firebase: { sign_in_provider: 'anonymous' }, user_id: 'stub-uploader' }), refresh_token: 'stub-refresh', user_id: 'stub-uploader' });
      const m = /^\/v1\/projects\/([^/]+)\/databases\/\(default\)\/documents(?::commit|\/(.+))?$/.exec(decodeURIComponent(url.pathname));
      if (!m || !/^Bearer /.test(req.headers.authorization || '')) { S.unexpected.push(`${req.method} ${url.pathname}`); return send(400, { error: { message: 'stub: unexpected call' } }); }
      if (req.method === 'GET' && m[2]) { const d = S.docs.get(m[2]); return d ? send(200, { name: m[2], fields: d }) : send(404, {}); }
      if (req.method === 'POST' && url.pathname.endsWith(':commit')) {
        const w = JSON.parse(body).writes[0], path = w.update.name.split('/documents/')[1];
        const isPiece = /\/pieces\/\d+$/.test(path);
        if (isPiece) { S.pieceCommits++; if (S.failPieceCommitsAfter != null && S.pieceCommits > S.failPieceCommitsAfter) return send(500, { error: { message: 'stub: injected failure' } }); }
        S.docs.set(path, w.update.fields);
        S.writes.push(isPiece ? `${path.split('/')[1]}:piece${path.split('/').pop()}` : `${path.split('/')[1]}:head-${w.update.fields.state.stringValue}`);
        return send(200, { writeResults: [{}] });
      }
      S.unexpected.push(`${req.method} ${url.pathname}`); return send(400, { error: { message: 'stub: unexpected call' } });
    });
  });
  return new Promise(r => S.server.listen(0, '127.0.0.1', () => { S.port = S.server.address().port; r(S); }));
}

/* ── a made-up song: a 3-piece "mp3" and a 1-piece "pdf" (the upload only cares about bytes and the list) ── */
const AUDIO = Buffer.concat([Buffer.from('ID3'), randomBytes(1_900_000)]);   // 2 pieces + a bit = 3 pieces of 900,000
const SHEET = Buffer.concat([Buffer.from('%PDF-1.4\n'), randomBytes(5000)]);
const ENT = [
  { id: 'loop-song-backing-e-100bpm-440hz-full', file: 'loop-song-backing-e-100bpm-440hz-full.mp3', data: AUDIO, durationSec: 190 },
  { id: 'loop-song-lyrics', file: 'loop-song-lyrics.pdf', data: SHEET, durationSec: 1 }];
const listText = (ents) => `/* SONG_FILES:BEGIN (made up for upload-loop.mjs) */\nconst SONG_FILES = {\n${ents.map(e => `  ${JSON.stringify(e.id)}: ${JSON.stringify({ file: e.file, bytes: e.data.length, sha256: sha(e.data), durationSec: e.durationSec })}`).join(',\n')}\n};\n/* SONG_FILES:END */\n`;

function scratch(listEnts) {
  const dir = mkdtempSync(join(tmpdir(), 'gc-upload-loop-')), priv = join(dir, 'private');
  mkdirSync(priv);
  for (const e of ENT) writeFileSync(join(priv, e.file), e.data);
  writeFileSync(join(dir, 'songfiles.js'), listText(listEnts));
  writeFileSync(join(dir, 'apply.json'), JSON.stringify({ id: 'ca-loop', slug: 'loop-song', trial: false, checksExit: 0, loopExit: 0,
    files: ENT.map(e => ({ id: e.id, file: e.file, path: join(priv, e.file), sha256: sha(e.data), bytes: e.data.length })) }));
  return dir;
}
function runUpload(S, dir, extra = [], { token = true } = {}) {
  const env = { ...process.env, GC_SONG_UPLOADER_TOKEN: DECOY_TOKEN, GC_SONG_UPLOADER_API_KEY: DECOY_KEY };
  delete env.GC_SONG_UPLOADER_TEST_TOKEN;
  if (token) env.GC_SONG_UPLOADER_TEST_TOKEN = 'loop-test-token-123456';
  const hp = `127.0.0.1:${S.port}`;
  return new Promise(res => {
    const c = spawn(process.execPath, [join(ROOT, 'tools/song-build.mjs'), 'upload', dir, '--emulator', `${hp},${hp}`, '--project', 'loop-project', '--list-file', join(dir, 'songfiles.js'), ...extra], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    c.stdout.on('data', d => { out += d; }); c.stderr.on('data', d => { out += d; });
    const kill = setTimeout(() => c.kill('SIGKILL'), 60000);
    c.on('close', code => { clearTimeout(kill); res({ status: code, out }); });
  });
}
const upJson = (dir) => JSON.parse(readFileSync(join(dir, 'upload.json'), 'utf8'));
const storedSha = (S, id) => { const n = Number(S.docs.get(`songFiles/${id}`).pieces.integerValue); return sha(Buffer.concat(Array.from({ length: n }, (_, k) => Buffer.from(S.docs.get(`songFiles/${id}/pieces/${k}`).data.bytesValue, 'base64')))); };

const results = [];
async function kase(name, fn) {
  const S = await startStub();
  const t0 = Date.now(), bad = [];
  const expect = (cond, why) => { if (!cond) bad.push(why); };
  try { await fn(S, expect); expect(S.leaks === 0, `${S.leaks} request(s) carried the decoy "real" token or key`); expect(!S.unexpected.length, `unexpected calls: ${S.unexpected.join(', ')}`); }
  catch (e) { bad.push('threw: ' + (e && e.stack || e)); }
  S.server.close();
  results.push(!bad.length);
  console.log(`${bad.length ? '✗' : '✓'} ${name} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  for (const b of bad) console.log('    ✗ ' + b);
}
const ORDER = (id, n) => [`${id}:head-uploading`, ...Array.from({ length: n }, (_, k) => `${id}:piece${k}`), `${id}:head-ready`];
const [AID, SID] = [ENT[0].id, ENT[1].id];

await kase('fresh upload: head uploading, pieces in order, head ready, read back', async (S, expect) => {
  const dir = scratch(ENT);
  const r = await runUpload(S, dir, ['--poll-secs', '0.2']);
  expect(r.status === 0, `exit ${r.status}: ${r.out.slice(-400)}`);
  expect(JSON.stringify(S.writes) === JSON.stringify([...ORDER(AID, 3), ...ORDER(SID, 1)]), `write order was ${S.writes.join(' ')}`);
  expect(storedSha(S, AID) === sha(AUDIO) && storedSha(S, SID) === sha(SHEET), 'the stored pieces do not add up to the files');
  const u = upJson(dir);
  expect(u.ok === true && u.files.length === 2 && u.files.every(f => f.status === 'uploaded') && u.main === 'test' && u.at, `upload.json: ${JSON.stringify(u)}`);
  expect(/2 uploaded, 0 already there/.test(r.out), 'summary line missing');
});

await kase('re-run skips: already there, verified, nothing written', async (S, expect) => {
  const dir = scratch(ENT);
  await runUpload(S, dir, ['--poll-secs', '0.2']);
  const n = S.writes.length; S.writes.length = 0;
  const r = await runUpload(S, dir, ['--poll-secs', '0.2']);
  expect(r.status === 0, `exit ${r.status}: ${r.out.slice(-400)}`);
  expect(S.writes.length === 0 && n === 8, `${S.writes.length} writes on the re-run (first run wrote ${n})`);
  const u = upJson(dir);
  expect(u.ok && u.files.every(f => f.status === 'already there, verified'), `upload.json: ${JSON.stringify(u.files)}`);
});

await kase("a half-written upload (head 'uploading', one piece) is finished", async (S, expect) => {
  const dir = scratch(ENT);
  const e = ENT[0], b = (n) => ({ integerValue: String(n) });
  S.docs.set(`songFiles/${AID}`, { file: { stringValue: e.file }, bytes: b(e.data.length), sha256: { stringValue: sha(e.data) }, pieces: b(3), pieceBytes: b(900000), durationSec: b(190), state: { stringValue: 'uploading' } });
  S.docs.set(`songFiles/${AID}/pieces/0`, { i: b(0), data: { bytesValue: e.data.subarray(0, 900000).toString('base64') } });
  const r = await runUpload(S, dir, ['--poll-secs', '0.2']);
  expect(r.status === 0, `exit ${r.status}: ${r.out.slice(-400)}`);
  expect(S.writes.slice(0, 5).join(' ') === ORDER(AID, 3).join(' '), `the finish began ${S.writes.slice(0, 5).join(' ')}`);
  expect(storedSha(S, AID) === sha(AUDIO) && S.docs.get(`songFiles/${AID}`).state.stringValue === 'ready', 'the file is not whole and ready');
  expect(upJson(dir).files[0].status === 'uploaded', 'upload.json should say uploaded');
});

await kase('a failure part-way (stub 500 on piece 2), then a re-run finishes the job', async (S, expect) => {
  const dir = scratch(ENT);
  S.failPieceCommitsAfter = 1;
  const r1 = await runUpload(S, dir, ['--poll-secs', '0.2']);
  expect(r1.status === 1, `first run exit ${r1.status}, wanted 1`);
  expect(S.docs.get(`songFiles/${AID}`).state.stringValue === 'uploading', "the head should stay 'uploading' after the failure");
  expect(upJson(dir).ok === false, 'upload.json should say ok: false after the failure');
  S.failPieceCommitsAfter = null;
  const r2 = await runUpload(S, dir, ['--poll-secs', '0.2']);
  expect(r2.status === 0, `re-run exit ${r2.status}: ${r2.out.slice(-400)}`);
  expect(storedSha(S, AID) === sha(AUDIO) && storedSha(S, SID) === sha(SHEET) && S.docs.get(`songFiles/${AID}`).state.stringValue === 'ready', 'files are not whole and ready after the re-run');
  expect(upJson(dir).ok === true, 'upload.json should say ok after the re-run');
});

await kase('a file not on the list is refused and nothing is written', async (S, expect) => {
  const dir = scratch([ENT[0]]);   // the sheet is not on the list
  const r = await runUpload(S, dir, ['--no-wait']);
  expect(r.status === 1, `exit ${r.status}, wanted 1`);
  expect(/not on main's SONG_FILES list/.test(r.out), `no refusal sentence: ${r.out.slice(-300)}`);
  expect(S.writes.length === 0 && S.docs.size === 0, `${S.writes.length} writes`);
});

await kase('the list-wait times out cleanly (exit 1, plain sentence, nothing contacted or written)', async (S, expect) => {
  const dir = scratch([ENT[0]]);
  const t0 = Date.now();
  const r = await runUpload(S, dir, ['--wait-secs', '1', '--poll-secs', '0.3']);
  expect(r.status === 1, `exit ${r.status}, wanted 1`);
  expect(/still not on the list song-upload reads after/.test(r.out) && r.out.includes(ENT[1].file) && /nothing was written/.test(r.out), `sentence: ${r.out.slice(-400)}`);
  expect(/waiting for the list on main: 1 of 2/.test(r.out), 'no waiting line');
  expect(S.requests === 0, `${S.requests} request(s) reached the store while waiting`);
  expect(Date.now() - t0 < 15000, 'took too long');
});

await kase('the list-wait succeeds when the entries land a moment after the call', async (S, expect) => {
  const dir = scratch([ENT[0]]);
  setTimeout(() => writeFileSync(join(dir, 'songfiles.js'), listText(ENT)), 1200);
  const r = await runUpload(S, dir, ['--wait-secs', '20', '--poll-secs', '0.4']);
  expect(r.status === 0, `exit ${r.status}: ${r.out.slice(-400)}`);
  expect(/waiting for the list on main/.test(r.out) && /has every file now/.test(r.out), 'it did not wait, then go');
  expect(upJson(dir).files.every(f => f.status === 'uploaded'), 'both should be uploaded');
});

await kase('no token: a zip of the private files (bytes intact) and exit 3, nothing sent', async (S, expect) => {
  const dir = scratch(ENT), zdir = join(dir, 'zipped');
  const r = await runUpload(S, dir, ['--zip-to', zdir], { token: false });
  expect(r.status === 3, `exit ${r.status}, wanted 3: ${r.out.slice(-300)}`);
  expect(/ASK JONATHAN/.test(r.out) && /Manage → Song files → Upload each file, and press Verify/.test(r.out), 'the two-line ask is missing');
  expect(S.requests === 0, `${S.requests} request(s) reached the store`);
  const zip = join(zdir, 'loop-song-files.zip');
  expect(existsSync(zip), 'no zip');
  if (existsSync(zip)) {
    const t = spawnSync('python3', ['-I', '-c', 'import sys,zipfile,hashlib;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(" ".join(sorted(n+":"+hashlib.sha256(z.read(n)).hexdigest() for n in z.namelist())))', zip], { encoding: 'utf8' });
    const want = ENT.map(e => `${e.file}:${sha(e.data)}`).sort().join(' ');
    expect(t.status === 0 && t.stdout.trim() === want, `zip contents differ from the private files: ${t.stderr.slice(-200)}`);
  }
  expect(upJson(dir).needsJonathan === true, 'upload.json should say needsJonathan');
});

const pass = results.filter(Boolean).length;
console.log(`\nupload-loop: ${pass} of ${results.length} cases pass`);
process.exit(pass === results.length ? 0 : 1);
