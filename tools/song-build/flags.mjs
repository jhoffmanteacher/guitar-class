/* tools/song-build/flags.mjs — the FLAGS of tools/song-build.mjs (the play-along builder, Part 4, 2026-12-17): who owns
   each kind of judgment call, the merge of every part's flags into one FLAGS.json, and the rules decisions.json must
   meet before `apply` builds anything. The table is the work order's "Flag kinds and who owns them"; the README in
   this folder prints it for a reader. Nothing here reads or writes a file. */
import { createHash } from 'node:crypto';

/* Kinds the code hands to Jonathan. The first pass may move any flag UP to him (answer "ask-jonathan"), never one of
   these down. */
export const JONATHAN = new Set([
  'no-shape',            // a chord with no shape in his chart, his tab or the site's library
  'tuning-distorted',    // over 10 cents on a heavily distorted record (never rubberband it)
  'meter',               // 3/4 and 6/8 (or 3 and 6 beats a bar) both fit
  'loudness-spread',     // the levelled file is outside the loudness test (--accept-spread is his)
  'audit-cannot-tell',   // beat-audit.py cannot tell on more than 75% of the bars
  'tempo-change',        // a tempo change or a pickup the bar model cannot hold
  'maybe-cuss',          // a word that may be a cuss word but is not on the console's list
]);
/* Kinds the first pass answers. The two marked "proposes" are the first pass's to propose and Jonathan's if the
   evidence cannot settle them: their owner is first-pass, and the first pass moves them up when it cannot. */
export const FIRST_PASS = new Set([
  'section-start', 'chord-word-unclear', 'chord-word-missing', 'chord-word-blocked', 'word-vs-change',
  'seventh-folded', 'chord-folded', 'line-not-sung', 'chart-not-sung', 'sung-not-in-chart', 'record-longer',
  'beat-map', 'beat-level', 'audit-shift', 'cuss-masked', 'title-artist', 'language', 'chord-level', 'genre',
  'songs-level', 'tuning-shift', 'chord-count', 'chord-times-order', 'chart-picture',
  'chord-vs-bass',       // proposes; Jonathan if it cannot settle it
  'chart-tab-disagree',  // proposes; Jonathan if it cannot settle it
]);
/* The owner the code gives a flag. A kind in neither table (a later part's: the solos work will add its own) keeps
   the owner its maker gave it, so a new kind passes through without a change here. */
export function ownerOf(f) {
  if (JONATHAN.has(f.kind)) return 'jonathan';
  if (FIRST_PASS.has(f.kind)) return 'first-pass';
  return f.owner === 'jonathan' ? 'jonathan' : 'first-pass';
}
export const known = (kind) => JONATHAN.has(kind) || FIRST_PASS.has(kind);

/* One list from every source, in a fixed order, ids renumbered per kind (`<kind>-<n>`), owners set by the table.
   Fields: id, kind, question, proposed, evidence, confidence, owner, source (which tool raised it). Any extra field a
   flag carries is kept. */
export function mergeFlags(groups) {
  const out = [], n = {};
  for (const [source, list] of groups) for (const f of list || []) {
    if (!f || typeof f.kind !== 'string' || !f.kind) throw new Error(`song-build: a flag from ${source} has no kind`);
    n[f.kind] = (n[f.kind] || 0) + 1;
    const { id, kind, question, proposed, evidence, confidence, owner, ...rest } = f;
    void id; void owner;
    out.push({ id: `${kind}-${n[kind]}`, kind, question: String(question || ''), proposed: proposed === undefined ? null : proposed,
      evidence: evidence === undefined ? null : evidence, confidence: typeof confidence === 'number' ? Math.round(confidence * 100) / 100 : null,
      owner: ownerOf(f), source, ...rest });
  }
  return out;
}

/* FLAGS.json's text (the bytes the decisions answer) and its hash. */
export const flagsText = (flags) => JSON.stringify({ tool: 'song-build', version: 1, flags }, null, 1) + '\n';
export const sha256 = (s) => createHash('sha256').update(s).digest('hex');

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* decisions.json, checked against the flags. Shape:
     { "flags": "<sha256 of FLAGS.json>",
       "answers": { "<flag id>": { "answer": "accept" | <a value> | "ask-jonathan", "by": "first-pass" | "jonathan",
                                   "why": "the evidence used: bar, time, bass root" } } }
   Returns { refusals: [sentence], answers: { id: value } } with "accept" turned into the flag's proposed value. */
export function checkDecisions(flags, flagsSha, D) {
  const refusals = [];
  if (!D || typeof D !== 'object' || !D.answers || typeof D.answers !== 'object') return { refusals: ['decisions.json has no "answers" object (one answer per flag id).'], answers: {} };
  if (D.flags !== flagsSha) refusals.push(`decisions.json answers a different FLAGS.json (its "flags" hash is ${String(D.flags).slice(0, 12)}…, FLAGS.json is ${flagsSha.slice(0, 12)}…): prepare ran again since; answer the new flags.`);
  const answers = {};
  const ids = new Set(flags.map(f => f.id));
  for (const id of Object.keys(D.answers)) if (!ids.has(id)) refusals.push(`decisions.json answers "${id}", which is no flag in FLAGS.json.`);
  for (const f of flags) {
    const a = D.answers[f.id];
    if (!a || !Object.prototype.hasOwnProperty.call(a, 'answer')) { refusals.push(`Flag ${f.id} (${f.kind}) has no answer in decisions.json: every flag needs one.`); continue; }
    if (a.answer === 'ask-jonathan') { refusals.push(`Flag ${f.id} (${f.kind}) is waiting for Jonathan ("ask-jonathan"): nothing is built until his answer is in decisions.json with "by": "jonathan".`); continue; }
    if (f.owner === 'jonathan' && a.by !== 'jonathan') { refusals.push(`Flag ${f.id} (${f.kind}) is Jonathan's: only his answer settles it ("by": "jonathan"); the first pass may move a flag up to him, never down.`); continue; }
    answers[f.id] = a.answer === 'accept' ? f.proposed : a.answer;
  }
  return { refusals, answers };
}

/* The answers that differ from what was proposed: the only ones apply has to act on. */
export const changed = (flags, answers) => flags.filter(f => Object.prototype.hasOwnProperty.call(answers, f.id) && !same(answers[f.id], f.proposed));
export { same };
