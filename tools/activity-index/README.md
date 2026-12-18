# Activity Index auto-update

Keeps the Google Sheet **"0. Unit 4 Activity Index (decks ↔ calendar)"**
(`1lrA6OfWodnDjL-4_eY_fCgtwGwYWKagtF35TnGP6954`, tab "Unit 4 activities") in step with the site and the S2 calendar,
so nobody adds rows or Days by hand (Jonathan, 2026-12-18).

The code is a Google Apps Script that runs inside the Sheet, not on GitHub: it needs no keys or secrets, and it runs
whether or not a Claude session is open. This folder is its source of truth.

| File | What |
|---|---|
| `activity-index.gs` | The whole script. Paste it over `Code.gs` in the Sheet's Apps Script editor. |
| `test.mjs` | Runs the same script in Node with a fake Sheet. `node tools/activity-index/test.mjs` = self-test; `--cal <read_doc dump> --sheet <json>` = dry run on the real data. |

## What it does (every hour, and from the Sheet menu "Activity Index → Update now")

1. Reads `class-activities.js` from `main` on GitHub (raw.githubusercontent.com), so "on the site" = landed on main.
2. Reads the calendar Doc's **S2 Calendar** tab and every sub-tab under it ("Tab 6"). A Day starts at a line
   `Day N — `; every `ca-NN` after it, up to the next Day line, counts for that Day.
3. Rows that belong on the Sheet: every activity with `forUnit: 4`, plus any activity from ca-63 on with no
   `forUnit` that the S2 calendar names (a library song used in class).
4. A missing row is added at the bottom: Activity, Title, Skill (from the title), Chords (chord charts, strum chords
   or a card's section notes, first-use order), Deck = "no deck yet", Site card link, Semester 2 Day, Notes blank.
5. An existing row gets its **Title (B)** and **Semester 2 Day (G)** rewritten when they differ. Skill, Chords, Deck,
   Site card and Notes on an existing row are never touched; no row is ever deleted or moved.
6. Day text follows his rule (2026-12-11): `Day 5`, `Days 2, 9`, or `unplaced` when no Day names the id. No dates.
7. Each change is one line on a **Sync log** tab (time, activity, what changed).

If the header row changes (column names "Activity", "Title (as on the site)", "Semester 2 Day"), the script stops
with an error instead of writing into the wrong column.

## One-time setup (Jonathan, about 2 minutes)

1. Open the Sheet → **Extensions → Apps Script**.
2. Select everything in `Code.gs`, delete it, and paste the whole of `activity-index.gs`
   ([raw link](https://raw.githubusercontent.com/jhoffmanteacher/guitar-class/main/tools/activity-index/activity-index.gs)). Save.
3. In the function box at the top choose **setup**, press **Run**, and allow the permissions it asks for (read the
   calendar Doc, edit this Sheet, fetch from GitHub, run on a timer). Google shows "unverified app" for your own
   script: Advanced → Go to (project name).
4. Back in the Sheet: a toast says what changed, and the "Activity Index" menu appears after a reload.

Running `setup` again is safe: it never makes a second timer.

## After a change to the script

Edit `activity-index.gs` here, run `node tools/activity-index/test.mjs`, land it, then paste the new file over
`Code.gs` again (the timer keeps working; no new setup). For a Unit 5 tab, change `AI_CFG`
(`sheetTab`, `unit`, `firstId`).
