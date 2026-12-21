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
  'meter-sections',      // his chart marks sections in another meter ("@Verse [6/8]"): build them on the same pulse? (2026-12-18)
  'loudness-spread',     // the levelled file is outside the loudness test (--accept-spread is his)
  'audit-cannot-tell',   // beat-audit.py cannot tell on more than 75% of the bars
  'tempo-change',        // a tempo change or a pickup the bar model cannot hold
  'maybe-cuss',          // a word that may be a cuss word but is not on the console's list (MAYBE_CUSS, song-chart.mjs)
  'chart-lacks-bars',    // the record plays bars the chart has no line for (song-analyze.py; his answer changes the chart)
  'lead-bend',           // a lead part's bend whose target the record does not play (solos S5; lead-audit is his only under 90% found)
  // (no 'picture-read': a chart or tab read from a picture goes live, listed for his spot-check; Jonathan, 2026-12-17, "No, just go")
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
  'placed-by',           // the chords placed by the record alone, not by the sung words (place.mjs)
  'layout-disagrees',    // --layout: the record measures a part off the web tab's bars (song-analyze.py keeps the measurement)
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
                                   "recommend": <the first pass's answer, with "ask-jonathan">,
                                   "why": "the evidence used: bar, time, bass root",
                                   "askedOn": "YYYY-MM-DD", "askedProposal": <the flag's "proposed">,
                                   "askedQuestion": "<the flag's "question">" (these three only with "by": "jonathan") } },
       "added": [ { "kind": "maybe-cuss" | "tempo-change" | "other", "question": "…", "options": ["…"],
                    "recommend": <value>, "word": "<one word, maybe-cuss only>", "why": "…",
                    "answer": <his pick>, "by": "jonathan", "askedOn": "YYYY-MM-DD" } ],
       "after": { "loudness-spread" | "audit-cannot-tell": { "answer": "yes", "by": "jonathan", "askedOn": "YYYY-MM-DD" } } }
   "added": a question for Jonathan the code raised no flag for (the first pass may move a call UP, never down).
   "after": his "yes" to a stop that only apply can meet (apply-flags.json): level outside the loudness test, or ship a
   map beat-audit.py cannot tell on.
   "by": "jonathan" is written by the THREAD, only after his answer on a card, with the day ("askedOn"); an answer that
   says "jonathan" with no such day is refused (the first pass never writes it).
   R6-1 (fix round 8): his answer is bound to the question he saw. The thread copies the flag's "proposed" and
   "question", as they stood on his card, into "askedProposal" and "askedQuestion"; his answer counts only while the
   flag in FLAGS.json still proposes and asks exactly that (deep equal, key order aside). After a re-prepare a flag id
   can come back holding another question (chart-lacks-bars-1 asking for a second missing part; a no-shape id moved to
   another chord), so an answer carried by its id alone is refused: "this question changed since Jonathan answered it".
   The one exception is the forced meter flag (evidence.forced): prepare raised it FROM his meter answer (--meter), it
   restates that answer, and apply's meter checks hold his answer to the meter and level prepare built.
   Never the FLAGS.json hash: that would refuse every carried answer when any one flag changed.
   A flag the code settled ("settled", settle.mjs) needs no answer: it stands at its proposal unless one is given.
   Returns { refusals: [sentence], answers: { id: value }, added: [{ kind, value, word }], after: { spread, audit },
   his: { id: { askedOn, answer } } } with "accept" turned into the flag's proposed value. "his" holds only the answers
   the thread wrote as Jonathan's ("by": "jonathan" and "askedOn"), never a trial's stand-in (R5-2: a chart change is
   made only from his answer). */
export const ADDED_KINDS = ['maybe-cuss', 'tempo-change', 'other'];
export const AFTER_KINDS = ['loudness-spread', 'audit-cannot-tell'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const hisDay = (a) => typeof a.askedOn === 'string' && DAY.test(a.askedOn);
/* deep equal with object keys in any order (the thread may copy a proposal with its keys reordered) */
const canon = (x) => Array.isArray(x) ? x.map(canon) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, canon(x[k])])) : x;
export const sameQ = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
/* R6-1: why his answer is not bound to the flag as it stands now, or null when it is */
export function unbound(f, a) {
  const has = (k) => Object.prototype.hasOwnProperty.call(a, k);
  if (!has('askedProposal') || typeof a.askedQuestion !== 'string') return `his answer does not record the question he saw: the thread writes "askedProposal" (the flag's "proposed") and "askedQuestion" (its "question") as they stood on his card`;
  /* the forced meter flag restates his own --meter answer, so his carried answer goes through, but an "accept" only
     when he was asked this very question: "accept" means the forced proposal, which would be the --meter checked
     against itself (R7-1) */
  if (f.kind === 'meter' && f.evidence && f.evidence.forced && a.answer !== 'accept') return null;
  if (sameQ(a.askedProposal, f.proposed) && a.askedQuestion === f.question) return null;
  return `this question changed since Jonathan answered it (asked ${a.askedOn}): ask him again. Now it ${a.askedQuestion === f.question ? 'asks the same' : 'asks ' + JSON.stringify(String(f.question).slice(0, 160))} and proposes ${JSON.stringify(f.proposed).slice(0, 160)}; he was asked about ${JSON.stringify(a.askedProposal).slice(0, 160)}. Carry an answer only when its question is unchanged`;
}
export function checkDecisions(flags, flagsSha, D, trial = false) {
  const refusals = [];
  if (!D || typeof D !== 'object' || !D.answers || typeof D.answers !== 'object') return { refusals: ['decisions.json has no "answers" object (one answer per flag id).'], answers: {}, added: [], after: {} };
  if (D.flags !== flagsSha) refusals.push(`decisions.json answers a different FLAGS.json (its "flags" hash is ${String(D.flags).slice(0, 12)}…, FLAGS.json is ${flagsSha.slice(0, 12)}…): prepare ran again since; answer the new flags.`);
  const answers = {}, his = {};
  const ids = new Set(flags.map(f => f.id));
  for (const id of Object.keys(D.answers)) if (!ids.has(id)) refusals.push(`decisions.json answers "${id}", which is no flag in FLAGS.json.`);
  const forged = (what, a) => { if (a && a.by === 'jonathan' && !hisDay(a)) { refusals.push(`${what} says "by": "jonathan" with no "askedOn" day: only the thread writes his answer, after he picks it on a card, with the day (YYYY-MM-DD).`); return true; } return false; };
  for (const f of flags) {
    const a = D.answers[f.id];
    if (a === undefined && f.settled && f.owner !== 'jonathan') { answers[f.id] = f.proposed; continue; }   // settle.mjs: no answer needed
    if (!a || !Object.prototype.hasOwnProperty.call(a, 'answer')) { refusals.push(`Flag ${f.id} (${f.kind}) has no answer in decisions.json: every flag needs one.`); continue; }
    if (forged(`Flag ${f.id} (${f.kind})`, a)) continue;
    if (a.by === 'jonathan') { const why = unbound(f, a); if (why) { refusals.push(`Flag ${f.id} (${f.kind}): ${why}.`); continue; } }
    /* --trial (2026-12-17): a build for checking only, while Jonathan's answers are pending. An "ask-jonathan" answer
       and a Jonathan flag the first pass answered are built with its "recommend" (or its answer); upload refuses the
       folder afterwards (TRIAL.json) until apply runs again without --trial. */
    if (trial && (a.answer === 'ask-jonathan' || (f.owner === 'jonathan' && a.by !== 'jonathan'))) {
      const v = a.answer === 'ask-jonathan' ? a.recommend : a.answer;
      if (v === undefined) { refusals.push(`Flag ${f.id} (${f.kind}) goes to Jonathan with no "recommend": a trial build needs the first pass's recommended answer.`); continue; }
      answers[f.id] = v === 'accept' ? f.proposed : v; continue;
    }
    if (a.answer === 'ask-jonathan') { refusals.push(`Flag ${f.id} (${f.kind}) is waiting for Jonathan ("ask-jonathan"): nothing is built until his answer is in decisions.json with "by": "jonathan".`); continue; }
    if (f.owner === 'jonathan' && a.by !== 'jonathan') { refusals.push(`Flag ${f.id} (${f.kind}) is Jonathan's: only his answer settles it ("by": "jonathan"); the first pass may move a flag up to him, never down.`); continue; }
    answers[f.id] = a.answer === 'accept' ? f.proposed : a.answer;
    if (a.by === 'jonathan' && hisDay(a)) his[f.id] = { askedOn: a.askedOn, answer: a.answer };
  }
  /* questions the first pass ADDED (no flag raised them): his, always */
  const added = [];
  const AD = D.added === undefined ? [] : D.added;
  if (!Array.isArray(AD)) refusals.push('decisions.json "added" is a list of questions for Jonathan.');
  else AD.forEach((q, n) => {
    const what = `Added question ${n + 1}`;
    if (!q || !ADDED_KINDS.includes(q.kind)) { refusals.push(`${what}: "kind" is ${ADDED_KINDS.join(', ')}.`); return; }
    if (q.kind === 'maybe-cuss' && (typeof q.word !== 'string' || !/^[\p{L}\p{M}]+$/u.test(q.word))) { refusals.push(`${what} (maybe-cuss) names its one word in "word", letters only, as the site's masking reads it (an apostrophe splits a word: for "hell's" name "hell").`); return; }
    if (forged(what, q)) return;
    if (q.by === 'jonathan' && Object.prototype.hasOwnProperty.call(q, 'answer')) { added.push({ kind: q.kind, value: q.answer, word: q.word }); return; }
    if (trial) { if (q.recommend === undefined) refusals.push(`${what} (${q.kind}) has no "recommend": a trial build needs one.`); else added.push({ kind: q.kind, value: q.kind === 'other' ? 'go' : q.recommend, word: q.word }); return; }   // a trial builds the inputs as they stand
    refusals.push(`${what} (${q.kind}) is waiting for Jonathan: nothing is built until his answer is there with "by": "jonathan" and "askedOn".`);
  });
  /* his "yes" to a stop only apply meets */
  const after = {};
  const AF = D.after === undefined ? {} : D.after;
  if (!AF || typeof AF !== 'object' || Array.isArray(AF)) refusals.push('decisions.json "after" is an object keyed loudness-spread / audit-cannot-tell.');
  else for (const [k, a] of Object.entries(AF)) {
    if (!AFTER_KINDS.includes(k)) { refusals.push(`decisions.json "after" has "${k}": only ${AFTER_KINDS.join(', ')}.`); continue; }
    if (forged(`"after" ${k}`, a)) continue;
    if (a && a.by === 'jonathan' && a.answer === 'yes') after[k === 'loudness-spread' ? 'spread' : 'audit'] = true;
    else if (a && a.by === 'jonathan') refusals.push(`"after" ${k}: his answer is ${JSON.stringify(a.answer)}, not "yes": apply stops there; tell the lead what he wants instead.`);
  }
  return { refusals, answers, added, after, his };
}

/* The answers that differ from what was proposed: the only ones apply has to act on. */
export const changed = (flags, answers) => flags.filter(f => Object.prototype.hasOwnProperty.call(answers, f.id) && !same(answers[f.id], f.proposed));
export { same };
