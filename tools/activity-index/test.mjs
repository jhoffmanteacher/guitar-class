#!/usr/bin/env node
/* tools/activity-index/test.mjs — runs activity-index.gs in Node with a fake Sheet (2026-12-18).
     node tools/activity-index/test.mjs
         self-test on made-up data: adds, title/Day updates, the rows it must leave alone, Day text, chords, skill
     node tools/activity-index/test.mjs --cal <read_doc dump> --sheet <sheet.json>
         dry run on the real data: this repo's class-activities.js + a Google Docs read_doc dump of the calendar Doc +
         the Sheet's A/B/G values ({"rows":[["ca-63","Title","Days 1, 2"], …]}); prints what the script would change.
   Exit 1 on a failed check. */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const ctx = vm.createContext({});
vm.runInContext(readFileSync(join(HERE, 'activity-index.gs'), 'utf8'), ctx, { filename: 'activity-index.gs' });
const G = ctx;

const HEAD = ['Activity', 'Title (as on the site)', 'Skill', 'Chords', 'Deck', 'Site card', 'Semester 2 Day', 'Notes'];

function fakeSheet(rows) {
  const v = rows.map(r => r.slice());
  const sheet = {
    v, formulas: {},
    getDataRange: () => ({ getValues: () => v.map(r => r.slice()) }),
    getRange: (r, c) => ({
      setValue: x => { while (v.length < r) v.push(Array(8).fill('')); v[r - 1][c - 1] = x; },
      setFormula: f => { sheet.formulas[r + ',' + c] = f; }
    }),
    appendRow: r => v.push(r.slice()),
    getLastRow: () => v.length
  };
  return sheet;
}

let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('  ✗ ' + m); } else console.log('  ✓ ' + m); };

const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };

if (opt('--cal')) {
  // ── dry run on the real data
  let d = JSON.parse(readFileSync(opt('--cal'), 'utf8')); d = d.content || d;
  const texts = [];
  const find = tabs => { for (const t of tabs) { if (t.tabProperties.title === G.AI_CFG.calendarTab) return t; const c = find(t.childTabs || []); if (c) return c; } };
  const tab = find(d.tabs);
  if (!tab) { console.log('no tab ' + G.AI_CFG.calendarTab); process.exit(1); }
  const text = content => content.map(el => el.paragraph
    ? el.paragraph.elements.map(e => e.textRun ? e.textRun.content : '').join('').replace(/\n$/, '')
    : el.table ? el.table.tableRows.flatMap(r => r.tableCells.map(c => text(c.content))).join('\n') : '').join('\n');
  const all = t => { texts.push(text(t.documentTab.body.content)); (t.childTabs || []).forEach(all); };
  all(tab);
  const sheetRows = [HEAD, ...JSON.parse(readFileSync(opt('--sheet'), 'utf8')).rows.map(([id, title, day]) => [id, title, '', '', '', '', day, ''])];
  const sheet = fakeSheet(sheetRows), log = fakeSheet([]);
  const n = G.aiSyncCore(sheet, log, readFileSync(join(ROOT, 'class-activities.js'), 'utf8'), texts, new Date());
  console.log(`${texts.length} calendar tab(s) read; ${sheetRows.length - 1} Sheet rows; ${n} change(s):`);
  log.v.forEach(r => console.log('  ' + r.slice(1).join('  ')));
  sheet.v.slice(sheetRows.length).forEach(r => console.log('  new row: ' + JSON.stringify(r)));
  process.exit(0);
}

// ── self-test on made-up data
console.log('activity-index self-test');
const src = `window.CLASS_ACTIVITIES = [
  { id: 'ca-10', title: 'Old Song — Play Along', view: 'card', card: { sections: [] } },
  { id: 'ca-63', forUnit: 4, view: 'focus', title: 'Open Chords — Em and Am', steps: [{ chordCharts: ['Em'] }, { chordCharts: ['Em', 'Am'] }] },
  { id: 'ca-64', forUnit: 4, view: 'focus', title: 'Chord Switching — Em to Am (new name)', steps: [] },
  { id: 'ca-65', forUnit: 4, view: 'focus', title: 'Strums Borrowed', steps: [{ strum: { chords: { Em: {}, Am: {} } } }] },
  { id: 'ca-66', forUnit: 4, view: 'focus', title: 'Chord Switching Speed — G and C', steps: [{ chordCharts: ['G', 'C'] }] },
  { id: 'ca-70', forUnit: 4, view: 'card', title: '"Song" - Band — Play Along', card: { sections: [{ notes: [{ note: 'Em' }, { note: 'Am' }, { note: 'Em' }] }, { notes: [{ note: 'D' }] }] } },
  { id: 'ca-71', view: 'card', title: '"Library" - Band — Play Along', card: { sections: [{ notes: [{ note: 'G' }] }] } },
  { id: 'ca-72', view: 'card', title: '"Unused" - Band — Play Along', card: { sections: [] } },
  { id: 'ca-5', forUnit: 2, title: 'Unit 2 thing', steps: [] },
];`;
const cal = [
  'Intro text that names ca-66 before any Day',
  'Day 1 — Em and Am\nLearn skill: ca-63\nPractice: CA-63 again, and ca-10 for review',
  'Day 2 — Switching\nca-64, ca-63',
  'Day 12 — Songs\nPlay together: ca-70 and ca-71',
];
const acts = G.aiLoadActivities(src);
ok(acts.length === 9, 'loads window.CLASS_ACTIVITIES (9)');
const days = G.aiCalendarDays(cal);
ok(JSON.stringify(days['ca-63']) === '[1,2]', 'ca-63 on Days 1, 2 (case-insensitive, once per Day, sorted)');
ok(!days['ca-66'], 'an id above the first Day heading is ignored');
ok(G.aiDayText([]) === 'unplaced' && G.aiDayText([5]) === 'Day 5' && G.aiDayText([2, 9]) === 'Days 2, 9', 'Day text: unplaced / Day 5 / Days 2, 9');
ok(G.aiChords(acts[1]) === 'Em Am', 'chords from chord charts, first-use order');
ok(G.aiChords(acts[3]) === 'Em Am', 'chords from strum chords when no charts');
ok(G.aiChords(acts[5]) === 'Em Am D', 'chords from a card\'s section notes');
ok(G.aiSkill(acts[4]) === 'Switching speed' && G.aiSkill(acts[5]) === 'Song play-along' && G.aiSkill(acts[1]) === 'Open chord shapes', 'skill from the title');

const sheet = fakeSheet([HEAD,
  ['ca-63', 'Open Chords — Em and Am', 'his skill', 'his chords', 'Slides', '', 'Days 1, 2', 'his note'],
  ['ca-64', 'Chord Switching — Em to Am', 'S', 'C', 'Slides', '', 'Day 7', 'N'],
  ['ca-66', 'Chord Switching Speed — G and C', 'S', 'C', 'Slides', '', 'unplaced', ''],
  ['ca-99', 'A row the site no longer has', '', '', '', '', 'Day 3', 'keep me'],
]);
const before = JSON.stringify(sheet.v);
const log = fakeSheet([]);
const n = G.aiSyncCore(sheet, log, src, cal, new Date(2026, 11, 18, 9, 5));
const row = id => sheet.v.find(r => r[0] === id);
ok(row('ca-64')[1] === 'Chord Switching — Em to Am (new name)' && row('ca-64')[6] === 'Day 2', 'existing row: title and Day updated');
ok(row('ca-64')[2] === 'S' && row('ca-64')[3] === 'C' && row('ca-64')[7] === 'N', 'existing row: Skill, Chords, Notes untouched');
ok(JSON.stringify(row('ca-63')) === JSON.stringify(JSON.parse(before)[1]), 'a row already right is untouched');
ok(row('ca-99') && row('ca-99')[7] === 'keep me', 'a row the site lacks is kept');
const added = sheet.v.slice(5).map(r => r[0]).join(',');
ok(added === 'ca-65,ca-70,ca-71', 'adds ca-65, ca-70, ca-71 in id order (not ca-5, ca-10, unscheduled ca-72) — got ' + added);
ok(row('ca-70')[6] === 'Day 12' && row('ca-70')[4] === 'no deck yet' && row('ca-70')[3] === 'Em Am D', 'new row: Day, "no deck yet", chords');
ok(/^=HYPERLINK\("https:\/\/jhoffmanteacher\.github\.io\/guitar-class\/#class-activities\/ca-70","ca-70 on the site"\)$/.test(sheet.formulas[sheet.v.indexOf(row('ca-70')) + 1 + ',6']), 'new row: site link formula in column F');
ok(row('ca-65')[6] === 'unplaced', 'new row with no Day says unplaced');
ok(n === 5 && log.v.length === 5 && log.v[0][0] === '2026-12-18 09:05', 'five changes logged with a time stamp');
const again = G.aiSyncCore(sheet, fakeSheet([]), src, cal, new Date());
ok(again === 0, 'a second run changes nothing');
let threw = false;
try { G.aiPlan(acts, days, [['Id', 'Title']]); } catch (e) { threw = /headers moved/.test(e.message); }
ok(threw, 'refuses when the Sheet headers moved');
console.log(fails ? `${fails} check(s) failed` : 'all checks passed');
process.exit(fails ? 1 : 0);
