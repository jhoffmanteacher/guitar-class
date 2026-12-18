#!/usr/bin/env node
/* ════════════════════════════════════════════════════════════════════
   Land a site branch on main in one command (2026-12-18).

   WHY: every hand-made rebase + full re-check cost a Claude session many turns of reading git output, and those
   turns burn Jonathan's 5-hour usage limit. This does CLAUDE.md "Start here" step 8 as code and prints only what
   a person needs: problems, and one LANDED line at the end.

   USAGE (from the branch's checkout, tree clean, every change committed):
     node tools/land.mjs              fetch, rebase onto origin/main, checks, fast-forward main, wait for the deploy
     node tools/land.mjs --dry-run    everything except the push (the rebase stays in your checkout)
     node tools/land.mjs --no-live    push, but do not wait for checks.mjs --live
     node tools/land.mjs --full       run the full checks even for a docs-only branch, and the link check

   WHAT IT DOES, in order. It stops at the first problem, prints why, and changes nothing on GitHub.
     1. Refuses to start on main, with uncommitted changes, or with nothing to land.
     2. git fetch origin main; rebase onto it (skipped when already on top). The conflicts CLAUDE.md step 8 lets a
        session settle by itself are settled here, the same way:
          - sw.js, a hunk that is only the CACHE_VERSION line or inside the AUDIO_HASHES block: main's side is
            kept (step 4 rewrites both anyway);
          - CHANGELOG.md or WORKFLOW.md, where both sides only ADDED lines at the same spot: both kept whole,
            the branch's on top, a blank line between.
        Any other conflict: git rebase --abort, and it prints each clashing file with main's last commit on it.
        The branch is then exactly as before. That one goes to Jonathan (CLAUDE.md step 8).
     3. A danger-zone file in a commit labelled "Review: Fast" (tools/review-labels.mjs, checks 1dw): stop.
     4. The checks, chosen from the files the branch changed (git diff origin/main...HEAD):
          - only Markdown files that no check reads → no checks.mjs run (git's pre-push hook still runs its floor);
          - anything else → node tools/checks.mjs --skip-links (prints only problems under Claude). The link
            check runs too when an added line holds a YouTube or Google Docs link, or with --full;
          - plus the Node proofs which-loop.md names for those files (LOOPS below), a few seconds each.
        Browser loops (smoke, playalong-loop, slow-load, update-reload) are left to GitHub's browser.yml after the
        push, as CLAUDE.md "Fast" allows; it names the ones that will matter.
        If checks.mjs rewrote sw.js (CACHE_VERSION, AUDIO_HASHES) it is committed as one more commit.
     5. git push origin HEAD:main. Never forced: if main moved again meanwhile, it goes back to 2 (twice at most).
     6. Prints  LANDED main <hash> (<n> commits)  and each subject, then waits up to 6 minutes for the deploy
        (node tools/checks.mjs --live every 30 s).

   It never force-pushes, never makes a merge commit, never pushes the branch itself (after a rebase the branch on
   GitHub is stale; close its PR with a note that it landed by fast-forward), never edits a check.
   Exit: 0 landed (or the dry run passed), 1 a problem, 2 a rebase conflict that needs a person.
   ════════════════════════════════════════════════════════════════════ */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { reviewLabelReport } from './review-labels.mjs';

const args = new Set(process.argv.slice(2));
const DRY = args.has('--dry-run'), NO_LIVE = args.has('--no-live'), FULL = args.has('--full');
for (const a of args) if (!['--dry-run', '--no-live', '--full'].includes(a)) { console.error(`land: unknown option ${a}`); process.exit(1); }

const tty = process.stdout.isTTY;
const C = { red: tty ? '\x1b[31m' : '', green: tty ? '\x1b[32m' : '', yellow: tty ? '\x1b[33m' : '', dim: tty ? '\x1b[2m' : '', reset: tty ? '\x1b[0m' : '' };
const say = m => console.log(m);
const note = m => console.log(`${C.dim}${m}${C.reset}`);
const fail = (m, code = 1) => { console.log(`${C.red}✗ land: ${m}${C.reset}`); process.exit(code); };

const run = (cmd, a, opts = {}) => spawnSync(cmd, a, { encoding: 'utf8', maxBuffer: 256 << 20, ...opts });
const top = run('git', ['rev-parse', '--show-toplevel']);
if (top.status !== 0) fail('not inside a git checkout.');
const ROOT = top.stdout.trim();
const git = (a, opts) => run('git', a, { cwd: ROOT, ...opts });
const gitOut = a => { const r = git(a); if (r.status !== 0) fail(`git ${a.join(' ')} failed:\n${(r.stderr || r.stdout).trim()}`); return r.stdout.trim(); };
const node = (a, opts = {}) => run(process.execPath, a, { cwd: ROOT, env: { ...process.env, CLAUDECODE: process.env.CLAUDECODE || '1' }, ...opts });

/* ── which-loop.md, as data: a Node proof (no browser) for files a branch changed. Each line: a test on the path,
   the tool, and the which-loop.md row it comes from. Keep it in step with docs/which-loop.md. ── */
const LOOPS = [
  [f => f === 'app/save.js' || f === 'teacher-remove.js', 'tools/save-loop.mjs', 'the progress save'],
  [f => f === 'app/start.js' || f === 'app/boot.js', 'tools/shared-chromebook-loop.mjs', 'sign-in and sign-out'],
  [f => f === 'app/boot.js' || f === 'teacher-accounts.js', 'tools/access-sim.mjs', 'sign-in domain screen'],
  [f => f === 'teacher-guestlink.js', 'tools/guestlink-sim.mjs', 'guest link box'],
  [f => f === 'sw.js', 'tools/kill-switch/proof.mjs', 'sw.js code'],
  [f => f === 'app/start.js', 'tools/stop-loop.mjs', 'what the update reload waits for', ['--live-hold']],
  [f => ['app/activities-list.js', 'app/activities-2.js', 'teacher-config.js', 'class-activities.js'].includes(f), 'tools/visible-loop.mjs', 'what a student sees or lands on'],
  [f => f === 'live-quiz.js' || f === 'teacher-livegames.js', 'tools/live-quiz-loop.mjs', 'live quiz'],
  [f => f === 'teacher-core.js', 'tools/console-load-loop.mjs', 'console first reads'],
  [f => f === 'teacher-remove.js', 'tools/remove-one-sim.mjs', 'delete / start over'],
  [f => f === 'app/songfiles.js', 'tools/song-files-sim.mjs', 'song files, student loader'],
  [f => ['teacher-songfiles.js', 'teacher-builtsongs.js', 'teacher-sb-sheet.js'].includes(f), 'tools/song-files-console-sim.mjs', 'song files, console'],
  [f => f === 'app/builtsongs.js' || f === 'app/quicksongs.js', 'tools/built-songs-sim.mjs', 'built songs'],
  [f => f === 'app/quicksongs.js', 'tools/quick-songs-sim.mjs', 'quick songs'],
  [f => /^teacher-sb-.*\.js$/.test(f), 'tools/song-builder-sim.mjs', 'song builder'],
  [f => /^teacher-sb-(core|beat|dsp)\.js$/.test(f), 'tools/sb-dsp-test.mjs', 'song builder'],
  [f => f === 'teacher-errors.js', 'tools/site-errors-sim.mjs', 'error log'],
  [f => f === 'teacher-backup.js', 'tools/backup-proof.mjs', 'backup'],
  [f => /^trainer-.*\.js$/.test(f), 'tools/trainer-sim.mjs', 'Hear It First'],
];
/* GitHub's browser.yml walks these after the push; named in the report so a session knows which run to read. */
const BROWSER = [
  [f => /^app\/cards.*\.js$/.test(f) || f === 'app/snippets.js' || f === 'class-activities.js', 'playalong-loop and speed-ladder-loop'],
  [f => ['index.html', 'sw.js', 'app/boot.js', 'app/start.js'].includes(f), 'slow-load'],
  [f => ['sw.js', 'app/start.js', 'app/boot.js', 'teacher-core.js'].includes(f), 'update-reload-loop'],
  [f => /^fingerview.*\.(js|css)$/.test(f), 'fingerview-e2e is NOT on GitHub: run node tools/fingerview-e2e.mjs yourself'],
];
/* Markdown files a check reads (grep "'*.md'" tools/checks*). Any other .md change needs no checks.mjs run. */
const MD_READ_BY_CHECKS = new Set(['CHANGELOG.md', 'README.md', 'RULES-PASTE.md', 'docs/changelog-archive.md']);
const docsOnly = files => files.every(f => /\.md$/i.test(f) && !MD_READ_BY_CHECKS.has(f) && !f.startsWith('.claude/'));

/* ── 1. Preconditions ── */
const branch = gitOut(['rev-parse', '--abbrev-ref', 'HEAD']);
if (branch === 'main' || branch === 'HEAD') fail(`check out the branch to land first (now on ${branch}).`);
if (gitOut(['status', '--porcelain', '--untracked-files=no'])) fail('uncommitted changes: commit or stash them first.');
if (['rebase-merge', 'rebase-apply'].some(d => { const p = gitOut(['rev-parse', '--git-path', d]); return existsSync(isAbsolute(p) ? p : join(ROOT, p)); })) fail('a rebase is already in progress here: finish or abort it first.');

/* ── 2. Rebase, settling only the conflicts CLAUDE.md step 8 allows ── */
const CACHE_LINE = /^const CACHE_VERSION = '[^']*';\r?$/;
const AUDIO_ENTRY = /^\s*["'][^"']+["']\s*:\s*'[0-9a-f]*',?\s*\r?$/;

/* Splits a file with diff3 markers into plain text and conflict hunks {ours, base, theirs}. */
function hunks(text) {
  const out = []; const lines = text.split('\n'); let i = 0, plain = [];
  while (i < lines.length) {
    if (!lines[i].startsWith('<<<<<<< ')) { plain.push(lines[i++]); continue; }
    out.push({ plain }); plain = [];
    const h = { ours: [], base: null, theirs: [] }; let part = 'ours'; i++;
    for (; i < lines.length; i++) {
      const l = lines[i];
      if (l.startsWith('||||||| ')) { part = 'base'; h.base = []; continue; }
      if (l === '=======' && part !== 'theirs') { part = 'theirs'; continue; }
      if (l.startsWith('>>>>>>> ')) { i++; break; }
      h[part].push(l);
    }
    out.push({ hunk: h });
  }
  out.push({ plain });
  return out;
}

/* During a rebase "ours" is main (what is being built on) and "theirs" is the branch's commit being replayed. */
function settle(file) {
  const path = join(ROOT, file);
  const text = readFileSync(path, 'utf8');
  const parts = hunks(text);
  const out = [];
  for (let k = 0; k < parts.length; k++) {
    const p = parts[k];
    if (p.plain) { out.push(...p.plain); continue; }
    const h = p.hunk;
    if (file === 'sw.js') {
      let inAudio = false;
      for (let j = out.length - 1; j >= 0; j--) {
        if (out[j].includes('AUDIO_HASHES:END')) break;
        if (out[j].includes('AUDIO_HASHES:BEGIN')) { inAudio = true; break; }
      }
      const all = [...h.ours, ...h.theirs, ...(h.base || [])];
      const onlyCache = all.every(l => CACHE_LINE.test(l));
      const audioLines = all.every(l => AUDIO_ENTRY.test(l));
      if (onlyCache || (inAudio && audioLines)) { out.push(...h.ours); continue; }
      return null;
    }
    if (file === 'CHANGELOG.md' || file === 'WORKFLOW.md') {
      if (h.base !== null && h.base.length === 0) {
        out.push(...h.theirs, '', ...h.ours);
        continue;
      }
      return null;
    }
    return null;
  }
  writeFileSync(path, out.join('\n'));
  return true;
}

function rebase() {
  const behind = Number(gitOut(['rev-list', '--count', 'HEAD..origin/main']));
  if (!behind) return 0;
  note(`rebasing ${branch} onto origin/main (${behind} new commit${behind > 1 ? 's' : ''} on main)…`);
  const env = { ...process.env, GIT_EDITOR: 'true' };
  let r = git(['-c', 'merge.conflictStyle=diff3', 'rebase', 'origin/main'], { env });
  for (let guard = 0; r.status !== 0 && guard < 200; guard++) {
    const conflicted = gitOut(['diff', '--name-only', '--diff-filter=U']).split('\n').filter(Boolean);
    if (!conflicted.length) break;
    const stuck = conflicted.filter(f => !['sw.js', 'CHANGELOG.md', 'WORKFLOW.md'].includes(f) || !settle(f));
    if (stuck.length) {
      const replaying = git(['log', '-1', '--format=%h %s', 'REBASE_HEAD']).stdout.trim();
      git(['rebase', '--abort']);
      say(`${C.red}✗ land: rebase conflict a person has to settle (CLAUDE.md step 8). ${branch} is back as it was.${C.reset}`);
      say(`  while replaying: ${replaying}`);
      for (const f of stuck) {
        const last = git(['log', '-1', '--format=%h %s (%ar)', 'origin/main', '--', f]).stdout.trim();
        say(`  ${f}  ← main's last change: ${last || '(none found)'}`);
      }
      process.exit(2);
    }
    for (const f of conflicted) note(`  settled ${f} (CLAUDE.md step 8 rule)`);
    gitOut(['add', '--', ...conflicted]);
    r = git(['-c', 'merge.conflictStyle=diff3', 'rebase', '--continue'], { env });
  }
  if (r.status !== 0) { git(['rebase', '--abort']); fail(`rebase failed:\n${(r.stderr || r.stdout).trim()}`); }
  return behind;
}

/* ── 4. Checks for what the branch changed ── */
function checks(files) {
  if (!FULL && docsOnly(files)) { note('only Markdown no check reads: checks.mjs not needed.'); return; }
  const added = git(['diff', 'origin/main...HEAD', '-U0']).stdout.split('\n').filter(l => l.startsWith('+') && !l.startsWith('+++'));
  const links = FULL || added.some(l => /youtube\.com|youtu\.be|docs\.google\.com/.test(l));
  note(`checks.mjs${links ? ' (with the link check)' : ' --skip-links'}… (about 4 minutes)`);
  const r = node(['tools/checks.mjs', ...(links ? [] : ['--skip-links'])], { stdio: 'inherit' });
  if (r.status !== 0) fail('checks.mjs found problems (above). Fix them, commit, and run land again.');
  const changed = gitOut(['diff', '--name-only', 'HEAD']).split('\n').filter(Boolean);
  if (changed.length) {
    if (changed.some(f => f !== 'sw.js')) fail(`checks.mjs changed files other than sw.js: ${changed.join(', ')}. Look, commit, run again.`);
    const msg = 'sw.js: CACHE_VERSION / AUDIO_HASHES after landing on main (tools/land.mjs)\n\nReview: Fast\n';
    const c = git(['commit', '-q', '--no-verify', '-m', msg, '--', 'sw.js']);
    if (c.status !== 0) fail(`could not commit sw.js:\n${c.stderr}`);
    note('committed the sw.js checks.mjs rewrote.');
  }
  const loops = [];
  for (const [test, tool, why, extra = []] of LOOPS) if (files.some(test) && !loops.some(l => l.tool === tool)) loops.push({ tool, why, extra });
  for (const { tool, why, extra } of loops) {
    note(`${tool} (${why})…`);
    const t = node([tool, ...extra]);
    if (t.status !== 0) { say((t.stdout + t.stderr).trim().split('\n').slice(-25).join('\n')); fail(`${tool} failed (last lines above).`); }
  }
  return loops.length;
}

/* ── main ── */
for (let attempt = 1; ; attempt++) {
  const f = git(['fetch', '-q', 'origin', 'main']);
  if (f.status !== 0) fail(`git fetch failed:\n${f.stderr.trim()}`);
  const ahead = Number(gitOut(['rev-list', '--count', 'origin/main..HEAD']));
  if (!ahead) fail('nothing to land: every commit on this branch is already on main.');
  const behind = rebase();

  const rl = reviewLabelReport(ROOT);
  const danger = (rl.warnings || []).filter(w => /danger-zone/.test(w));
  if (danger.length) { for (const w of danger) say(`  ${w}`); fail('a danger-zone file is labelled Fast (above).'); }

  const files = gitOut(['diff', '--name-only', 'origin/main...HEAD']).split('\n').filter(Boolean);
  const loops = checks(files) || 0;

  const commits = gitOut(['log', '--format=%h %s', 'origin/main..HEAD']).split('\n').filter(Boolean);
  if (DRY) {
    say(`${C.green}✓ land (dry run): ${commits.length} commit${commits.length > 1 ? 's' : ''} ready on top of origin/main${behind ? ` (rebased over ${behind})` : ''}, ${files.length} file${files.length > 1 ? 's' : ''}, ${loops} proof${loops === 1 ? '' : 's'}. Nothing pushed.${C.reset}`);
    process.exit(0);
  }
  const p = git(['push', 'origin', 'HEAD:main']);
  if (p.status !== 0) {
    if (/fetch first|non-fast-forward|rejected/.test(p.stderr) && attempt < 3) { note('main moved while checking: fetching and going again…'); continue; }
    fail(`push refused:\n${p.stderr.trim()}`);
  }
  const head = gitOut(['rev-parse', '--short=8', 'HEAD']);
  say(`${C.green}✓ LANDED main ${head} (${commits.length} commit${commits.length > 1 ? 's' : ''}${behind ? `, rebased over ${behind}` : ''})${C.reset}`);
  for (const c of commits) say(`    ${c}`);
  const gh = [...new Set(BROWSER.filter(([t]) => files.some(t)).map(([, n]) => n))];
  if (gh.length) say(`  GitHub's browser.yml will walk: ${gh.join('; ')}. Read it when it finishes.`);
  if (branch !== 'main') note(`  the branch ${branch} on GitHub is now stale: close its PR with "landed on main as ${head}".`);
  break;
}

/* ── 6. Wait for the deploy ── */
if (!NO_LIVE) {
  note('waiting for the deploy (checks.mjs --live, up to 6 minutes)…');
  let last = '';
  for (let i = 0; i < 12; i++) {
    const r = node(['tools/checks.mjs', '--live']);
    last = (r.stdout + r.stderr).trim();
    if (r.status === 0) { say(`${C.green}✓ deploy confirmed.${C.reset}`); process.exit(0); }
    if (/unreachable/.test(last)) break;
    spawnSync(process.execPath, ['-e', 'setTimeout(()=>{},30000)']);
  }
  say(`${C.yellow}! land: the deploy was not confirmed (${/unreachable/.test(last) ? 'live site unreachable from here' : 'still old after 6 minutes'}). Run node tools/checks.mjs --live later.${C.reset}`);
}
