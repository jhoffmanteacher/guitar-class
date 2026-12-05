/* comment-only-proof.mjs — proves a change to JavaScript files touched only
   comments and blank space.

     node tools/comment-only-proof.mjs <base-ref> [files…]

   With no files it reads every .js file the diff <base-ref>..working tree
   changed. Each file is read twice (the base copy from git, the working copy
   from disk) with tools/js-scan.mjs, which drops comments, and the two token
   streams must match: kind, value, every template piece and ${…}, every
   regular-expression literal, and whether a line break comes before each
   token (a line break decides where JavaScript inserts semicolons, and a
   block comment that spans lines counts as one). Exit 0 when every file
   matches; exit 1 names the first token that differs in each file that does
   not. A file added or deleted by the diff is a failure: that is not a
   comment-only change.

   It also counts comment bytes before and after, so the report says what the
   trim saved. */
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { tokenize } from './js-scan.mjs';

const [base, ...given] = process.argv.slice(2);
if (!base) { console.error('usage: node tools/comment-only-proof.mjs <base-ref> [files…]'); process.exit(2); }

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
const files = given.length ? given
  : git('diff', '--name-only', base, '--', '*.js', '*.mjs', '*.cjs').split('\n').filter(Boolean);

/* Flatten a token array into comparable lines: one string per token, with a
   leading "\n" mark when a line break comes before it. */
function flat(toks, out = [], prevLine = null) {
  for (const k of toks) {
    const nl = prevLine !== null && k.line !== prevLine ? '⏎' : '';
    if (k.t === 'tpl') {
      out.push(nl + 'tpl`' + JSON.stringify(k.quasis));
      k.exprs.forEach((e, i) => { out.push('${' + i); flat(e, out, null); out.push('}'); });
      // A template's own line count is not compared: its text pieces are.
      prevLine = null;
    } else {
      out.push(nl + k.t + ' ' + k.v);
      prevLine = k.line;
    }
  }
  return out;
}

/* Bytes inside comments, for the report only (the proof is the token
   comparison): line and block comment runs outside quoted strings. A
   regular-expression
   literal holding a quote can throw the count off a little. */
function commentBytes(src) {
  let n = 0;
  const s = String(src);
  const re = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:\\[\s\S]|[^'\\\n])*'|"(?:\\[\s\S]|[^"\\\n])*"|`(?:\\[\s\S]|[^`\\])*`/g;
  let m;
  while ((m = re.exec(s))) { if (m[0][0] === '/') n += Buffer.byteLength(m[0]); }
  return n;
}

let bad = 0, before = 0, after = 0, linesBefore = 0, linesAfter = 0, checked = 0;
for (const f of files) {
  let old = null;
  try { old = git('show', `${base}:${f}`); } catch { old = null; }
  const now = existsSync(f) ? readFileSync(f, 'utf8') : null;
  if (old === null || now === null) { console.log(`✗ ${f}: ${old === null ? 'added' : 'deleted'} by the diff`); bad++; continue; }
  const a = flat(tokenize(old)), b = flat(tokenize(now));
  checked++;
  before += commentBytes(old); after += commentBytes(now);
  linesBefore += old.split('\n').length; linesAfter += now.split('\n').length;
  const len = Math.max(a.length, b.length);
  let at = -1;
  for (let i = 0; i < len; i++) if (a[i] !== b[i]) { at = i; break; }
  if (at >= 0) {
    bad++;
    console.log(`✗ ${f}: token ${at} of ${a.length} differs`);
    console.log(`    base: ${JSON.stringify(a.slice(Math.max(0, at - 3), at + 3))}`);
    console.log(`    now:  ${JSON.stringify(b.slice(Math.max(0, at - 3), at + 3))}`);
  }
}
console.log(`comment-only-proof: ${files.length - bad} of ${files.length} files token-identical to ${base}`);
console.log(`  comment bytes ${before} → ${after} (${before ? Math.round(100 * (before - after) / before) : 0}% fewer); lines ${linesBefore} → ${linesAfter}`);
process.exit(bad ? 1 : 0);
