/* Activity Index auto-update — a Google Apps Script that lives INSIDE the Sheet
   "0. Unit 4 Activity Index (decks ↔ calendar)" (Extensions → Apps Script). Source of truth: this file in the repo,
   tools/activity-index/activity-index.gs; paste the whole file over Code.gs after any change. Setup and how it
   works: tools/activity-index/README.md. Test it offline: node tools/activity-index/test.mjs.

   Every hour (and from the Sheet's "Activity Index → Update now" menu) it:
     1. reads class-activities.js from main on GitHub (what is on the site),
     2. reads the S2 Calendar tab of the calendar Doc and its sub-tabs ("Tab 6"), and finds which Days name each ca-NN,
     3. adds a row for every Unit activity the Sheet doesn't have yet (id, title, skill, chords, "no deck yet",
        site link, Day), and keeps the Title (col B) and Semester 2 Day (col G) of existing rows up to date.
   It never touches Skill, Chords, Deck or Notes on a row that is already there (those are his), never deletes or moves
   a row, and writes one line per change to a "Sync log" tab.

   The pure functions (no Google calls) at the bottom are what test.mjs runs in Node. */

var AI_CFG = {
  sheetTab: 'Unit 4 activities',
  unit: 4,                 // rows for every activity with forUnit: 4 ...
  firstId: 63,             // ... plus any activity from ca-63 on with no forUnit that the S2 calendar names (a library song used in class)
  calendarDocId: '1SlPb4QoUxB1cv3Lh-TgYy9E3NsFifqtC52Bu23Po4iA',
  calendarTab: 'S2 Calendar',   // read with all its sub-tabs
  source: 'https://raw.githubusercontent.com/jhoffmanteacher/guitar-class/main/class-activities.js',
  siteCard: 'https://jhoffmanteacher.github.io/guitar-class/#class-activities/',
  logTab: 'Sync log'
};

// ───────────────────────────────────────────────────────── Google side (Apps Script only)

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Activity Index')
    .addItem('Update now', 'syncActivityIndexNow')
    .addToUi();
}

/** Run ONCE by hand: asks for permission and starts the hourly update. Safe to run again (no second trigger). */
function setup() {
  var have = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'syncActivityIndex'; });
  if (!have) ScriptApp.newTrigger('syncActivityIndex').timeBased().everyHours(1).create();
  syncActivityIndexNow();
}

function syncActivityIndexNow() {
  var n = syncActivityIndex();
  SpreadsheetApp.getActive().toast(n ? n + ' change(s); see the "' + AI_CFG.logTab + '" tab.' : 'Already up to date.', 'Activity Index', 8);
}

function syncActivityIndex() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return 0;
  try {
    var res = UrlFetchApp.fetch(AI_CFG.source, { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) throw new Error('GitHub answered ' + res.getResponseCode() + ' for class-activities.js');
    var calTexts = aiCalendarTexts_(DocumentApp.openById(AI_CFG.calendarDocId));
    var ss = SpreadsheetApp.getActive();
    var sheet = ss.getSheetByName(AI_CFG.sheetTab);
    if (!sheet) throw new Error('No tab called "' + AI_CFG.sheetTab + '"');
    var log = ss.getSheetByName(AI_CFG.logTab) || ss.insertSheet(AI_CFG.logTab);
    if (log.getLastRow() === 0) log.appendRow(['When', 'Activity', 'Change']);
    return aiSyncCore(sheet, log, res.getContentText(), calTexts, new Date());
  } finally {
    lock.releaseLock();
  }
}

function aiCalendarTexts_(doc) {
  var tab = null;
  (function find(tabs) {
    tabs.forEach(function (t) { if (!tab && t.getTitle() === AI_CFG.calendarTab) tab = t; if (!tab) find(t.getChildTabs()); });
  })(doc.getTabs());
  if (!tab) throw new Error('The calendar Doc has no tab called "' + AI_CFG.calendarTab + '"');
  var out = [];
  (function all(t) { out.push(t.asDocumentTab().getBody().getText()); t.getChildTabs().forEach(all); })(tab);
  return out;
}

// ───────────────────────────────────────────────────────── sheet logic (runs in Apps Script and in test.mjs)

/** sheet/log need only getDataRange().getValues(), getRange(r,c).setValue/setFormula, appendRow. Returns the change count. */
function aiSyncCore(sheet, log, source, calTexts, now) {
  var acts = aiLoadActivities(source);
  var days = aiCalendarDays(calTexts);
  var rows = sheet.getDataRange().getValues();
  var plan = aiPlan(acts, days, rows);
  var stamp = aiStamp(now);
  plan.updates.forEach(function (u) {
    sheet.getRange(u.row, u.col).setValue(u.value);
    log.appendRow([stamp, u.id, u.what + ': "' + u.old + '" → "' + u.value + '"']);
  });
  plan.appends.forEach(function (r) {
    sheet.appendRow([r.id, r.title, r.skill, r.chords, 'no deck yet', '', r.day, '']);
    var n = sheet.getLastRow();
    sheet.getRange(n, 6).setFormula('=HYPERLINK("' + AI_CFG.siteCard + r.id + '","' + r.id + ' on the site")');
    log.appendRow([stamp, r.id, 'Added (' + r.day + ')']);
  });
  return plan.updates.length + plan.appends.length;
}

/** class-activities.js text → window.CLASS_ACTIVITIES. The file only assigns data to window. */
function aiLoadActivities(source) {
  var w = {};
  new Function('window', source)(w);   // eslint-disable-line no-new-func
  if (!Array.isArray(w.CLASS_ACTIVITIES)) throw new Error('class-activities.js did not set window.CLASS_ACTIVITIES');
  return w.CLASS_ACTIVITIES;
}

/** Tab texts → { 'ca-63': [1, 2], ... } (Days that name the id, sorted). A Day starts at a line "Day N — ". */
function aiCalendarDays(texts) {
  var map = {};
  texts.forEach(function (text) {
    var day = 0;
    text.split('\n').forEach(function (line) {
      var m = /^\s*Day (\d+) — /.exec(line);
      if (m) day = +m[1];
      if (!day) return;
      var re = /\b[cC][aA]-(\d+)\b/g, h;
      while ((h = re.exec(line))) {
        var id = 'ca-' + (+h[1]);
        map[id] = map[id] || [];
        if (map[id].indexOf(day) < 0) map[id].push(day);
      }
    });
  });
  Object.keys(map).forEach(function (k) { map[k].sort(function (a, b) { return a - b; }); });
  return map;
}

function aiDayText(list) {
  if (!list || !list.length) return 'unplaced';
  return (list.length === 1 ? 'Day ' : 'Days ') + list.join(', ');
}

function aiSkill(a) {
  var t = a.title || '';
  if (a.view === 'card' || /Play Along/.test(t)) return 'Song play-along';
  if (/^Finger Gym/.test(t)) return 'Finger Gym';
  if (/^Open Chords/.test(t)) return 'Open chord shapes';
  if (/^Chord Switching Speed/.test(t)) return 'Switching speed';
  if (/^Chord Switching/.test(t)) return 'Chord switching';
  if (/Strum/.test(t)) return 'Strumming';
  return '';
}

/** Chord names in first-use order: a card's section notes; a step activity's chord charts, else its strum chords. */
function aiChords(a) {
  var out = [];
  function add(n) { if (n && out.indexOf(n) < 0) out.push(n); }
  if (a.card) {
    (a.card.sections || []).forEach(function (s) { (s.notes || []).forEach(function (n) { add(n.note); }); });
    return out.join(' ');
  }
  (a.steps || []).forEach(function (s) { (s.chordCharts || []).forEach(add); });
  if (!out.length) (a.steps || []).forEach(function (s) { if (s.strum && s.strum.chords) Object.keys(s.strum.chords).forEach(add); });
  return out.join(' ');
}

function aiIdNum(id) { var m = /^ca-(\d+)$/.exec(String(id).trim()); return m ? +m[1] : -1; }

/** Which activities belong on the Sheet, and what to add / change. rows = the Sheet's values (row 1 = headers). */
function aiPlan(acts, days, rows) {
  var head = rows[0] || [];
  var colTitle = head.indexOf('Title (as on the site)'), colDay = head.indexOf('Semester 2 Day');
  if (head[0] !== 'Activity' || colTitle < 0 || colDay < 0) throw new Error('The Sheet headers moved: expected Activity, Title (as on the site) … Semester 2 Day');
  var have = {};
  for (var r = 1; r < rows.length; r++) { var id = String(rows[r][0]).trim(); if (id) have[id] = r; }
  var updates = [], appends = [];
  acts.forEach(function (a) {
    var n = aiIdNum(a.id);
    var mine = a.forUnit === AI_CFG.unit || (a.forUnit == null && n >= AI_CFG.firstId && days[a.id]);
    if (!mine) return;
    var day = aiDayText(days[a.id]);
    if (have[a.id] == null) {
      appends.push({ id: a.id, title: a.title, skill: aiSkill(a), chords: aiChords(a), day: day });
      return;
    }
    var row = rows[have[a.id]];
    if (String(row[colTitle]) !== a.title) updates.push({ row: have[a.id] + 1, col: colTitle + 1, id: a.id, what: 'Title', old: row[colTitle], value: a.title });
    if (String(row[colDay]) !== day) updates.push({ row: have[a.id] + 1, col: colDay + 1, id: a.id, what: 'Day', old: row[colDay], value: day });
  });
  appends.sort(function (x, y) { return aiIdNum(x.id) - aiIdNum(y.id); });
  return { updates: updates, appends: appends };
}

function aiStamp(d) {
  function p(x) { return (x < 10 ? '0' : '') + x; }
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}
