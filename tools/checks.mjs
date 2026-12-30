#!/usr/bin/env node
/* ════════════════════════════════════════════════════════════════════
   Guitar Class — pre-push checks  (zero dependencies, Node 18+)

   Three safeguards, run before every push (see CLAUDE.md workflow):

     1. VALIDATE  — loads every module-N.js the same way the browser does
                    and checks each Set has the fields the app needs, so a
                    stray comma or missing field is caught here instead of
                    breaking the live site for students.

     2. LINKS     — checks every external YouTube / Google-Docs link still
                    resolves (YouTube via the oEmbed endpoint). Catches the
                    dead-link rot that used to need a manual audit.

     3. SW BUMP   — sets sw.js's CACHE_VERSION to a fingerprint of the
                    cached files' contents. Because the version *is* the
                    fingerprint, it changes automatically whenever a shell
                    file changes and never when nothing changed — no more
                    remembering to bump it by hand.

   USAGE
     node tools/checks.mjs            validate + bump SW + check links
     node tools/checks.mjs --skip-links   validate + bump SW  (fast)
     node tools/checks.mjs --check        verify only, change nothing
                                          (exit 1 if SW version is stale)
     node tools/checks.mjs --live     POST-push only: fetch the live site's
                                      sw.js and confirm its CACHE_VERSION
                                      matches local — catches a failed or
                                      still-running GitHub Pages deploy.
                                      Runs alone (no other checks).
                                      Every public file (backing tracks
                                      sampled), against the commit:
                                      node tools/live-files.mjs (GitHub runs
                                      it after each deploy and daily).

   Exit code is non-zero if anything fails, so a push can be aborted.
   ════════════════════════════════════════════════════════════════════ */

/* WHERE THE CHECKS LIVE (2026-12-05). This file was one 26,389-line file; it is now cut into one file per
   area under tools/checks/. Every check, its number, heading and order, the output and the exit code are as
   before. This file is the entry point: it runs every section in its fixed order (main(), at the end), prints
   the verdict and sets the exit code, runs the 1dl–1do "never" rules, and holds the pins other tools rewrite
   by regex IN THIS FILE (below the imports). A message that says "update X in checks.mjs" means this file or
   the area file that uses X:  grep -n "X" tools/checks.mjs tools/checks/*.mjs
   Section ids by file (in each file's own order; the run order is main()'s):
     checks/lib.mjs              (no section: shared code)
     checks/core.mjs             1g 1u 0 0b 1af 1ao 1bs 1ff
     checks/modules.mjs          1 1r 1ad 1ae 1c 1h 1ap 1at 1au 1av 1p 1b
     checks/activities.mjs       1d 1bi 1y 1l 1ah
     checks/i18n.mjs             1e 1dp 1f 1bc/1bd 1bp
     checks/wording.mjs          1j 1k 1n 1n2 1br 1m 1w 1w-t 1w2 1i
     checks/style.mjs            1o 1s 1t 1t2 1fb 1t3 1aj
     checks/journey.mjs          1v 1x 1q 1z 1al 1ab 1ab3 1ab2 1ac 1aa
     checks/console.mjs          1ai 1cf 1ch 1fv 1fu 1gl 1gm 1gn 1go
     checks/audio.mjs            1ak 1bk 1dz 1bj 1bu 1ev 1fw 1dx 1dy 1en 1em
     checks/content.mjs          1am 1aq 1ar 1ar2 1as 1an 1aw 1ax 1ay 1az 1ba 1bb 1be
     checks/cards.mjs            1bf 1gj 1gk 1eb 1fe 1fc 1fj 1ft 1fm 1db 1ct 1cr2 1cr
     checks/card-views.mjs       1cc 1er 1bf2 1bv
     checks/activities-page.mjs  1cs 1cq 1eo 1ds
     checks/layout.mjs           1df 1ej 1ek 1el 1ei 1da 1cz 1eu 1et 1es
     checks/drills.mjs           1cd 1cn 1fi 1fs 1gp 1co
     checks/songs.mjs            1by 1bz 1fa 1bq 1bn 1bm 1bg 1bh
     checks/save.mjs             1bo 1bw 1bl
     checks/live.mjs             1cb 1cw 1cm 1dk 1cu 1ey 1ez 1ga 1gb 1fd 1gc 1di
     checks/coach-verdicts.mjs   1ca 1ck 1du 1ew
     checks/coach-run.mjs        1cx 1ag 1fg 1ep 1ck 1cy 1ex 1gh
     checks/coach-strum.mjs      1eh 1gi 1cl
     checks/privacy.mjs          1dt 1ee 1de 1dr 1ec 1dc 1dd 1gq
     checks/practice-minutes.mjs 1dj 1cg
     checks/tooling.mjs          1fh 1cv 1dw 1eq 1ed 1ea 1gg
     checks/lyrics.mjs           1gd
     checks/linked-games.mjs     1gr
     checks/fingerview.mjs       1ge
     checks/sw.mjs               2 1cp 3 1ce 1bt
     checks.mjs (this file)      1dl 1dm 1dn 1do, and the pins of 1ap, 1ct, 1cs, 1bv and 1dz */

import { checkKeysAgainstBase, checkFirestoreWrites, checkRulesPaste, checkKeptThings,
  LET_THROUGH } from './never-blocks.mjs';
import vm from 'node:vm';
import { ROOT, CHECK_ONLY, SKIP_LINKS, LIVE_ONLY, C, ok, warn, err, head, TALLY, quietEnd } from './checks/lib.mjs';
import { checkDuplicateGlobals, checkLazyHandlers, syntaxCheck, renderCheck } from './checks/core.mjs';
import { validateModules } from './checks/modules.mjs';
import { validateClassActivities, checkVisibilityParity } from './checks/activities.mjs';
import { checkI18nParity, checkSpanishDrift, checkMissingI18nKeys, checkCaButtonNamesAndPaper,
  checkEnglishTermsInSpanish } from './checks/i18n.mjs';
import { checkNumberedStrings, checkBlockedTabSites, checkRetiredStationWording, checkStationNames,
  checkGoneUiPointers, checkNarrativeLeadIns, checkSlangPhrasing, readTakeToSongSwitch, checkTeacherSpeak,
  checkJourneyLickLabels, checkWatchRanges } from './checks/wording.mjs';
import { checkTabNoScroll, checkContrast, checkJourneyThemeDrift, checkFabToolsThemeDrift, checkDesignValues,
  checkJourneyPopupMarkup, checkBoardModuleColours } from './checks/style.mjs';
import { checkFigureDimensions, checkOrphanAssets, checkJourneyTabCards, checkTabAsciiAlignment,
  checkTabAsciiEnglish, checkJourneyLayers, checkSkillJourneyLinks, checkModuleJourneyLayers,
  checkVisibleHelperUsage, checkGateSafeNav } from './checks/journey.mjs';
import { checkConfigWriteGuard, checkRosterSkipsTrainerStub, checkSongPopularity, checkConsoleListReads,
  checkUsageCounts, checkTodayPage, checkFindAndPanel, checkRailNav, checkWhoPeriodAndCards } from './checks/console.mjs';
import { checkBackingSnippets, checkSiteMadeClick, checkSongFiles, checkGuitarNotes, checkBackingLoudness,
  checkSheetAlign, checkSheetText, checkSongFilesLoader, checkSongFilesConsole, checkSongBuilder,
  checkBuiltSongs } from './checks/audio.mjs';
import { checkActivitySize, checkHappyBirthdayRhythm, checkShortResponseBudget, checkChallengeGotItBudget,
  checkDaily5Switch, checkBareWatchSteps, checkUnbalancedInlineP, checkStrumLineGaps, checkBeatsClaimMatchesTab,
  checkCureChorusOrder, checkJourneyButtonLastStep, checkFourStepsAndPaging,
  checkJourneyGuitarToggle } from './checks/content.mjs';
import { checkPracticeCards, checkBuilderParts, checkSameChordsCaptions, checkLoopSpeed, checkSongHelp, checkSpeedLadder, checkReleaseDay, checkRecordCompare,
  checkMemoryFade, checkCardKeysAndTickPop, checkNoChecklist, checkFullscreenBack,
  checkFoldedActivity } from './checks/cards.mjs';
import { inOwnViews, checkRecordingVersions, checkSongsOpenOnLoad, checkCardViews, checkSheetCards,
  checkChordGridCards } from './checks/card-views.mjs';
import { checkOneLineDirections, checkTodayByDate, checkKeepToday,
  checkSinceLastVisit } from './checks/activities-page.mjs';
import { checkSiteFill, checkNoClickMidSeek, checkJourneySaveRetry, checkManageLayout, checkGamesGroups,
  checkTitleHeadings, checkSignInAccountChooser, checkRailDefault, checkLessonTwoCol,
  checkSongTiles } from './checks/layout.mjs';
import { checkNoteCallPower, checkChordCall, checkEcho, checkSpot, checkTuneQuiz, checkPowerName } from './checks/drills.mjs';
import { checkPowerChordPopups, checkPendingFileSwitch, checkSongLibrary, checkJourneyRetired, checkCardCaptionWords,
  checkRepCountParity, checkJourneySlowBpmLabels } from './checks/songs.mjs';
import { checkLoadFailedMaps, checkJourneyReadySave, checkPeekSavesNothing } from './checks/save.mjs';
import { checkLiveQuizTimerRepaint, checkLiveQuizAutoReveal, checkLiveQuizNoNames, checkLiveGamesList,
  checkLiveQuizPcNameNoLeak, checkLiveChanges, checkLiveHilo, checkLiveStrum, checkLiveSpot, checkLiveSaw,
  checkStopLoopLiveHold, checkLiveQuizHideNames } from './checks/live.mjs';
import { checkCoachVerdicts } from './checks/coach-verdicts.mjs';
import { checkToneTest, checkChordBlitzRanks, checkCoachNotesDecide, checkClampedSteps, checkCountIn, checkMicStart,
  checkCoachTakeSave, checkFretRunner } from './checks/coach-run.mjs';
import { checkStrumCheck, checkTestTakes, checkPwTakeEvaluator } from './checks/coach-strum.mjs';
import { checkRulesSchoolGate, checkRemoveOne, checkSiteErrors, checkSongRequests, checkPrivacyNotice,
  checkNoStudentDataHook, checkMicZipsAnonymous, checkPdfNoEval } from './checks/privacy.mjs';
import { checkWeekendStreaks, checkPracticeMinutes } from './checks/practice-minutes.mjs';
import { checkChromeWall, checkPartSizes, checkReviewLabels, checkTwiceEncoded, checkPracticeCopy,
  checkPlantAFault, checkA11yRatchetPin } from './checks/tooling.mjs';
import { checkLyricsPage } from './checks/lyrics.mjs';
import { checkFingerView } from './checks/fingerview.mjs';
import { checkLinkedGames } from './checks/linked-games.mjs';
import { checkLinks, bumpServiceWorker, liveCheck } from './checks/sw.mjs';

/* ── Pins that other tools read or rewrite in THIS file, by regex, so they stay here (their checks import them):
     FROZEN_MC_THROUGH_MODULE, FROZEN_MC_FINGERPRINTS (1ap)   tools/never-blocks.mjs reads them (also from older
                                                              commits), tools/never-blocks-selftest.mjs edits them
     NO_CHECKLIST_CARDS / _EXTRA (1ct), ONE_LINE_2A (1cs),    tools/new-playalong.mjs moves them
     CHORD_GRID_CARDS (1bv)
     SONG_FILES_PIN (1dz)                                     tools/song-files.mjs moves it
   Keep each one a plain `const NAME = …` at the start of its line. ── */

/* ════════════════════════════════════════════════════════════════════
   1ap. FROZEN KEYED MCs — a KEYED multiple-choice (a `response:
   { type:'mc' }` on a lesson step) persists the chosen choice's TEXT,
   not its index. Reword a choice after a student has picked it and
   their stored answer matches nothing on the card any more: it renders
   as "answered, nothing selected", and there is no way to tell from
   the data that it was ever right.

   So every keyed MC in Modules 1..FROZEN_MC_THROUGH_MODULE is pinned
   by a fingerprint of its `choices` + `choices_es` + `answer`. Change
   one character and this check goes red with the reason, rather than
   the damage showing up weeks later in a student's progress page.

   The practice-panel MC on a skill is NOT covered here — it stores the
   index, so its wording is free to change and its ORDER is what must
   not. That one is a review-time rule, not a mechanical one.

   ── RAISE THE CONSTANT AS THE CLASS ADVANCES ──
   FROZEN_MC_THROUGH_MODULE is "the furthest module a student has
   reached". Ask Jonathan which module the class is in and raise it —
   then re-run with --check and paste the printed fingerprints in, in
   the same commit. It is NEVER lowered, and no fingerprint is ever
   removed: module progress is never wiped (Jonathan, 2026-11-13:
   "modules do not reset for students unless i do it. everything else
   will reset"), so a module the class has passed keeps its stored
   answers for good. checks.mjs 1dl refuses a push that lowers it or
   drops a fingerprint the base had.

   Modules 3–6 were reworded on 2026-09-19 (the quiz-giveaways work
   order) precisely because nobody had reached them yet. Module 3 was
   pinned on 2026-10-01, a day AHEAD of the class: until that day a
   locked-out student could tap a quiz choice in a set's read-only
   preview and have it saved (app.js, isPeekedResponseKey), so "nobody
   has answered these" could not be taken on trust for the next module
   up. Since 2026-11-13 that next module's keyed quizzes are frozen
   automatically (rule-zero-proof's FREEZE_AHEAD, checks.mjs 1dl), so
   raise this number when the class ENTERS a module.
   ════════════════════════════════════════════════════════════════════ */
const FROZEN_MC_THROUGH_MODULE = 4;   // the class enters Module 4 (Jonathan, 2026-12-17: "set module 4 as default starting module for all existing students"); was 3 (2026-10-01), 2 (2026-09-19)
const FROZEN_MC_FINGERPRINTS = {
  'w1·b·sec0·step2': '668fc32b5e8cc516',
  'w1·b·sec1·step0': '81a193a1701dd036',
  'w1·b·sec2·step0': 'be803497cbcb926f',
  'w2·b·sec0·step0': '07296b3215c43902',
  'w2·b·sec0·step1': '4a352ae8bc9b434e',
  'w2·b·sec0·step2': '6fec4f7b9d504ef1',
  'w2·b·sec0·step3': '80edeb91da013eb5',
  'w2·b·sec0·step4': 'aa2ba845ff4a35ac',
  'w2·b·sec0·step5': '7618d4b79e83cf67',
  'w2·b·sec1·step2': '68d619ef15c36c30',
  'm2w1·b·sec0·step0': '0f4f02095d20caf3',
  'm2w1·b·sec2·step0': '5ae4ee8377ad36f1',
  'm2w1·c·sec1·step1': '8035342978401bd1',
  'm2w1·c·sec2·step1': '81880d91285378b8',
  'm2w2·b·sec0·step1': '2b8df432062bf537',
  'm2w2·b·sec0·step2': '69a47fa1e26ece32',
  'm2w2·b·sec1·step1': '1ab25779aa2ef868',
  'm2w2·c·sec0·step3': '77eba66498d9971c',
  'm2w2·c·sec1·step4': '4c1583f324c81209',
  // Module 3 — pinned 2026-10-01, the day before the class reached it.
  'm3w1·b·sec0·step0': 'c96a4e8a77c9b746',   // 2026-10-19 reworded twice with renamedChoices (Jonathan)
  'm3w1·b·sec1·step1': '56086620b6ae5dc1',
  'm3w1·c·sec2·step1': '132d5423a393f611',   // 2026-10-19 added after Module 3 opened (Jonathan)
  'm3w1·c·sec4·step0': '982ff1050e4ee042',
  'm3w2·b·sec0·step0': '1a402410b40720f2',
  'm4w1·b·sec0·step0': '73c2779929bed61d',
  'm4w1·c·sec7·step0': '15527e4867bb9015',
  'm4w2·b·sec0·step0': '8604bbd100fcedd4',
  'm4w2·b·sec0·step2': '447f826bcf18ca5b',
  'm4w3·b·sec0·step0': '774f8d301c3fa0a7',
  'm4w3·b·sec0·step1': '4db1437a117ce056',
  'm4w4·b·sec0·step1': '04470834cc4b96cf',
};
const NO_CHECKLIST_CARDS = 48, NO_CHECKLIST_EXTRA = 42;   // 2026-12-16: extra +2, ca-94 (Middle of the Road) on the Songs page (EN + ES). 2026-12-14: extra +2, ca-93 (Maggot Brain) on the Songs page (EN + ES). 2026-12-13: cards -6, ca-38, ca-44 and ca-45 retired into their whole-song cards' Lyrics/Chords views (EN + ES). 2026-12-12: cards +2, ca-90 (Just Like Heaven, EN + ES). 2026-12-10: cards +2, ca-89 (Ain't No Sunshine, EN + ES). 2026-12-08: cards +2, ca-88 (I Was Made For Lovin' You, EN + ES). 2026-12-03: cards +2, ca-79 (Highway to Hell, EN + ES). 2026-12-03: cards +2, ca-78 (Bad Moon Rising, EN + ES). 2026-12-03: cards +2, ca-77 (Stand By Me, EN + ES). 2026-12-03: cards +2, ca-76 (Cielito Lindo, a class activity: library false) (EN + ES). 2026-12-02: ca-62 (Let It Be) moved to the Songs page: cards -2, extra +2. 2026-12-01: extra +6, ca-59..ca-61 on the Songs page (EN + ES); cards +2, ca-62. 2026-12-01: -2, ca-56 deleted (EN + ES). 2026-11-30: extra +2, ca-58 on the Songs page (EN + ES). 2026-11-26: +2, ca-56, the memory fade (EN + ES). 2026-11-24: +2, ca-54 (EN + ES)
const ONE_LINE_2A = 848, ONE_LINE_2C = 46, DRILL_SCREENS = 146;   // 2026-12-22: 2A +8 (ca-101, Tuning Part 2: intro and 4 steps; ca-92's quiz step has no text), drill screens +2 (the tuning quiz). 2026-12-16: 2A +8, ca-94 (Middle of the Road): intro, the card's and the Lyrics view's directions (EN + ES). 2026-12-14: 2A +8, ca-93 (Maggot Brain): intro, the card's and the Lead part's directions (EN + ES). 2026-12-13: 2A -18, ca-38, ca-44 and ca-45 retired into ca-29, ca-30 and ca-33's Lyrics/Chords views (their own strings, EN + ES). 2026-12-12: 2A +10, ca-92 (Tuning Simulator): intro and four step texts (EN + ES). 2026-12-12: 2A +10, ca-90 (Just Like Heaven): intro, intro_power, the card's and the Lyrics view's directions (EN + ES). 2026-12-12: 2A +10, ca-91 (Open Chords — The Easy F): its intro and four step texts (EN + ES). 2026-12-10: 2A +10, ca-89 (Ain't No Sunshine): intro, intro_power, the card's and the Lyrics view's directions (EN + ES). 2026-12-08: 2A -4, ca-34 merged into ca-35 (its intro and intro_power, EN + ES; its step texts moved with it). 2026-12-08: 2A +10, ca-88 (I Was Made For Lovin' You): intro, intro_power, the card's and the Lyrics view's directions (EN + ES). 2026-12-07: 2A +32, ca-85 to ca-87 (Finger Gyms 7 to 9): each intro and step text (EN + ES). 2026-12-03: 2A +10, ca-79 (Highway to Hell): its intro, intro_power and three check texts (EN + ES). 2026-12-03: 2A +10, ca-78 (Bad Moon Rising): its intro, intro_power and three check texts (EN + ES). 2026-12-03: 2A +10, ca-77 (Stand By Me): its intro, intro_power and three check texts (EN + ES). 2026-12-03: 2A +10, ca-76 (Cielito Lindo Play Along): its intro, intro_power and three check texts (EN + ES). 2026-12-03: 2A +176, the Unit 4 (Open Chords) step ladders, each intro and step text (EN + ES): ca-63, ca-64, ca-66, ca-72 (chord shapes and Em to Am, +38), ca-65, ca-70, ca-71 (strum patterns, +30), ca-67, ca-68, ca-69 (the "Stand By Me" chords, +28), ca-73, ca-74, ca-75 (the other songs' chords, +30), ca-80..ca-84 (Chord Switching Speed, +50). 2026-12-01: 2A -6, ca-56 deleted (its intro and two check texts, EN + ES). 2026-11-30: 2A +8, ca-58: its intro and three check texts (EN + ES). 2026-11-28: 2C +4, screens +4, ca-57 (Spot the mistake): spot.introNotes and spot.introChords, and its two drill screens (EN + ES). 2026-11-26: 2A +6, 2C +2, ca-56 (the memory fade): its intro and two check texts, and ca.fadeDirections (EN + ES). 2026-11-26: +2, +2, +2, ca-55 (Echo): its intro, the echo.intro line and its one drill screen (EN + ES). 2026-11-24: +6, ca-54's intro and two check texts (EN + ES; it had three checks until the same day). 2026-11-17: -2, ca-53's A5 step removed (EN + ES). 2026-11-16: +8, ca-53's intro and three step texts (EN + ES), the chorus strum pattern. 2026-11-14: +2, ca-52's one step text (EN + ES)
const CHORD_GRID_CARDS = ['ca-29', 'ca-30', 'ca-32', 'ca-33', 'ca-35', 'ca-36', 'ca-37', 'ca-39', 'ca-40', 'ca-41', 'ca-42', 'ca-51', 'ca-58', 'ca-59', 'ca-60', 'ca-61', 'ca-62', 'ca-76', 'ca-77', 'ca-78', 'ca-79', 'ca-88', 'ca-89', 'ca-90', 'ca-94', 'ca-95', 'ca-96', 'ca-97', 'ca-98', 'ca-99', 'ca-100', 'ca-102', 'ca-103'];   // 2026-12-16: ca-94 (Middle of the Road). 2026-12-12: ca-90 (Just Like Heaven). 2026-12-10: ca-89 (Ain't No Sunshine). 2026-12-03: ca-76 to ca-79 (the Unit 4 Play Along cards: Cielito Lindo, Stand By Me, Bad Moon Rising, Highway to Hell). 2026-11-30: ca-58 (the Watchtower strum pattern) on, like ca-40. ca-56 (2026-11-26 to 2026-11-30) left: its memory fade is on ca-54's lyric sheet now
const SONG_FILES_PIN = 65;   // 59 -> 61 (2026-12-17): Iris's one file and its lyrics sheet (ca-100; listed ahead of the card so they can be uploaded first); 57 -> 59 (2026-12-17): Let's Go's one file and its lyrics sheet (ca-99; listed ahead of the card so they can be uploaded first); 55 -> 57 (2026-12-17): Intro's one file and its lyrics sheet (ca-98; listed ahead of the card so they can be uploaded first); 53 -> 55 (2026-12-17): Francés Limón's one file and its lyrics sheet (ca-97; listed ahead of the card so they can be uploaded first); 51 -> 53 (2026-12-17): Island in the Sun's one file and its lyrics sheet (ca-96; listed ahead of the card so they can be uploaded first); 49 -> 51 (2026-12-17): Everlong's one file and its lyrics sheet (ca-95; listed ahead of the card so they can be uploaded first); 47 -> 49 (2026-12-16): Middle of the Road's one file and its lyrics sheet (ca-94; listed ahead of the card so they can be uploaded first); 48 -> 47 (2026-12-14): the shifted Maggot Brain copy dropped once the card plays the as-recorded one; 47 -> 48 (2026-12-14): Maggot Brain re-cut with NO pitch shift (Jonathan: the shifted copy sounded bad and sped up), listed ahead of the switch; 46 -> 47 (2026-12-14): Maggot Brain's one file (listed ahead of the card so it can be uploaded first); 44 -> 46 (2026-12-12): Just Like Heaven's one file and its lyrics sheet (listed ahead of the card so they can be uploaded first); 43 -> 44 (2026-12-11): Ella's lyrics sheet (a .pdf, listed ahead of ca-39's Lyrics view so it can be uploaded first); 41 -> 43 (2026-12-10): Ain't No Sunshine's one file and its lyrics sheet (ca-89; listed ahead of the card so Jonathan can upload them first); 40 -> 41 (2026-12-08): Bad Moon Rising's lyrics sheet (a .pdf, listed ahead of ca-78's Lyrics view so Jonathan can upload it first); 39 -> 40 (2026-12-08): Seven Nation Army's lyrics sheet (a .pdf, listed ahead of ca-31's Lyrics view so Jonathan can upload it first); 37 -> 39 (2026-12-08): I Was Made For Lovin' You's one file and its lyrics sheet (ca-88); 33 -> 36 (2026-12-07): Highway to Hell's Guitar switch and Slow files (rhythm-down 116 from Jonathan's no-rhythm-guitar export; rhythm-down and full at 99); 32 -> 33 (2026-12-07): Let It Be's lyrics sheet (a .pdf, ca-62's Lyrics view, Jonathan's chart); entries on the SONG_FILES list (app/songfiles.js); none switched in Step 1; 0 -> 18 (2026-11-17, step 2a): the 18 practice-card files, all awaitingSwitch; 19 -> 27 (2026-12-02): the 8 Watchtower files, awaitingSwitch until the Journey page can play a private song; 27 -> 28 (2026-12-03): Stand By Me's one file (ca-77), the same bytes as the built song sb-standbyme's stored copy under an id of its own; 28 -> 30 (2026-12-03): Bad Moon Rising's one file (ca-78) and Highway to Hell's (ca-79); 30 -> 31 (2026-12-07): Stand By Me's lyrics sheet (a .pdf, ca-77's Lyrics view, Jonathan's chart); 31 -> 32 (2026-12-07): Highway to Hell's lyrics sheet (a .pdf, ca-79's Lyrics view, Jonathan's chart retyped as text)
export { FROZEN_MC_THROUGH_MODULE, FROZEN_MC_FINGERPRINTS, NO_CHECKLIST_CARDS, NO_CHECKLIST_EXTRA, ONE_LINE_2A,
  ONE_LINE_2C, DRILL_SCREENS, CHORD_GRID_CARDS, SONG_FILES_PIN };


/* ════════════════════════════════════════════════════════════════════
   1dl / 1dm / 1dn / 1do. CLAUDE.md's "Never, whatever the task says" list,
   enforced (Jonathan, 2026-11-13: "Automatic blocks for the 'never' rules.
   Today those are instructions; a block can't be forgotten."). The checks
   live in tools/never-blocks.mjs (its header says what each one reads, and
   `node tools/never-blocks.mjs --self-test` plants every forbidden edit and
   its allowed near-misses in a scratch worktree):
     1dl  a module change is run through tools/rule-zero-proof.mjs against the
          push's base: no section or step moves, no keyed quiz is reworded
          (choices or English prompt) in Modules 1..FROZEN_THROUGH or the next
          one; a revert of a change committed under 24 hours ago passes
          loudly; FROZEN_THROUGH = 1ap's number, and neither is ever lowered
     1dm  only the pinned places write progress/…, the console never does;
          config/class is written only inside teacherWriteConfig() (every
          script a page loads read as code, paths folded)
     1dn  a firestore.rules change fails at the push (GC_CHECKS_STAGE=push:
          the pre-push hook, GitHub) until RULES-PASTE.md names its paste
     1do  "the cure"'s bytes, the switched-off Daily 5 and Take It to a Song
          (fingerprinted), and the deleted student tour stay as they are
   The base is GC_CHECKS_BASE (GitHub: the push's `before`), else where this
   branch left origin/main. A refusal is never silenced by an allowlist.
   ════════════════════════════════════════════════════════════════════ */
function checkNeverRules(sets) {
  const show = (title, lines) => {
    head(title);
    for (const l of lines) {
      if (l.kind === 'ok') ok(l.text);
      else if (l.kind === 'err') { err(l.text); TALLY.problems++; }
      else if (l.kind === 'warn') { warn(l.text); if (!/^firestore\.rules changed:/.test(l.text)) TALLY.warnings++; }
      else console.log(`  ${l.text}`);
    }
  };
  const guard = f => { try { return f(); } catch (e) { return [{ kind: 'err', text: `could not run: ${e && e.stack ? e.stack.split('\n').slice(0, 2).join(' ') : e}` }]; } };
  show('1dl. Never move a section or step, never reword a frozen keyed quiz (rule-zero-proof against the push\'s base)', guard(() => checkKeysAgainstBase(ROOT, { frozenMcThrough: FROZEN_MC_THROUGH_MODULE })));
  show('1dm. Never write progress/{uid} from the console; config/class only through teacherWriteConfig() (read as code)', guard(() => checkFirestoreWrites(ROOT)));
  show('1dn. Never change firestore.rules without telling Jonathan it needs a console paste', guard(() => checkRulesPaste(ROOT)));
  show('1do. Never re-level "the cure", delete what is switched off, or resurrect the deleted student tour', guard(() => checkKeptThings(ROOT, { sets })));
}

(async function main() {
  if (LIVE_ONLY) {
    console.log(`${C.bold}Guitar Class — post-push live check${C.reset}`);
    const status = await liveCheck();
    console.log('');
    console.log(`${C.dim}      This compares one line. Every public file (backing tracks sampled): node tools/live-files.mjs\n      (GitHub runs it after each deploy and once a day: .github/workflows/live-files.yml).${C.reset}`);
    if (status === 'ok') { ok('deploy confirmed.'); return; }
    err(status === 'unreachable'
      ? 'could NOT confirm the deploy (live site unreachable) — retry when online.'
      : 'live site does not match — see above.');
    process.exit(1);
  }
  console.log(`${C.bold}Guitar Class — pre-push checks${C.reset}${CHECK_ONLY ? `  ${C.dim}(check-only)${C.reset}` : ''}`);
  syntaxCheck();
  const { sets: rcSets, ctx: rcCtx } = renderCheck() || {};
  validateModules();
  validateClassActivities();
  const i18nTable = checkI18nParity();
  checkSpanishDrift();
  checkMissingI18nKeys(i18nTable);
  checkDuplicateGlobals();
  checkLazyHandlers();
  checkWatchRanges();
  checkNumberedStrings();
  checkBlockedTabSites();
  checkNarrativeLeadIns();
  checkSlangPhrasing();
  checkTeacherSpeak(rcSets, rcCtx ? vm.runInContext('typeof journeySongsFor === "function" ? journeySongsFor : null', rcCtx) : null, rcCtx ? readTakeToSongSwitch(rcCtx) : null);
  checkJourneyLickLabels();
  checkRetiredStationWording();
  checkStationNames();
  checkGoneUiPointers();
  checkTabNoScroll();
  checkContrast();
  checkJourneyThemeDrift();
  checkFabToolsThemeDrift();
  checkDesignValues();
  checkJourneyPopupMarkup();
  checkJourneyTabCards();
  checkTabAsciiAlignment();
  checkTabAsciiEnglish();
  checkJourneyLayers();
  checkModuleJourneyLayers(rcSets, rcCtx);
  checkSkillJourneyLinks(rcSets, rcCtx);
  checkGateSafeNav();
  checkVisibleHelperUsage();
  checkFigureDimensions(rcCtx);
  checkOrphanAssets();
  checkVisibilityParity();
  checkChordBlitzRanks();
  checkConfigWriteGuard();
  checkBoardModuleColours();
  checkBackingSnippets();
  checkActivitySize();
  checkBareWatchSteps();
  checkHappyBirthdayRhythm();
  checkShortResponseBudget();
  checkChallengeGotItBudget();
  checkDaily5Switch();
  checkUnbalancedInlineP();
  checkStrumLineGaps();
  checkBeatsClaimMatchesTab();
  checkCureChorusOrder();
  checkJourneyButtonLastStep();
  checkFourStepsAndPaging();
  checkCaButtonNamesAndPaper();
  checkEnglishTermsInSpanish(i18nTable);
  checkJourneyGuitarToggle();
  checkPracticeCards(rcCtx);
  checkBuilderParts();
  checkSameChordsCaptions();
  checkSheetCards();
  inOwnViews(rcCtx, () => checkChordGridCards(rcCtx));
  inOwnViews(rcCtx, () => checkRecordingVersions(rcCtx));
  await checkSongsOpenOnLoad();
  checkCardViews(rcCtx, i18nTable);
  checkNoteCallPower(rcCtx);
  checkChordCall(rcCtx);
  checkPowerName(rcCtx);
  checkEcho(rcCtx);
  checkSpot(rcCtx);
  checkTuneQuiz(rcCtx);
  await checkRosterSkipsTrainerStub();
  await checkSongPopularity(rcCtx);
  await checkUsageCounts(rcCtx);
  checkTodayPage();
  checkFindAndPanel();
  checkRailNav();
  await checkWhoPeriodAndCards();
  checkConsoleListReads();
  await checkSongTiles(rcCtx);
  checkLessonTwoCol(rcSets, rcCtx);
  checkRailDefault(rcCtx);
  checkPowerChordPopups(rcSets, rcCtx);
  checkPendingFileSwitch(rcCtx);
  checkTodayByDate(rcCtx);
  await checkKeepToday(rcCtx);
  await checkSinceLastVisit(rcCtx);
  checkFoldedActivity(rcCtx);
  checkFullscreenBack(rcCtx);
  checkNoChecklist(rcCtx);
  checkCardKeysAndTickPop(rcCtx, rcSets, i18nTable);
  checkLoopSpeed(rcCtx, i18nTable);
  checkSpeedLadder(rcCtx, i18nTable);
  checkReleaseDay(rcCtx);
  checkRecordCompare(rcCtx, i18nTable);
  await checkMemoryFade(rcCtx, i18nTable);
  await checkSongHelp(rcCtx, i18nTable);
  checkOneLineDirections(rcCtx, i18nTable);
  checkCardCaptionWords();
  checkJourneyRetired();
  checkSongLibrary();
  checkRepCountParity(rcSets, rcCtx);
  checkJourneySlowBpmLabels();
  checkGuitarNotes();
  checkPeekSavesNothing();
  checkLoadFailedMaps();
  await checkJourneyReadySave();
  checkSiteMadeClick();
  checkSongFiles();
  checkLiveQuizTimerRepaint();
  checkLiveQuizAutoReveal();
  await checkLiveQuizNoNames();
  checkLiveGamesList();
  await checkLiveQuizPcNameNoLeak();
  checkLiveQuizHideNames();
  checkLiveChanges();
  checkLiveHilo();
  checkLiveStrum();
  checkLiveSpot();
  checkLiveSaw();
  checkStopLoopLiveHold();
  checkChromeWall();
  checkA11yRatchetPin();
  checkCoachVerdicts();
  checkCoachNotesDecide();   // 1fg, in 1ca's sandbox
  checkToneTest();
  await checkCountIn();
  await checkMicStart();
  await checkStrumCheck();
  await checkTestTakes();
  await checkPwTakeEvaluator();
  checkLinkedGames();   // 1gr, in 1ca's sandbox
  await checkClampedSteps();   // after every other user of 1ca's sandbox: it draws every arcade done screen in it
  checkPracticeMinutes(i18nTable);
  checkNoStudentDataHook();
  await checkMicZipsAnonymous();
  checkPdfNoEval();
  checkPrivacyNotice(i18nTable);
  checkSiteErrors();
  checkWeekendStreaks();
  checkRulesSchoolGate();
  checkSongRequests();
  checkSongFilesLoader();
  checkSheetAlign();
  checkSheetText();
  checkSongFilesConsole();
  checkSongBuilder();
  checkLyricsPage();
  checkFingerView();
  checkBuiltSongs(rcCtx);
  await checkPlantAFault();
  checkRemoveOne();
  checkCoachTakeSave();
  checkFretRunner();
  checkNeverRules(rcSets);
  await checkBackingLoudness();
  checkSiteFill();
  checkPartSizes();
  checkReviewLabels();
  checkTitleHeadings();
  checkGamesGroups();
  checkNoClickMidSeek();
  checkJourneySaveRetry();
  checkManageLayout();
  checkSignInAccountChooser();
  checkPracticeCopy();
  checkTwiceEncoded();
  if (!SKIP_LINKS) await checkLinks();
  else warn('skipping link check (--skip-links)');
  bumpServiceWorker();

  quietEnd();
  console.log('');
  // A revert 1dl let through is said again here, beside the verdict, so it cannot be missed.
  for (const l of LET_THROUGH) warn(l);
  if (TALLY.problems > 0) {
    err(`${TALLY.problems} problem${TALLY.problems > 1 ? 's' : ''} found${TALLY.warnings ? `, ${TALLY.warnings} warning${TALLY.warnings > 1 ? 's' : ''}${TALLY.driftWarnings ? ` (${TALLY.driftWarnings} from 1dp)` : ''}` : ''} — do not push until fixed.`);
    process.exit(1);
  }
  if (TALLY.warnings > 0) warn(`${TALLY.warnings} warning${TALLY.warnings > 1 ? 's' : ''} (non-blocking)${TALLY.driftWarnings ? `, ${TALLY.driftWarnings} of them from 1dp (English changed, Spanish did not)` : ''}.`);
  ok('all checks passed.');
})();
