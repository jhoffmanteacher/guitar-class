/* tools/activity-build/pins.mjs — the pin-edit helper and the pins one new step-ladder activity moves.

   THE HELPER. Every edit is a PATTERN edit on a file's text: a regular expression that must match exactly once and
   a function that rewrites the match. A pattern that matches nothing (or more than once), or an edit that changes
   nothing, stops the whole run with one plain sentence naming the file and the pin, before any file is written. So a
   checkout where other threads have added cards and moved pins still works, and a file that changed shape fails
   loudly instead of being skipped. (tools/song-build/card-v2.mjs has its own copy of the same idea, `edit()`; this
   one is separate on purpose for now: the lead's 2026-12-17 call, so card-v2.mjs's output cannot change.)

   THE PINS were found by experiment, not by reading (work order "token savers", Part D, 2026-12-17): a throwaway
   activity of each kind added to a scratch copy, `node tools/checks.mjs --check --skip-links` run until clean, and
   each ✗ that only the new activity caused is a pin below, with its check id. */

export class PinError extends Error {}

export function pinEditor(reader) {
  const files = new Map();   // file -> { before, text, changes: [{ what, from, to, line }] }
  const textOf = (file) => (files.has(file) ? files.get(file).text : reader.rd(file));

  function edit(file, re, fn, what) {
    if (!reader.exists(file)) throw new PinError(`${file} is not in this checkout, so ${what} cannot be moved.`);
    const cur = textOf(file);
    const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    const all = [...cur.matchAll(g)];
    if (all.length === 0) throw new PinError(`${file}: could not find ${what} (the pattern ${re} matched nothing). The file has changed shape: move this pin by hand, then fix its pattern in tools/activity-build/pins.mjs.`);
    if (all.length > 1) throw new PinError(`${file}: the pattern for ${what} matched ${all.length} places, not one, so the tool cannot tell which to move.`);
    const m = all[0];
    const rep = fn(...m);
    if (rep === m[0]) throw new PinError(`${file}: the edit for ${what} changed nothing.`);
    const text = cur.slice(0, m.index) + rep + cur.slice(m.index + m[0].length);
    if (!files.has(file)) files.set(file, { before: cur, text, changes: [] });
    const f = files.get(file);
    f.text = text;
    f.changes.push({ what, from: m[0], to: rep, line: cur.slice(0, m.index).split('\n').length });
  }

  return {
    edit,
    textOf,
    files,
    /* Every change, for --dry-run: a short before/after per pin (a long match shows only its changed lines). */
    describe() {
      const out = [];
      for (const [file, f] of files) for (const c of f.changes) {
        const a = c.from.split('\n'), b = c.to.split('\n');
        let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
        let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
        const cut = (s) => (s.length > 220 ? s.slice(0, 200) + ' …' : s);
        const fromL = a.slice(i, a.length - j), toL = b.slice(i, b.length - j);
        out.push(`  ${file}:${c.line + i}  ${c.what}`);
        for (const l of fromL) out.push(`    - ${cut(l)}`);
        if (toL.length > 12) { for (const l of toL.slice(0, 4)) out.push(`    + ${cut(l)}`); out.push(`    + … (${toL.length - 4} more lines)`); }
        else for (const l of toL) out.push(`    + ${cut(l)}`);
      }
      return out.join('\n');
    },
  };
}

/* The pins one new activity moves. `a` is the activity as data, `id` its id, `js` its text, `date` today. */
export function movePins(ed, { a, id, js, date }) {
  const num = Number(id.slice(3));

  /* The entry: appended as the last element of window.CLASS_ACTIVITIES (the file is a permanent archive; order in
     the file does not matter). Found by the array's opening line and the first "\n];" after it. */
  ed.edit('class-activities.js', /(window\.CLASS_ACTIVITIES = \[[\s\S]*?)(\n\];)/, (x, body, end) => `${body}\n${js}${end}`, 'the end of window.CLASS_ACTIVITIES (the new entry)');

  /* The RETIRED IDS note names the next id: the new card joins its list and the next id moves on one. An id below
     the one the note names (--id, a shipped card regenerated in a scratch copy) is already in the note: left alone. */
  const said = /the next new activity is `ca-(\d+)`\./.exec(ed.textOf('class-activities.js'));
  if (!said || num >= Number(said[1])) ed.edit('class-activities.js', /the next new activity is `ca-(\d+)`\./, () =>
    `"${a.title.replace(/"/g, "'")}" (\`${id}\`, ${date});\n   the next new activity is \`ca-${num + 1}\`.`, 'the RETIRED IDS note\'s next id');

  /* The counts below come from the activity as data, so they are right for any spec. Each pin's comment gets a
     dated line first, as the hand edits have written them. */
  const title = a.title.replace(/"/g, '\'');
  const texts = a.steps.filter((s) => typeof s.text === 'string' && s.text !== '').length;
  const dirStrings = 2 * ((a.intro ? 1 : 0) + texts);

  /* 1cs (tools/checks.mjs): ONE_LINE_2A counts every activity direction string it reads, EN + ES: the intro and each
     step text (not labels, captions or chartNotes). */
  if (dirStrings) ed.edit('tools/checks.mjs', /const ONE_LINE_2A = (\d+),([^\n]*?\/\/ )/, (x, n, mid) =>
    `const ONE_LINE_2A = ${Number(n) + dirStrings},${mid}${date}: 2A +${dirStrings}, ${id} (${title}): ${a.intro ? 'its intro and ' : ''}${texts} step text${texts === 1 ? '' : 's'} (EN + ES), written by tools/new-activity.mjs. `,
  'ONE_LINE_2A (1cs)');

  /* 1bg (tools/checks/songs.mjs): REP_COUNT_LINES counts the one-line activity step texts, one per step. */
  if (texts) ed.edit('tools/checks/songs.mjs', /const REP_COUNT_LINES = (\d+);(\s*\/\/ )/, (x, n, mid) =>
    `const REP_COUNT_LINES = ${Number(n) + texts};${mid}${date}: +${texts}, ${id} (${title}), one line a step (tools/new-activity.mjs). `,
  'REP_COUNT_LINES (1bg)');

  /* 1d (tools/checks/activities.mjs): FOR_UNIT_PIN is { unit: [lowest id, highest id, count] } of the cards that
     carry forUnit (what the console's "Assign all" button places). A unit not in the pin yet gets its own entry. */
  if (a.forUnit != null) ed.edit('tools/checks/activities.mjs', /const FOR_UNIT_PIN = \{([^}\n]*)\};(\s*\/\/ )/, (x, body, mid) => {
    const entries = [...body.matchAll(/(\d+): \['(ca-\d+)', '(ca-\d+)', (\d+)\]/g)].map((m) => [Number(m[1]), m[2], m[3], Number(m[4])]);
    if (entries.length === 0 && body.trim() !== '') throw new PinError(`tools/checks/activities.mjs: FOR_UNIT_PIN's entries are not in the form { 4: ['ca-63', 'ca-91', 29] } any more, so the tool cannot move it.`);
    const e = entries.find((x2) => x2[0] === a.forUnit);
    const n = (s) => Number(s.slice(3));
    if (e) { if (num < n(e[1])) e[1] = id; if (num > n(e[2])) e[2] = id; e[3] += 1; }
    else entries.push([a.forUnit, id, id, 1]);
    entries.sort((p, r) => p[0] - r[0]);
    return `const FOR_UNIT_PIN = { ${entries.map(([u, lo, hi, c]) => `${u}: ['${lo}', '${hi}', ${c}]`).join(', ')} };${mid}${date}: +1, ${id} (${title}), tools/new-activity.mjs. `;
  }, `FOR_UNIT_PIN (1d), unit ${a.forUnit}`);

  return ed;
}
