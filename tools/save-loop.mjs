/* save-loop.mjs — closed-loop test of the student's progress save (2026-11-11).

     node tools/save-loop.mjs [options]

   THE QUESTION. After a student's actions across two tabs or two devices, with dropped, stalled and slow writes,
   un-ticks and re-ticks, and a tab hidden or closed mid-save: does the stored progress/{uid} document hold what the
   student last did?

   WHEN TO RUN IT. After any change to app/save.js (queueSave, flushSave, the delete queues, loadProgress, the
   Module 4/5 move, the late load after a failed sign-in read), to the 'online' re-save (app/shell.js), to logPracticeRep (app/drills.js), ecSubmit (app/activities-2.js) or flushOnHide (app/activities-list.js), or to
   anything else that writes progress/{uid}. About 8-11 s for the default 200 cases (30-40 s on a busy machine). Node only: no browser, no network.

   FLAGS
     --cases=N          how many cases (default 200: 18 or 19 per family); each case is one scenario family (round robin) with its own seed
     --seed=S           base seed (default 1); the same seed gives the same output byte for byte
     --case=I           run only case I (with --verbose: its whole timeline, every write, the stored doc, every compare)
     --family=a,b       only these families (names: --list)
     --root=DIR         a site folder to test instead of this checkout (a scratch copy with a planted fault)
     --fake-fault=NAME  break the FAKE Firestore on purpose (names: --list); the self-test at start must go red
     --json=FILE        every case's result
     --stall=SEC        watchdog: no case finished for SEC seconds (default 120) -> prints where it was, exit 3
     --list             the families and the fake faults
     --reset            only the reset cases (Start over / Delete, S1-S31, ZJ1-ZJ2, and Z1-Z5: Song Journey ticks; see "the reset
                        cases" below); a full default run runs them too
     --no-reset         the random cases only (to run this tool against a site without the feature, e.g. origin/main)
     --json=FILE        (2026-11-14) also holds, per case, the final stored doc, the writes issued and the config/class reads
   stdout is identical for the same seed and site; the run time is printed on stderr.
   Exit 0 = every case passed (KNOWN faults below excepted); 1 = a case failed, the fake failed its self-test, a run
   that reaches a KNOWN entry matched nothing for it, or a site script does not parse (a FAIL line names it); 2 = bad
   arguments or the tool itself crashed; 3 = watchdog. The summary and the last line count the failing values by tag
   (below); "untagged" is something new.

   KNOWN. Site faults this tool found that are still open, listed at the bottom of the file (const KNOWN) with the date
   they were listed. A wrong value that matches an entry EXACTLY is printed as "~ known, listed <date>" and does not fail;
   anything else fails. Each entry names the run that reaches it (`reach`); such a run in which the entry matches nothing
   fails, so a fixed fault gets its entry taken out. Listed 2026-11-12:
     - an exit check marked done with no score after a failed sign-in read (needs the carrier the fault needs: another
       activity saved by that tab); reached by any full default run. The late load (2026-11-16) closes it only when the
       doc loads before the student starts the check; a session that changed something first keeps the failed-read rules.
   Taken out 2026-11-16: R10-online-retry (the Wi-Fi back while the LAST automatic save retry was still loading the
   Firestore SDK: shell.js's 'online' listener found nothing dirty, that flush failed past SAVE_MAX_AUTO_RETRIES, "Not
   saving" until the next action). The listener now waits for the save in flight and re-arms it; the reach run
   (--seed=5 --family=failed-load,dropped,mixed,hide-close --cases=600, cases 309 and 573) matches nothing, the
   directed check L6 holds it on every full run, and a value with that tag now fails as a regression.
   TAGS. A failing value that is exactly what one of the site faults this tool found would leave carries its tag:
   [R16-wiped] a PR history replaced by one a failed-read tab built from nothing (exactly that tab's final history);
   [R6-both-picks] a stored path pick left beside a newer pick of a failed-read tab, no un-tick of it ever landed;
   [R18-told] a PR entry after a failed read with no "Not saving" shown, or a "Saved" shown for it; both fixed in the site
   on 2026-11-12 (caPickPath sends every other path's un-tick; a PR entry after a failed read is held back and the page
   says "Not saving"), so they now fail as regressions; [R10-online-retry] (above) likewise since 2026-11-16.

   WHAT IS REAL. The site's own scripts, unmodified, each run as its own script in a Node vm context, one context per
   browser tab: i18n.js, guitar-diagrams.js, class-activities.js, config-main.js, every module-N.js and every app part
   in index.html's load order (tools/site-src.mjs siteParts). Nothing is lifted out with a regex and nothing in them is
   replaced. The student acts through the site's own entry points: onCompleteChange, onCaStepChange,
   onClassActivityChange, onResponseChange (answers, and PR entries with onResponsePRBlur), logPracticeRep, dkSaveBest,
   bumpPracticeStreak, caPickPath, toggleSkill (the checklist), setSkillLevel (Module Review ratings), periodPick,
   ecStart + ecPick (which calls ecSubmit). Hiding or closing the tab fires the site's own visibilitychange listeners (which
   call flushOnHide) and pagehide listener (shell.js), and the browser's 'online' event its own re-save listener
   (shell.js). queueSave's debounce, flushSave's retries, withTimeout, ensureDb's on-demand SDK load,
   swap45Commit's transaction and loadProgress all run as written, on the virtual clock.
   Sign-in: the tool sets currentUser and runs loadProgress() then caAdoptLocalTicks() (since 2026-11-26 start.js folds
   the legacy ticks in after loadClassConfig, and caAdoptLocalTicks waits for its comparison, so here it adopts nothing:
   the random cases hold no legacy key; the reset cases run start.js's whole order), then progressLoadRetryStart() (start.js starts the background
   retry once the app is on screen, when that read failed); showApp() and loadClassConfig() are not run at sign-in
   (loadClassConfig runs when a hidden tab is shown again, through the site's own listener). Firebase's own
   auth.currentUser is set to the student with currentUser, as the SDK has it by the time the callback runs.
   THE LATE LOAD (2026-11-16). After a failed sign-in read the page reads the doc again in the background while the
   student has changed nothing (app/save.js progressLoadRetryNow). The oracle's rule (loadFacts): the first successful
   re-read by that tab is the tab's load when it came back before the student's first action began (an exit check
   begins at its Start); otherwise the tab stays a failed-read tab for its whole session. The tool's model of the
   tab's screen switches to the loaded doc the moment that read comes back. Events are ordered by when they ran
   (world.evN), so a read and an action at the same millisecond are still ordered.

   WHAT IS FAKE.
   - A virtual clock (Date, Date.now, performance.now, setTimeout/setInterval) that this tool moves; time zone
     America/Los_Angeles. Math.random in each tab is a seeded generator.
   - A stub DOM (the shape of tools/mic-sim/closed-loop.mjs's): elements that accept every call and find nothing.
     document.hidden and the visibilitychange listeners are real enough to hide, show and close a tab.
   - The Firestore SDK (`firebase.firestore`), which "loads" when the site appends its <script> (or fails, while the
     scenario blocks the CDN), and one fake Firestore server shared by every tab. Its rules, from Firestore's
     DOCUMENTED behaviour (firebase.google.com/docs/firestore/manage-data/add-data and the JS SDK reference):
       F1 set(data, {merge:true}) merges map fields key by key at every depth; fields not named are kept.
       F2 In a merge, a map value that is EMPTY is itself a field in the update mask, so it REPLACES the stored map
          with {} (the SDK's field mask names the empty map's own path).
       F3 Arrays and scalars are replaced whole, never merged element by element.
       F4 FieldValue.delete() removes the field; it is allowed only in update() (as a top-level value: nested in a map
          it is refused) and in set() with {merge:true}.
       F5 update(patch): each key is a field PATH ("games.dk"); its value replaces that field whole; the document
          must exist (else NOT_FOUND).
       F6 set() without merge replaces the whole document.
       F7 undefined is not a valid field value: set()/update() throw (invalid-argument).
       F8 The data is read when set() is called: changing the object afterwards changes nothing.
       F9 One client's writes reach the server in the order they were issued (one write stream): a fast write never
          lands before a slow one issued earlier.
       F10 runTransaction re-reads and re-runs its function when a document it read changed before the commit
           (optimistic concurrency, up to 5 attempts), and fails offline.
       F11 A write the SDK could not send stays queued in that tab's memory and is sent on reconnect; it is lost if
           the tab closes first (no enablePersistence on this site). A write already sent lands even if the tab
           then closes.
       F12 Offline, set() does not fail: it waits for the reconnect (F11); get() and transactions fail at once ("the
           client is offline").
     The network, per device, is a list of phases:
       up       40-400 ms per round trip;
       slow     2-6 s per round trip;
       stall    the connection hangs: writes wait for the end of the phase (F11); a read or a transaction fails after
                10 s, or goes through at the reconnect if that comes sooner. KINDER THAN THE REAL ONE: on a stalled
                network a real get() "retries forever rather than rejecting" (app/boot.js, the auth stall timer), so a
                site that puts a read in the save path cannot show its worst case here;
       offline  the browser knows it is offline: 'offline' / 'online' events fire on that device's open tabs at the
                phase's ends; writes wait (F12); reads, transactions and the Firestore SDK's <script> fail at once;
       refused  the server REFUSES the write or read after 200-800 ms (permission-denied, quota): nothing is applied.
                The read rejects as 'unavailable' (as offline). This and 'denied' are the only phases in which set() rejects.
       denied   (2026-11-17, directed check L1 only) 'refused' whose READS reject with permission-denied (a rules refusal,
                F15): what app/save.js loadProgress records as progressLoadDenied. Never in the seeded families: an
                account the rules refuse at sign-in gets the access screen (app/boot.js accessRefusedAtBoot), not the app.
       hang     (2026-11-17, directed check L14 only) a read sent in it never settles, ever (the real stalled get());
                writes wait for the end of the phase, as in a stall.
     F13 (2026-11-17) With no server answer (offline, a stall past 10 s), a get() with no `source` resolves from the
         SDK's memory cache when that holds the doc: here, only the tab's own queued writes, so a PARTIAL doc with
         metadata.fromCache and hasPendingWrites true; get({ source: 'server' }) never does. F14: the hang phase. F15: the denied phase.
     A self-test of these rules runs before the cases; --fake-fault breaks one rule and the self-test must fail.
   - The start doc (a returning student) holds a non-default value in every category the save path can hold back or
     overwrite, including a path pick for ca-46 (half the two-devices cases start with none, so K2 stays reachable).
   - A scripted student (made-up uid and name), generated per case from the seed: ticks and un-ticks lesson steps,
     activity steps and activities, answers questions, logs reps (with a best), saves a deck best, bumps the
     streak, picks a path, takes an exit check; tabs open, hide and show at chosen moments; a second tab on the same
     device (shared localStorage and network) or a second device (its own).
     It acts only once the app is on screen (the sign-in read has settled) and only where the screen offers an action:
     the tool keeps its own model of each tab's view (what it loaded, then its own actions) and skips an action that
     would change nothing there (un-ticking what is not ticked, re-picking the path already picked, a deck score under
     the best, the same answer again, a one-try exit check that view already holds a result for).
     A tab ends in one of three ways: CLOSE (visibilitychange, then pagehide), LID (the lid shuts: visibilitychange
     only, and the tab never runs again) or DIE (the battery dies: no event at all). Each kills the tab after its
     pending microtasks run: its timers never fire, its queued writes are lost (F11), writes already sent still land
     — except that in half the CLOSE scenarios a write started while the page unloads never leaves the browser
     (app/start.js: pagehide's flush "is a Firestore write started during unload and is not reliably delivered"; K3).
     A phase can be marked offline: the browser's 'offline' and 'online' events fire on that device's open tabs.

   NOT MODELLED. One clock is shared by every tab and device (no clock skew, the same day boundary everywhere); onSnapshot (the site does not listen to progress/{uid}); offline persistence (enablePersistence);
   the security rules (tools/pm-rules-test.mjs covers rules); the local cache's latency compensation on get(); a
   tab still running a build from before the Module 4/5 move; songReady (tabs/journey.js has its own check, checks.mjs
   1bw); Module Review beyond its ratings (reflection, performance, the mrN-complete key); place (lastModule/lastSet):
   compared as untouched only when no checklist tick or rating happened, because a tick also saves the place the
   student is on and this tool does not navigate between sets; showApp() and rendering;
   rAF callbacks (never run). Every call into site code carries a 10 s vm timeout, so an endless loop there is a fault
   (R12), not a hang; the watchdog covers a run that stops making progress anywhere else.

   THE EXPECTED ANSWER is computed by this file alone (the "oracle" section), from a ledger of every student action
   with its virtual time and the rules below. It never calls a function of the code under test. Besides the ledger it
   reads only facts of the fake world: the network schedule, when each tab's SDK loaded, what each tab's sign-in read
   returned (or that it failed), when each tab's writes were on the wire (R10's 'online' rule), and the writes that
   landed (only to classify a mismatch as K1, below).
     R1 A tick/un-tick of a step, an activity step or an activity is the student's last word on that key: true when
        ticked, gone when un-ticked (save.js:721-726: "un-marked ... cleared only after that write lands").
     R2 An answer replaces the stored answer for that key.
     R3 A logged rep: reps +1; todayCount +1, reset when lastDay is not today; lastDay = today; last = the time;
        best = the larger of the old best and the new one (drills.js header, "Practice log").
     R4 A deck best keeps the larger number, and games.dk.at is the day of the last improvement.
     R5 The streak: +1 when every day between the last day and today is a Saturday or Sunday (yesterday, or a
        weekend gap: weekends never break a streak, Jonathan 2026-11-13), unchanged when it is today, else 1
        (save.js bumpPracticeStreak; the rule is dayStreakContinues in app/boot.js).
     R6 A path pick leaves exactly one `<id>:path:<key>` tick, the one picked (activities.js, "The pick is saved with
        the step ticks"; since 2026-11-12 the un-tick of every other path is sent whatever the screen showed, so a path
        effect counts as a change when it changes the STORED doc, not only that tab's view).
     R7 An exit check files {score, total, picks, at, attempts}: score = picks equal to the item answers (the fret for
        nextNote), attempts = the previous attempts + 1, at = today; and marks the activity done. The two go together:
        "hold both or neither" (activities-2.js:276-287).
     R8 After a FAILED load, streak, games, practiceLog and exitChecks (and an exit check's done mark, R7) are held back
        for the session (save.js:562-577); they may be missing, never a zero-based value written over the real one.
     R8b After a FAILED load a PR entry is never sent (save.js, the PR exception above LOAD_DEPENDENT_SAVE_KEYS): the
        stored history stays exactly as it was; the entry stays on that tab's screen.
     R9 A Module 4/5 doc with no migrations.swap45 is moved once: ids m4w*<->m5w* (also with a practice- prefix),
        mr4<->mr5, chords-m4<->chords-m5 in skills, responses, completed, practiceLog and games.coachSkill /
        drillSkill / dk; lastModule 4<->5; lastSet; songReady layers 4<->5; nothing else. The stored doc must end
        marked, holding the moved data plus the session's work, and no key in the old numbering (save.js:11-58).
     R10 When a save is OWED. The site sends pending work after a 800 ms pause, on the next action, or when the tab is
         hidden (save.js queueSave, activities-list.js flushOnHide: "sends now what the debounce would have sent"). So an
         action is owed when, at or after it, its tab reaches a CLEAN POINT: an action or a hide with the network up
         from 2 s before to 6 s after it and the tab open all that time and the CDN not blocked; or a close with the
         network up from 2 s before to 1.5 s after, the SDK loaded, and a doc that was already marked (R9) when the tab
         loaded (a DIE is never a clean point); or an 'online' event with the network up for the 6 s after it, the tab
         open, and none of its writes or transactions on the wire at that moment (shell.js: "Back online ... Re-arm
         the ordinary debounced save"). Every scenario ends with a SETTLE: the network up everywhere, then every open
         tab hidden, a clean point for every tab still open. An owed action must be in the stored doc; an action that is not owed may or
         may not be (every subset is accepted), but nothing else may.
     R11 Known exposures, counted and not failed:
         K1 "a key both tabs hold" (save.js:608-616): a tab sends a whole category, so its older copy of a key another
            tab changed can overwrite the newer value. Counted only when a write from tab X, carrying exactly the stored
            value, landed after the last owed change to that key by a DIFFERENT tab Y, a write from Y carrying Y's new
            value landed before X's, and the value is the one the oracle's own model of tab X held WHEN X SENT that
            write (what X loaded, then X's own actions up to then), the value is not a PR history a failed-read X
            built from nothing, and X made no owed change to that record after sending that write. Otherwise it is
            X's own action lost, never K1. A path effect counts as a change when it changes that tab's view, the
            stored doc, or a write of that tab after it carried it.
         K2 an old path pick left standing beside the latest one: since 2026-11-12 the later pick wins on every device
            (caPickPath un-ticks every other path), so this is excused only when the tab that picked last had loaded
            the doc, its un-tick of the old pick LANDED, and the tab holding the old pick re-sent it after that (its
            stale copy, the K1 shape). A latest pick that never sent the un-tick fails.
         M2 a whole record (a practice-log entry, an exit-check result, the streak) left as a mixture of two tabs'
            writes: every leaf that differs was excused as K1 and every other leaf was carried by a landed write
            (merge keeps a leaf the stale copy does not name). Counted on its own line, not failed: the student can see
            a personal best beside rep counts from another tab's stale copy.
         K3 a write started while the page unloads was not delivered (the CLOSE scenarios that say so): the value is
            what the doc would hold had that close not been a clean point.
     R12 Nothing the site runs may throw or leave a rejected promise unhandled (the global "Something went wrong"
         banner; save.js:644-650). A rejection nobody handles while a case runs is filed against that case.
     R13 name and email are the signed-in user's; fields this tool does not model are left as they were.
     R14 A checklist cell or a Module Review rating sets the value that tab shows next: "I've got it" on a skill not got
         gives 'gotit' (and counts the day for the streak, R5), on one got gives 'working'; "working on it" cycles
         gotit -> working, working -> none, else working; a rating gives that level, or 'none' when it was that level.
     R15 The period picked replaces the stored one.
     R16 A PR entry appends {value, date} to that key's history (an old bare value becomes its first entry with no
         date) and keeps the last 8 (save.js:487-490: "a short history instead of a single overwritten value").
     R17 Values are compared leaf by leaf; in addition an exit-check result, a practice-log entry and the streak (each
         written whole) must equal ONE value some history gives, not a mix of leaves from two (an old attempts count
         beside a new score), when only one tab acted on it; when its leaves were excused as K1, it must be exactly a
         whole copy the oracle's model of the tab that sent it held.
     R18 A PR entry typed after a failed sign-in read: the save indicator (.save-ind, its data-i18n key) shows
         "save.notSaving" right after it, and no "save.saved" before that tab's next action or its next landed write that
         carries more than name and email (that one saves other work).

   DIRECTED CHECKS (2026-11-14; plant-a-fault gaps ac3028fcd0 and 29266b76eb), after the cases on a run of every family:
     D1 the place a student opens (lastModule / lastSet) is the place stored; D2 a new student's doc is marked once (one
     transaction for three saves) and a tick made offline waits for the reconnect with no "save.failed" / "save.notSaving".
     L1-L5 (2026-11-16) the late load: it applies the doc and keeps the set on screen, after which held-back categories
     are sent from the real values; a change first stops it at once; 'online' retries at once; an exit check part-way
     defers it; a sign-out stops it (another student signed in on the same page never gets the first one's doc).
     L6 the Wi-Fi back during the last automatic save retry (the old R10-online-retry); L7 a retried read that comes back
     after Firebase signed another student in but before the page heard it is not applied; L8 each of the sixteen "busy"
     states (progressLoadRetryBusy; Echo, Spot and Record mine since 2026-12-03) holds the load back until it ends, with
     progressLoadRetryBusy() itself true while it runs and false after; and four things the redraw keeps (an Echo or
     Spot game part-way, a kept Record mine take, the Name the power chord play-along) do not hold it: the late load applies and a rep made after it lands. L9-L15 (2026-11-17, the review of fix/load-retry):
     a partial doc answered from the cache is never applied (L9 a songs row, L10 a place save, queued offline; L9u,
     2026-11-27, the usage counts: toolOpens increment()s sent by the hide flush, by the 30 s batch timer and by a hide
     again, one merge-write each, every one landing on the stored count); every
     kind of change stops the retry at once (L11, one run per field of the change snapshot, and by hand before and
     during the read); A's late answer leaves B's own retry alone (L12); the backoff ends at one read a minute (L13); a
     read that never answers times out (L14); a doc the page cannot apply keeps the failed-read rules (L15); and S13
     (the reset cases) a Delete marker with no doc stops the retry. W19 (2026-11-17, the round 2 review's planted faults):
     L1's sign-in read is a REFUSAL (the denied phase), which must be retried like any other, and the late load clears
     the refusal flag (progressLoadDenied); L16a/L16b the late load draws the page again (the rail's module progress, the
     module picker) and asks the period question only when the doc holds none, never while the read has failed (L16b:
     a doc with a period). See loadRetryChecks().
     F1-F6 (2026-12-13) the Songs page's favorites (app/save.js Song favorites, songsFavToggle): F1 a star and an unstar
     with a tick between, each star one merge-write of one key (true / FieldValue.delete()) with name and email, the
     tick's save carrying none; F2 a star made offline after a failed sign-in read survives the late load with the doc's
     own, and the Songs page's strip, drawn again by the late load, no longer says the stars have not loaded; F3 a
     refused star goes back on the page and the next one lands; F4/F5 two refused taps on one star (on-off, and off-on
     on a stored star) leave the page on what the stored doc holds; F6 a star that landed, then a refused tap on it:
     the page and the stored doc both keep the star. See favChecks().
     See directedChecks(). A failure prints "✗ FAIL directed …" and exits 1.

   Reading a FAIL line: case index, family, the stored value, the values the oracle accepts, and the replay command. */
import vm from 'node:vm';
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { siteParts } from './site-src.mjs';

process.env.TZ = 'America/Los_Angeles';
const HERE = dirname(fileURLToPath(import.meta.url));

/* ─────────────────────────── arguments ─────────────────────────── */
const ARGV = process.argv.slice(2);
const opt = (k, d) => { const a = ARGV.find(x => x === '--' + k || x.startsWith('--' + k + '=')); if (!a) return d; return a.includes('=') ? a.slice(a.indexOf('=') + 1) : true; };
/* Bad arguments exit 2 before anything runs. */
const argFail = msg => { console.error('save-loop: ' + msg + ' (see the header of tools/save-loop.mjs)'); process.exit(2); };
{
  const VALUED = ['cases', 'seed', 'case', 'family', 'root', 'fake-fault', 'json', 'stall'], BARE = ['verbose', 'list', 'reset', 'no-reset'];
  for (const a of ARGV){
    const m = /^--([a-z-]+)(=(.*))?$/.exec(a);
    if (!m) argFail('not an option: ' + JSON.stringify(a));
    if (BARE.includes(m[1])){ if (m[2]) argFail('--' + m[1] + ' takes no value'); continue; }
    if (!VALUED.includes(m[1])) argFail('unknown option --' + m[1]);
    if (!m[2] || m[3] === '') argFail('--' + m[1] + ' needs a value (--' + m[1] + '=…)');
  }
  const int = (k, min) => { const v = opt(k, null); if (v == null) return; if (!/^\d+$/.test(v) || Number(v) < min) argFail(`--${k} must be a whole number of at least ${min}, not ${JSON.stringify(v)}`); };
  int('cases', 1); int('seed', 0); int('case', 0);
  const st = opt('stall', null);
  if (st != null && !(/^\d+(\.\d+)?$/.test(st) && Number(st) > 0)) argFail('--stall must be a number of seconds above 0, not ' + JSON.stringify(st));
  if (opt('case', null) != null && Number(opt('case')) >= Number(opt('cases', 200))) argFail(`--case=${opt('case')} is not below --cases=${opt('cases', 200)}`);
  if (opt('root', null) != null && !existsSync(resolve(opt('root')))) argFail('--root: no such folder ' + JSON.stringify(opt('root')));
}
const ROOT = resolve(opt('root', join(HERE, '..')));
const VERBOSE = !!opt('verbose', false);
const FAKE_FAULT = opt('fake-fault', '') || '';
const BASE_SEED = Number(opt('seed', 1));
const STALL_S = Number(opt('stall', 120));
/* The world of the case running now: a rejected promise nobody handles, raised while it runs, is that case's fault (R12). */
let CURRENT_WORLD = null;
/* R12: a rejection nobody handles while a case runs is that case's fault. Anything else thrown is the TOOL crashing: exit 2.
   Registered here, before the site's data is read below, so a crash while the tool sets up exits 2 as well. */
process.on('unhandledRejection', e => {
  const msg = 'unhandled rejection: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : String(e));
  if (CURRENT_WORLD){ CURRENT_WORLD.faults.push(msg); return; }
  console.error('save-loop: the tool crashed (' + msg + ')'); process.exit(2);
});
process.on('uncaughtException', e => { console.error('save-loop: the tool crashed: ' + (e && e.stack || e)); process.exit(2); });

/* ─────────────────────────── seeded random ─────────────────────────── */
function rng(seed){
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const mix = (a, b) => (Math.imul(a ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul(b + 0x7F4A7C15, 0xC2B2AE35)) >>> 0;

/* ─────────────────────────── the fake Firestore ─────────────────────────── */
const T0 = Date.UTC(2026, 10, 11, 16, 0, 0);
class FieldDelete { toString(){ return '<FieldValue.delete>'; } }
const DELETE = new FieldDelete();
/* FieldValue.increment(n) (2026-11-17): the songOpens count (app/explore.js songsLibraryOpen) adds n to the stored
   number, or sets n when there is none. */
class FieldIncrement { constructor(n){ this.n = n; } toString(){ return '<FieldValue.increment ' + this.n + '>'; } }
const isMap = v => !!v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof FieldDelete) && !(v instanceof FieldIncrement);
const FAKE_FAULTS = {
  'shallow-merge': 'set(merge) replaces a whole map field instead of merging into it (breaks F1)',
  'empty-map-merges': 'an empty map in set(merge) leaves the stored map alone (breaks F2)',
  'delete-ignored': 'FieldValue.delete() in set(merge) leaves the field (breaks F4)',
  'update-merges': 'update() merges a map value into the stored one instead of replacing it (breaks F5)',
  'late-copy': 'set() reads its data when the write lands, not when it is called (breaks F8)',
  'no-fifo': 'a client\'s writes land in latency order, not issue order (breaks F9)',
  'no-tx-retry': 'a transaction commits over a document that changed after it read it (breaks F10)',
  'stall-survives-close': 'a write still queued in a closed tab lands anyway (breaks F11)',
  'update-nested-delete': 'update() accepts a FieldValue.delete() nested inside a map value (breaks F4)',
  'offline-rejects-writes': 'an offline set() is rejected instead of waiting for the reconnect (breaks F11)',
  'no-cache-answer': 'an offline get() with a write queued rejects instead of answering from the local cache (breaks F13)',
  'hang-settles': 'a read sent into a hang settles like a stalled one (breaks F14)',
  'denied-reads-unavailable': 'a read in a denied phase rejects as unavailable, not permission-denied (breaks F15)'
};
function clone(v){
  if (v instanceof FieldDelete || v instanceof FieldIncrement) return v;
  if (Array.isArray(v)) return v.map(clone);
  if (v && typeof v === 'object'){ const o = {}; for (const k of Object.keys(v)) o[k] = clone(v[k]); return o; }
  return v;
}
function validate(v, path, allowDelete){
  if (v === undefined) throw Object.assign(new Error(`Function setDoc() called with invalid data. Unsupported field value: undefined (found in field ${path})`), { code: 'invalid-argument' });
  if (typeof v === 'function') throw Object.assign(new Error(`Unsupported field value: a function (found in field ${path})`), { code: 'invalid-argument' });
  if (v instanceof FieldDelete){ if (!allowDelete) throw Object.assign(new Error(`FieldValue.delete() cannot be used with set() unless you pass {merge:true} (field ${path})`), { code: 'invalid-argument' }); return; }
  if (Array.isArray(v)) v.forEach((x, i) => { if (x instanceof FieldDelete) throw Object.assign(new Error('FieldValue.delete() inside an array'), { code: 'invalid-argument' }); validate(x, path + '.' + i, false); });
  else if (v && typeof v === 'object') for (const k of Object.keys(v)) validate(v[k], path ? path + '.' + k : k, allowDelete);
}
/* update(): a delete may only be a top-level value (a field path); nested in a map it is refused. */
function validateUpdate(data){
  for (const k of Object.keys(data)){
    const v = data[k];
    if (v instanceof FieldDelete) continue;
    if (FAKE_FAULT === 'update-nested-delete') validate(v, k, true);
    else {
      validate(v, k, true);
      const nested = x => isMap(x) && Object.values(x).some(y => y instanceof FieldDelete || nested(y));
      if (nested(v)) throw Object.assign(new Error(`Function updateDoc() called with invalid data. FieldValue.delete() can only appear at the top level of your update data (found in field ${k})`), { code: 'invalid-argument' });
    }
  }
}
/* Does a merge map name any field that is not a delete? (a map holding only deletes creates nothing.) */
const hasSetLeaf = v => isMap(v) ? (Object.keys(v).length === 0 || Object.values(v).some(hasSetLeaf)) : !(v instanceof FieldDelete);
function mergeInto(target, data){
  for (const k of Object.keys(data)){
    const v = data[k];
    if (v instanceof FieldDelete){ if (FAKE_FAULT !== 'delete-ignored') delete target[k]; continue; }
    if (v instanceof FieldIncrement){ target[k] = (typeof target[k] === 'number' ? target[k] : 0) + v.n; continue; }
    if (isMap(v)){
      if (!Object.keys(v).length){ if (FAKE_FAULT !== 'empty-map-merges') target[k] = {}; continue; }
      if (FAKE_FAULT === 'shallow-merge'){ const o = {}; for (const kk of Object.keys(v)) if (!(v[kk] instanceof FieldDelete)) o[kk] = clone(v[kk]); target[k] = o; continue; }
      if (!isMap(target[k])){ if (!hasSetLeaf(v)) continue; target[k] = {}; }
      mergeInto(target[k], v);
      continue;
    }
    target[k] = clone(v);
  }
}
function applyUpdate(doc, patch){
  for (const p of Object.keys(patch)){
    const parts = p.split('.'), v = patch[p];
    let o = doc;
    for (let i = 0; i < parts.length - 1; i++){ if (!isMap(o[parts[i]])) o[parts[i]] = {}; o = o[parts[i]]; }
    const last = parts[parts.length - 1];
    if (v instanceof FieldDelete) delete o[last];
    else if (v instanceof FieldIncrement) o[last] = (typeof o[last] === 'number' ? o[last] : 0) + v.n;
    else if (FAKE_FAULT === 'update-merges' && isMap(v) && isMap(o[last])) mergeInto(o[last], v);
    else o[last] = clone(v);
  }
}

class World {
  constructor(seed){
    this.now = T0; this.seq = 0; this.events = []; this.evN = 0;
    this.docs = new Map();
    this.r = rng(seed);
    this.landed = []; this.issued = 0; this.rejected = 0; this.lostOnClose = 0; this.lostUnload = 0; this.txCommits = 0; this.txRetries = 0;
    this.gets = []; this.trace = []; this.docHist = [];
  }
  log(s){ if (VERBOSE) this.trace.push(`${((this.now - T0) / 1000).toFixed(3).padStart(9)}s  ${s}`); }
  at(t, fn, owner, kind){ const e = { at: Math.max(t, this.now), id: ++this.seq, fn, owner, kind }; this.events.push(e); return e.id; }
  cancel(id){ const i = this.events.findIndex(e => e.id === id); if (i >= 0) this.events.splice(i, 1); }
  killTimers(owner){ this.events = this.events.filter(e => !(e.owner === owner && e.kind === 'timer')); }
  async drain(){ for (let i = 0; i < 3; i++) await new Promise(r => setImmediate(r)); }
  async runUntil(T, beat){
    let guard = 0;
    for (;;){
      await this.drain();
      let best = null;
      for (const e of this.events) if (e.at <= T && (!best || e.at < best.at || (e.at === best.at && e.id < best.id))) best = e;
      if (!best) break;
      this.events.splice(this.events.indexOf(best), 1);
      this.now = best.at;
      this.evN++;   // the order events ran in: a read and an action at the same millisecond are still ordered (loadFacts)
      best.fn();
      if (++guard > 200000) throw new Error('save-loop: more than 200000 events before t=' + (T - T0) + ' ms: something reschedules itself forever');
      if (beat && (guard & 255) === 0) beat();
    }
    this.now = Math.max(this.now, T);
    await this.drain();
  }
  doc(path){ const d = this.docs.get(path); return d ? d : null; }
  snap(path){ const d = this.docs.get(path); return { exists: !!d, data: () => (d ? clone(d.data) : undefined), id: path.split('/').pop(), metadata: { fromCache: false, hasPendingWrites: false } }; }
  applyOp(path, op){
    let d = this.docs.get(path);
    if (op.kind === 'update'){
      if (!d) throw Object.assign(new Error('No document to update: ' + path), { code: 'not-found' });
      applyUpdate(d.data, op.data);
    } else if (op.merge){
      if (!d){ d = { data: {}, version: 0 }; this.docs.set(path, d); }
      mergeInto(d.data, op.data);
    } else {
      if (!d){ d = { data: {}, version: 0 }; this.docs.set(path, d); }
      d.data = {}; mergeInto(d.data, op.data);
    }
    d.version++;
    if (path === 'progress/' + USER.uid) this.docHist.push({ at: this.now, data: clone(d.data) });
  }
  /* A WRITE's round trip on a device's network, starting now. Returns { ok, at }: ok:null = queued in the SDK until the
     phase ends (stall, offline: F11), ok:false = refused by the server. */
  trip(dev){
    const ph = dev.phaseAt(this.now);
    const lat = (lo, hi) => Math.round(lo + (hi - lo) * this.r());
    if (ph.phase === 'up') return { ok: true, at: this.now + lat(40, 400) };
    if (ph.phase === 'slow') return { ok: true, at: this.now + (ph.lat || lat(2000, 6000)) };
    if (ph.phase === 'refused' || ph.phase === 'denied') return { ok: false, at: this.now + lat(200, 800) };
    if (ph.phase === 'offline' && FAKE_FAULT === 'offline-rejects-writes') return { ok: false, at: this.now + lat(200, 800) };
    return { ok: null, at: ph.until + lat(40, 400) };
  }
  /* A READ or a transaction round trip: offline fails it at once ("the client is offline"); a stall fails it after 10 s,
     or it goes through at the reconnect if that is sooner; refused fails it. */
  readTrip(dev){
    const ph = dev.phaseAt(this.now);
    if (ph.phase === 'offline') return { ok: false, at: this.now + Math.round(200 + 600 * this.r()) };
    if (ph.phase === 'hang' && FAKE_FAULT !== 'hang-settles') return { ok: 'never', at: Infinity };
    const tr = this.trip(dev);
    if (tr.ok !== null) return tr;
    return tr.at - this.now > 10000 ? { ok: false, at: this.now + 10000 } : { ok: true, at: tr.at };
  }
}

/* A tab's Firestore client: its own write stream (F9) on its device's network. */
function makeClient(world, tab){
  const dev = tab.device;
  /* The writes this tab issued that have not landed, been refused or been lost: the SDK's local view (F13). */
  const pendingW = tab.pendingW = [];
  const unpend = p => { const i = pendingW.indexOf(p); if (i >= 0) pendingW.splice(i, 1); };
  const issue = (path, op) => {
    if (op.kind === 'update') validateUpdate(op.data); else validate(op.data, '', op.merge);
    const sent = FAKE_FAULT === 'late-copy' ? op.data : clone(op.data);
    world.issued++;
    const tr = world.trip(dev);
    const rec = { from: world.now, to: Infinity };
    tab.net.push(rec);
    /* A write started while the page unloads (pagehide) is not reliably delivered (app/start.js's own comment): in a
       scenario that says so, it never leaves the browser. */
    if (tab.unloading && tab.dropUnload){
      world.lostUnload++;
      world.log(`${tab.name} write #${world.issued} started during unload: NOT DELIVERED: ${summarize(op.data)}`);
      return new Promise(() => {});
    }
    const pend = { path, kind: op.kind, merge: op.merge, data: sent };
    pendingW.push(pend);
    world.log(`${tab.name} write #${world.issued} issued (${tr.ok === false ? 'will be REFUSED' : tr.ok === null ? 'QUEUED until reconnect' : 'lands ~' + ((tr.at - world.now) / 1000).toFixed(2) + ' s'}): ${summarize(op.data)}`);
    return new Promise((res, rej) => {
      if (tr.ok === false){ world.at(tr.at, () => { rec.to = world.now; unpend(pend); world.rejected++; world.log(`${tab.name} write REFUSED by the server`); rej(Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' })); }, tab, 'net'); return; }
      const behindStall = tr.ok === null || tab.stallQueued > 0;
      let at = tr.at;
      if (FAKE_FAULT !== 'no-fifo') at = Math.max(at, tab.lastLandAt);
      tab.lastLandAt = Math.max(tab.lastLandAt, at);
      if (behindStall) tab.stallQueued++;
      world.at(at, () => {
        rec.to = world.now;
        unpend(pend);
        if (behindStall) tab.stallQueued--;
        if (behindStall && !tab.alive && FAKE_FAULT !== 'stall-survives-close'){ world.lostOnClose++; world.log(`${tab.name} queued write LOST (tab closed before reconnect)`); return; }
        try { world.applyOp(path, op.kind === 'update' ? { kind: 'update', data: sent } : { kind: 'set', merge: op.merge, data: sent }); }
        catch (e){ rej(e); return; }
        world.landed.push({ tab: tab.name, at: world.now, sentAt: rec.from, path, kind: op.kind, data: clone(sent) });
        world.log(`${tab.name} write LANDED: ${summarize(sent)}`);
        res();
      }, tab, 'net');
    });
  };
  /* F13 THE LOCAL CACHE ANSWERS A FAILED READ. With no server answer (offline, or a stall past 10 s), a get() with no
     `source` resolves from the SDK's memory cache when it holds the doc: here, only from this tab's own queued writes
     (no enablePersistence, and the fake keeps no read cache), so it is a PARTIAL doc, just the queued set() fields,
     with metadata.fromCache and hasPendingWrites true. Shown on firebase 10.12.2 compat (the review of fix/load-retry,
     2026-11-17): nothing queued -> "unavailable"; a merge write queued -> exists=true, fromCache=true, pending=true,
     only the queued fields. get({ source: 'server' }) never answers from the cache. A refused read (permission-denied)
     rejects either way. */
  const cacheSnap = path => {
    const ws = pendingW.filter(p => p.path === path && p.kind === 'set');
    if (!ws.length || FAKE_FAULT === 'no-cache-answer') return null;
    const data = {};
    for (const w of ws){ if (!w.merge) for (const k of Object.keys(data)) delete data[k]; mergeInto(data, w.data); }
    return { exists: true, data: () => clone(data), id: path.split('/').pop(), metadata: { fromCache: true, hasPendingWrites: true } };
  };
  const read = (path, o) => new Promise((res, rej) => {
    const serverOnly = !!(o && o.source === 'server');
    const phaseNow = dev.phaseAt(world.now).phase, refusedNow = phaseNow === 'refused' || phaseNow === 'denied', deniedNow = phaseNow === 'denied' && FAKE_FAULT !== 'denied-reads-unavailable';
    const tr = world.readTrip(dev);
    /* A reset case can make one tab's reads of one path fail (as offline) or answer late (`delay`) for a while
       (world.failReads, S22-S26, 2026-11-26): the class settings read at sign-in, apart from the progress read. */
    const fr = (world.failReads || []).find(f => f.path === path && (!f.tab || f.tab === tab.name) && world.now >= f.from && world.now < f.until);
    if (fr && tr.ok === true){ if (fr.delay) tr.at += fr.delay; else tr.ok = false; }
    const settle = () => {
      const cached = tr.ok !== true && !serverOnly && !refusedNow ? cacheSnap(path) : null;
      if (cached){
        world.gets.push({ tab: tab.name, at: world.now, n: world.evN, alive: tab.alive, path, ok: false, cache: true, data: cached.data() });
        world.log(`${tab.name} read ${path}: no server answer, ANSWERED FROM THE CACHE (partial: ${summarize(cached.data())})`);
        res(cached);
        return;
      }
      if (tr.ok === true){
        const s = world.snap(path);
        world.gets.push({ tab: tab.name, at: world.now, n: world.evN, alive: tab.alive, path, ok: true, data: s.exists ? s.data() : null });
        world.log(`${tab.name} read ${path}: ${s.exists ? 'ok' : 'no doc'}`);
        /* A late load (the retry after a failed sign-in read, app/save.js): the oracle's model of the tab's screen
           becomes the loaded doc the moment it would be applied (same rule as loadFacts). */
        if (path === 'progress/' + USER.uid && tab.booted && !tab.loadOk && tab.firstActN == null && tab.alive){
          loadFacts(world, tab);
          if (tab.loadOk){ tab.view = clone(tab.loadSnap || {}); world.log(`${tab.name} LATE LOAD: the retried read is applied (no action yet)`); }
        }
        res(s);
      }
      /* F15 (2026-11-17, W19): a read sent in a 'denied' phase rejects as a rules refusal (permission-denied); every other
         failed read as "the client is offline" (unavailable). app/save.js loadProgress records the code
         (progressLoadDenied), and the late load must retry a refused read like any other (directed L1). */
      else { world.gets.push({ tab: tab.name, at: world.now, n: world.evN, alive: tab.alive, path, ok: false, denied: deniedNow }); world.log(`${tab.name} read ${path}: ${deniedNow ? 'DENIED' : 'FAILED'}`); rej(deniedNow ? Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' }) : Object.assign(new Error('Failed to get document because the client is offline.'), { code: 'unavailable' })); }
    };
    if (tr.ok === 'never'){ world.log(`${tab.name} read ${path}: sent into a hang, never answers`); return; }
    world.at(tr.at, settle, tab, 'net');
  });
  const ref = path => ({
    path, id: path.split('/').pop(),
    get: o => read(path, o),
    set: (data, o) => issue(path, { kind: 'set', merge: !!(o && o.merge), data }),
    update: data => issue(path, { kind: 'update', data })
  });
  const db = {
    collection: c => ({ doc: id => ref(c + '/' + id) }),
    runTransaction: fn => { tab.txRuns = (tab.txRuns || 0) + 1; const rec = { from: world.now, to: Infinity }; tab.net.push(rec); return (async () => {
      for (let attempt = 0; attempt < 5; attempt++){
        const reads = new Map(), writes = [];
        const tx = {
          get: r => new Promise((res, rej) => {
            const tr = world.readTrip(dev);
            world.at(tr.at, () => {
              if (tr.ok !== true){ rej(Object.assign(new Error('Transaction failed: the client is offline'), { code: 'unavailable' })); return; }
              const d = world.doc(r.path); reads.set(r.path, d ? d.version : 0);
              res(world.snap(r.path));
            }, tab, 'net');
          }),
          set(r, data, o){ validate(data, '', !!(o && o.merge)); writes.push([r.path, { kind: 'set', merge: !!(o && o.merge), data: clone(data) }]); return tx; },
          update(r, data){ validateUpdate(data); writes.push([r.path, { kind: 'update', data: clone(data) }]); return tx; }
        };
        const out = await fn(tx);
        const tr = world.readTrip(dev);
        const committed = await new Promise((res, rej) => world.at(tr.at, () => {
          if (tr.ok !== true){ rej(Object.assign(new Error('Transaction commit failed: unavailable'), { code: 'unavailable' })); return; }
          const stale = FAKE_FAULT !== 'no-tx-retry' && [...reads].some(([p, v]) => { const d = world.doc(p); return (d ? d.version : 0) !== v; });
          if (stale){ world.txRetries++; world.log(`${tab.name} transaction: a document changed since it was read, re-running`); res(false); return; }
          try { for (const [p, op] of writes) world.applyOp(p, op); } catch (e){ rej(e); return; }
          for (const [p, op] of writes) world.landed.push({ tab: tab.name, at: world.now, path: p, kind: op.kind, data: clone(op.data), tx: true });
          if (writes.length){ world.txCommits++; world.log(`${tab.name} transaction COMMITTED: ${writes.map(w => summarize(w[1].data)).join(' ; ')}`); }
          res(true);
        }, tab, 'net'));
        if (committed) return out;
      }
      throw Object.assign(new Error('Transaction failed after 5 attempts'), { code: 'aborted' });
    })().finally(() => { rec.to = world.now; }); }
  };
  return db;
}
function summarize(d){
  const parts = [];
  const walk = (v, p, depth) => {
    if (v instanceof FieldDelete){ parts.push(p + '=DELETE'); return; }
    if (isMap(v) && depth < 2 && Object.keys(v).length){ for (const k of Object.keys(v)) walk(v[k], p ? p + '.' + k : k, depth + 1); return; }
    if (isMap(v) && !Object.keys(v).length){ parts.push(p + '={}'); return; }
    const s = JSON.stringify(v); parts.push(p + '=' + (s && s.length > 60 ? s.slice(0, 57) + '...' : s));
  };
  walk(d, '', 0);
  return parts.filter(x => !/^(name|email)=/.test(x)).join(' ') || '(name/email only)';
}

/* ─────────────────────────── the fake's self-test (F1-F11) ─────────────────────────── */
async function fakeSelfTest(){
  const out = [];
  const dev = { phases: [], phaseAt(t){ for (const p of this.phases) if (t < p.until) return p; return { phase: 'up', until: Infinity }; } };
  const mk = () => { const w = new World(7); const tab = { name: 'T', device: dev, alive: true, lastLandAt: 0, stallQueued: 0, net: [] }; return { w, tab, db: makeClient(w, tab) }; };
  const check = (name, ok, detail) => out.push({ name, ok: !!ok, detail });
  const P = 'progress/u';
  {
    const { w, db } = mk();
    w.docs.set(P, { data: { a: { x: 1, y: { z: 2, q: 3 } }, arr: [1, 2, 3], keep: 'k', m: { k1: 1 } }, version: 1 });
    db.collection('progress').doc('u').set({ a: { y: { z: 9 } }, arr: [7], m: {} }, { merge: true });
    await w.runUntil(w.now + 1000);
    const d = w.docs.get(P).data;
    check('F1 merge keeps fields it does not name, at every depth', d.a.x === 1 && d.a.y.q === 3 && d.a.y.z === 9 && d.keep === 'k', JSON.stringify(d));
    check('F2 an empty map in a merge replaces the stored map', JSON.stringify(d.m) === '{}', JSON.stringify(d.m));
    check('F3 arrays are replaced whole', JSON.stringify(d.arr) === '[7]', JSON.stringify(d.arr));
  }
  {
    const { w, db } = mk();
    w.docs.set(P, { data: { c: { k1: true, k2: true } }, version: 1 });
    db.collection('progress').doc('u').set({ c: { k1: DELETE }, n: { only: DELETE } }, { merge: true });
    let threw = false; try { db.collection('progress').doc('u').set({ c: { k2: DELETE } }); } catch { threw = true; }
    await w.runUntil(w.now + 1000);
    const d = w.docs.get(P).data;
    check('F4 FieldValue.delete() removes the field in a merge, creates nothing, and is refused without merge', !('k1' in d.c) && d.c.k2 === true && !('n' in d) && threw, JSON.stringify(d));
  }
  {
    const { w, db } = mk();
    w.docs.set(P, { data: { games: { dk: { a: 1, b: 2 }, sd: 1 } }, version: 1 });
    db.collection('progress').doc('u').update({ 'games.dk': { c: 3 } });
    let rejected = false; db.collection('progress').doc('missing').update({ x: 1 }).catch(() => { rejected = true; });
    await w.runUntil(w.now + 1000);
    const d = w.docs.get(P).data;
    check('F5 update() replaces the field at a path whole, leaves its siblings, refuses a missing doc', JSON.stringify(d.games.dk) === '{"c":3}' && d.games.sd === 1 && rejected, JSON.stringify(d));
  }
  {
    const { w, db } = mk();
    w.docs.set(P, { data: { a: 1, b: 2 }, version: 1 });
    db.collection('progress').doc('u').set({ c: 3 });
    await w.runUntil(w.now + 1000);
    check('F6 set() without merge replaces the document', JSON.stringify(w.docs.get(P).data) === '{"c":3}', JSON.stringify(w.docs.get(P).data));
  }
  {
    const { db } = mk();
    let threw = false; try { db.collection('progress').doc('u').set({ a: { b: undefined } }, { merge: true }); } catch { threw = true; }
    check('F7 undefined is refused', threw);
  }
  {
    const { w, db } = mk();
    const data = { r: { k: 'first' } };
    db.collection('progress').doc('u').set(data, { merge: true });
    data.r.k = 'changed later';
    await w.runUntil(w.now + 1000);
    check('F8 set() reads its data when called', w.docs.get(P).data.r.k === 'first', JSON.stringify(w.docs.get(P).data));
  }
  {
    const { w, db } = mk();
    dev.phases = [{ phase: 'slow', until: T0 + 100, lat: 3000 }];
    db.collection('progress').doc('u').set({ v: 'slow first' }, { merge: true });
    w.now = T0 + 200;
    db.collection('progress').doc('u').set({ v: 'fast second' }, { merge: true });
    await w.runUntil(w.now + 10000);
    dev.phases = [];
    check('F9 one client\'s writes land in the order issued', w.docs.get(P).data.v === 'fast second', JSON.stringify(w.docs.get(P).data));
  }
  {
    const { w, db, tab } = mk();
    const tab2 = { name: 'T2', device: dev, alive: true, lastLandAt: 0, stallQueued: 0, net: [] };
    const db2 = makeClient(w, tab2);
    w.docs.set(P, { data: { n: 0, list: {} }, version: 1 });
    const ref = db.collection('progress').doc('u'), ref2 = db2.collection('progress').doc('u');
    let runs = 0;
    const bump = (d, tag) => d.runTransaction(async tx => { runs++; const s = await tx.get(ref); const v = s.data(); tx.update(ref, { n: v.n + 1, list: Object.assign({}, v.list, { [tag]: true }) }); });
    const p1 = bump(db, 'a'), p2 = bump(db2, 'b');
    let failed = null;
    await w.runUntil(w.now + 10000);
    await Promise.all([p1, p2]).catch(e => { failed = e; });
    const d = w.docs.get(P).data;
    check('F10 a transaction re-runs when its document changed before the commit', d.n === 2 && d.list.a && d.list.b && runs >= 3 && !failed, JSON.stringify(d) + ' runs=' + runs);
    void tab; void ref2;
  }
  {
    const { w, db, tab } = mk();
    dev.phases = [{ phase: 'stall', until: T0 + 5000 }];
    db.collection('progress').doc('u').set({ lost: true }, { merge: true });
    w.now = T0 + 1000; tab.alive = false; w.killTimers(tab);
    await w.runUntil(T0 + 8000);
    const lost = !w.docs.get(P);
    const s2 = mk();
    s2.db.collection('progress').doc('u').set({ kept: true }, { merge: true });
    await s2.w.runUntil(T0 + 8000);
    dev.phases = [];
    check('F11 a write queued behind a stall is lost when the tab closes, and lands on reconnect when it stays open', lost && s2.w.docs.get(P) && s2.w.docs.get(P).data.kept === true);
  }
  {
    const { db } = mk();
    let threw = false; try { db.collection('progress').doc('u').update({ games: { dk: DELETE } }); } catch { threw = true; }
    check('F4b update() refuses a FieldValue.delete() nested inside a map value', threw);
  }
  {
    const { w, db } = mk();
    dev.phases = [{ phase: 'offline', until: T0 + 4000 }];
    let refused = false, readFailed = false;
    db.collection('progress').doc('u').set({ queued: true }, { merge: true }).catch(() => { refused = true; });
    db.collection('progress').doc('u').get({ source: 'server' }).catch(() => { readFailed = true; });
    await w.runUntil(T0 + 3000);
    const before = !!w.docs.get(P);
    await w.runUntil(T0 + 8000);
    dev.phases = [];
    check('F12 offline: a set() waits for the reconnect and then lands; a read fails at once', !before && !refused && readFailed && w.docs.get(P) && w.docs.get(P).data.queued === true);
  }
  {
    const { w, db } = mk();
    w.docs.set(P, { data: { kept: 'server', n: 1 }, version: 1 });
    dev.phases = [{ phase: 'offline', until: T0 + 4000 }];
    const got = {};
    db.collection('progress').doc('u').get().then(s => { got.empty = 'resolved'; }, () => { got.empty = 'rejected'; });
    await w.runUntil(T0 + 1500);
    db.collection('progress').doc('u').set({ q: 1 }, { merge: true });
    db.collection('progress').doc('u').get().then(s => { got.plain = { exists: s.exists, cache: !!(s.metadata && s.metadata.fromCache), data: s.data() }; }, () => { got.plain = 'rejected'; });
    db.collection('progress').doc('u').get({ source: 'server' }).then(() => { got.server = 'resolved'; }, () => { got.server = 'rejected'; });
    await w.runUntil(T0 + 8000);
    dev.phases = [];
    check('F13 offline: get() answers from the cache with ONLY the queued fields when a write is queued (fromCache), rejects with nothing queued; get({source:"server"}) rejects', got.empty === 'rejected' && got.server === 'rejected' && got.plain && got.plain.exists === true && got.plain.cache === true && JSON.stringify(got.plain.data) === '{"q":1}', JSON.stringify(got));
  }
  {
    const { w, db } = mk();
    w.docs.set(P, { data: { v: 1 }, version: 1 });
    dev.phases = [{ phase: 'hang', until: T0 + 4000 }];
    let settled = false;
    db.collection('progress').doc('u').get({ source: 'server' }).then(() => { settled = true; }, () => { settled = true; });
    db.collection('progress').doc('u').set({ w: 2 }, { merge: true });
    await w.runUntil(T0 + 30000);
    dev.phases = [];
    check('F14 hang: a read sent into it never settles; a write waits for the end of the phase and lands', !settled && w.docs.get(P).data.w === 2, JSON.stringify({ settled, d: w.docs.get(P).data }));
  }
  {
    const { w, db } = mk();
    w.docs.set(P, { data: { v: 1 }, version: 1 });
    dev.phases = [{ phase: 'denied', until: T0 + 2000 }, { phase: 'offline', until: T0 + 4000 }];
    const codes = [];
    db.collection('progress').doc('u').get({ source: 'server' }).then(() => codes.push('ok'), e => codes.push(e && e.code));
    await w.runUntil(T0 + 2500);
    db.collection('progress').doc('u').get({ source: 'server' }).then(() => codes.push('ok'), e => codes.push(e && e.code));
    await w.runUntil(T0 + 8000);
    dev.phases = [];
    check('F15 a read in a denied phase rejects with permission-denied; an offline read with unavailable', codes.join() === 'permission-denied,unavailable', JSON.stringify(codes));
  }
  return out;
}

/* ─────────────────────────── a browser tab running the real site ─────────────────────────── */
const SCRIPT_CACHE = new Map();
function siteScripts(root){
  if (SCRIPT_CACHE.has(root)) return SCRIPT_CACHE.get(root);
  const mods = readdirSync(root).filter(f => /^module-\d+\.js$/.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const files = ['i18n.js', 'guitar-diagrams.js', 'class-activities.js', 'config-main.js', ...mods, ...siteParts('app.js', root)];
  /* A site script that does not parse is a SITE fault (exit 1 with a FAIL line naming it), not a crash of this tool. */
  const list = files.map(f => {
    try { return { f, s: new vm.Script(readFileSync(join(root, f), 'utf8'), { filename: f }) }; }
    catch (e){ if (e && e.name === 'SyntaxError') throw Object.assign(new Error(`${f} does not parse: ${e.message}`), { siteFile: f }); throw e; }
  });
  SCRIPT_CACHE.set(root, list);
  return list;
}
const USER = { uid: 'uid-test-a1', displayName: 'Test Student A', email: 'student.a@example.test', photoURL: null };

function makeTab(world, name, device, opts){
  const tab = { name, device, alive: true, hidden: false, docL: {}, winL: {}, lastLandAt: 0, stallQueued: 0, faults: [], net: [], onlines: [], sdkLoads: [], msgs: [], boxes: [],
    sdkBlockedUntil: opts.sdkBlockedUntil || 0, sdkMs: opts.sdkMs || 150, sdkLoadedAt: null, sdkAttempts: 0 };
  const els = {};
  /* Ids the site only ever creates itself and appends to <body> (opts.absent, directed L16: 'period-overlay'): not found
     until a box with that id is on the page, as in a browser. Every other id finds a stub element, as before. */
  const absent = new Set(opts.absent || []);
  const mkEl = id => {
    const e = {
      id, style: { setProperty(){}, removeProperty(){}, getPropertyValue(){ return ''; } }, dataset: {}, children: [], _h: '',
      classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } },
      get innerHTML(){ return this._h; }, set innerHTML(v){ this._h = v; },
      textContent: '', value: '', hidden: false, checked: false, isConnected: true, src: '',
      addEventListener(){}, removeEventListener(){}, appendChild(c){ return c; }, removeChild(){}, remove(){}, append(){}, prepend(){},
      setAttribute(){}, getAttribute(){ return null; }, removeAttribute(){}, hasAttribute(){ return false; }, toggleAttribute(){},
      querySelector(){ return null; }, querySelectorAll(){ return []; }, closest(){ return null; }, matches(){ return false; },
      focus(){}, blur(){}, click(){}, scrollIntoView(){}, scrollTo(){}, insertAdjacentHTML(){}, insertAdjacentElement(){},
      cloneNode(){ return mkEl(''); }, contains(){ return false; },
      getBoundingClientRect(){ return { top: 0, left: 0, width: 0, height: 0, bottom: 0, right: 0 }; }
    };
    return e;
  };
  const head = mkEl('head');
  /* The Firestore SDK is a <script> the site appends (boot.js loadFirestoreSdk): it loads after sdkMs, or errors while the CDN is blocked. */
  head.appendChild = s => {
    if (s && /firestore/.test(s.src || '')){
      tab.sdkAttempts++;
      /* When each load of the SDK script was in flight (R10's strict reading, the R10-online-retry tag). */
      const load = { from: world.now, to: Infinity };
      tab.sdkLoads.push(load);
      if (world.now < tab.sdkBlockedUntil || device.phaseAt(world.now).phase === 'offline') world.at(world.now + 400, () => { load.to = world.now; world.log(`${name} Firestore SDK blocked (onerror)`); callSite(tab, () => s.onerror && s.onerror()); }, tab, 'timer');
      else world.at(world.now + tab.sdkMs, () => {
        load.to = world.now;
        if (!ctx.firebase.firestore){ ctx.firebase.firestore = firestoreFn; }
        if (tab.sdkLoadedAt == null) tab.sdkLoadedAt = world.now;
        world.log(`${name} Firestore SDK loaded`);
        callSite(tab, () => s.onload && s.onload());
      }, tab, 'timer');
    }
    return s;
  };
  /* The save indicator (.save-ind): the message key the site shows is recorded with its time (R18). */
  const saveInd = mkEl('save-ind');
  saveInd.setAttribute = (n, v) => { if (n === 'data-i18n') tab.msgs.push({ t: world.now, key: String(v) }); };
  saveInd.removeAttribute = n => { if (n === 'data-i18n') tab.msgs.push({ t: world.now, key: '' }); };
  /* Boxes the site appends to <body> (the top notices: topNoticeParts, app/boot.js): each with its id, the i18n key of
     its line, when it was added and when it was removed (2026-11-16: the "not loaded yet" line, save.notLoaded). An
     element made by createElement keeps its attributes and children and records its remove(); getElementById finds
     a box still on the page. */
  const body = mkEl('body');
  body.appendChild = c => {
    if (c && c.id){
      const keyOf = e => (e.attrs && e.attrs['data-i18n']) || (e.kids || []).map(keyOf).find(Boolean) || null;
      tab.boxes.push({ id: c.id, el: c, key: keyOf(c), at: world.now });
    }
    return c;
  };
  const made = () => {
    const e = mkEl('');
    e.attrs = {}; e.kids = []; e.removedAt = null;
    e.setAttribute = (n, v) => { e.attrs[n] = String(v); };
    e.getAttribute = n => (n in e.attrs ? e.attrs[n] : null);
    e.append = (...k) => { e.kids.push(...k); };
    e.remove = () => { if (e.removedAt == null) e.removedAt = world.now; };
    return e;
  };
  const storage = () => ({ _d: {}, getItem(k){ return Object.prototype.hasOwnProperty.call(this._d, k) ? this._d[k] : null; }, setItem(k, v){ this._d[k] = String(v); }, removeItem(k){ delete this._d[k]; }, clear(){ this._d = {}; }, key(i){ return Object.keys(this._d)[i] ?? null; }, get length(){ return Object.keys(this._d).length; } });
  const db = makeClient(world, tab);
  const firestoreFn = () => db;
  firestoreFn.FieldValue = { delete: () => DELETE, increment: n => new FieldIncrement(n) };
  const auth = { currentUser: null, onAuthStateChanged(cb){ tab.authCb = cb; return () => {}; }, signOut(){ return Promise.resolve(); } };
  const intervals = new Map();
  const ctx = {
    console: { log(){}, info(){}, debug(){}, warn: (...a) => { world.log(`${name} console.warn: ${a.map(x => x && x.message ? x.message : String(x)).join(' ').slice(0, 160)}`); }, error: (...a) => { world.log(`${name} console.error: ${a.map(String).join(' ').slice(0, 160)}`); } },
    document: {
      documentElement: mkEl('html'), head, body, readyState: 'complete',
      getElementById(id){ const box = tab.boxes.filter(b => b.id === id && b.el.removedAt == null).pop(); if (box) return box.el; if (absent.has(id)) return null; return els[id] || (els[id] = mkEl(id)); },
      querySelector(){ return null; }, querySelectorAll(sel){ return /\.save-ind\b/.test(String(sel)) ? [saveInd] : []; }, createElement(){ return made(); }, createDocumentFragment(){ return mkEl(''); }, createTextNode(){ return mkEl(''); },
      addEventListener(type, fn){ (tab.docL[type] = tab.docL[type] || []).push(fn); }, removeEventListener(type, fn){ tab.docL[type] = (tab.docL[type] || []).filter(f => f !== fn); },
      fonts: { ready: Promise.resolve() },
      get hidden(){ return tab.hidden; }, get visibilityState(){ return tab.hidden ? 'hidden' : 'visible'; }
    },
    localStorage: device.localStorage, sessionStorage: storage(),
    location: { hostname: 'class.example.test', protocol: 'https:', href: 'https://class.example.test/', pathname: '/', search: '', hash: '', reload(){ tab.reloaded = true; } },
    history: { scrollRestoration: 'auto', replaceState(){}, pushState(){}, length: 1 },
    navigator: { userAgent: 'save-loop', language: 'en', get onLine(){ return !device.offlineNow; } },
    setTimeout: (fn, ms, ...args) => world.at(world.now + Math.max(0, Number(ms) || 0), () => callSite(tab, () => fn(...args)), tab, 'timer'),
    clearTimeout: id => { if (id != null) world.cancel(id); },
    setInterval: (fn, ms, ...args) => {
      const key = {};
      const every = Math.max(10, Number(ms) || 0);
      const arm = () => { const id = world.at(world.now + every, () => { arm(); callSite(tab, () => fn(...args)); }, tab, 'timer'); intervals.set(key, id); };
      arm(); const handle = 'iv' + (++world.seq); intervals.set(handle, key); return handle;
    },
    clearInterval: h => { const key = intervals.get(h); if (key){ world.cancel(intervals.get(key)); intervals.delete(key); intervals.delete(h); } },
    requestAnimationFrame: () => 0, cancelAnimationFrame(){},
    matchMedia: () => ({ matches: false, addEventListener(){}, removeEventListener(){}, addListener(){} }),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    fetch: () => Promise.reject(new Error('no network in save-loop')),
    CustomEvent: class { constructor(t, o){ this.type = t; Object.assign(this, o || {}); } },
    Image: class {}, Audio: class { play(){ return Promise.resolve(); } pause(){} load(){} },
    performance: { now: () => world.now - T0 + 1000 },
    URLSearchParams, URL, TextEncoder, TextDecoder,
    CSS: { escape: v => String(v).replace(/[^a-zA-Z0-9_-]/g, c => '\\' + c), supports: () => false },
    addEventListener(type, fn){ (tab.winL[type] = tab.winL[type] || []).push(fn); }, removeEventListener(){}, dispatchEvent(){}, scrollTo(){}, scrollBy(){},
    innerWidth: 1366, innerHeight: 657, devicePixelRatio: 1,
    firebase: { initializeApp(){}, auth: Object.assign(() => auth, { GoogleAuthProvider: class {} }) },
    firebaseConfig: {},
    __clock: () => world.now, __rand: rng(opts.seed || 1), __user: USER
  };
  ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  tab.ctx = ctx;
  vm.runInContext(`(function(){
    const D = Date, clock = __clock;
    function FakeDate(...a){ if (!new.target) return new D(clock()).toString(); return a.length ? new D(...a) : new D(clock()); }
    FakeDate.prototype = D.prototype; FakeDate.now = () => clock(); FakeDate.UTC = D.UTC; FakeDate.parse = D.parse;
    globalThis.Date = FakeDate;
    Math.random = __rand;
  })();`, ctx);
  for (const { f, s } of siteScripts(opts.root)){
    try { s.runInContext(ctx, { timeout: 10000 }); }
    catch (e){ throw new Error(`save-loop: ${f} did not load in the tab (${e.message}). The stub DOM may need extending.`); }
  }
  tab.ctx = ctx;
  tab.run = code => vm.runInContext(code, ctx, { timeout: 10000 });
  return tab;
}
/* The site's sign-in (app/start.js onAuthStateChanged), the steps this tool runs: the progress read, the legacy ticks,
   and, when that read failed, the background retry (start.js starts it once the app is on screen; this tool takes the
   app as on screen when the sign-in has run: __booted). loadClassConfig, progressStartOverAtSignIn and showApp are not
   run here (the reset cases run the first two). */
const SIGN_IN = 'currentUser = __user; auth.currentUser = __user; (async () => { await loadProgress(); caAdoptLocalTicks(); progressLoadRetryStart(); })().finally(() => __booted())';
/* Run site code from a timer or an event; a throw or a rejected promise is a fault (R12). It runs through the vm with a
   10 s timeout, so a synchronous endless loop is a fault too instead of a hang the watchdog cannot interrupt. */
const CB_SCRIPT = new vm.Script('__cb()');
function callSite(tab, fn){
  if (!tab.alive) return;
  try {
    tab.ctx.__cb = fn;
    const r = tab.ctx.firebase ? CB_SCRIPT.runInContext(tab.ctx, { timeout: 10000 }) : fn();
    if (r && typeof r.then === 'function') r.then(null, e => tab.faults.push('unhandled rejection: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : String(e))));
  } catch (e){ tab.faults.push('threw: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : String(e))); }
}
/* L8's stand-in for a game's box on the page (2026-12-03): appended to <body> (so getElementById finds it), with the
   three things cardGamesBusy's on-screen test reads; `closed` puts it inside a closed card. Code run in the page. */
const L8_BOX = (id, closed) => `(() => { const b = document.createElement('div'); b.id = ${JSON.stringify(id)}; b.isConnected = true;
  b.closest = () => ${closed ? '({})' : 'null'}; b.getClientRects = () => [1]; document.body.appendChild(b); })(); `;
function siteCall(tab, code){
  return callSite(tab, () => tab.run(code));
}

/* ─────────────────────────── the oracle (never calls the site) ─────────────────────────── */
const ABSENT = undefined;
const canon = v => {
  if (v === ABSENT) return '∅';
  if (v instanceof FieldDelete) return '∅';
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
  return JSON.stringify(v);
};
const pad2 = n => String(n).padStart(2, '0');
function oDay(ms){ const d = new Date(ms); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
/* R5's weekend rule, written from the rule's words in UTC arithmetic (not the site's local-noon walk): the streak
   continues when the last day is before today and every day strictly between is a Saturday or Sunday. */
function oStreakContinues(last, today){
  const u = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof s === 'string' ? s : ''); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN; };
  const a = u(last), b = u(today);
  if (!(a < b)) return false;
  for (let x = a + 86400000; x < b; x += 86400000){ const w = new Date(x).getUTCDay(); if (w !== 0 && w !== 6) return false; }
  return true;
}
const MODELLED = ['completed', 'caSteps', 'classActivities', 'responses', 'practiceLog', 'exitChecks', 'streak', 'skills', 'period'];
const HELD_ON_FAILED_LOAD = new Set(['streak', 'games', 'practiceLog', 'exitChecks']);
/* A record: the unit an action changes. Keyed maps: [field, key]; the streak and the deck bests are one record each. */
function recordsOfDoc(d){
  const out = [];
  if (!d) return out;
  for (const f of ['completed', 'caSteps', 'classActivities', 'responses', 'practiceLog', 'exitChecks', 'skills']) if (isMap(d[f])) for (const k of Object.keys(d[f])) out.push([f, k]);
  if ('streak' in d) out.push(['streak']);
  if ('period' in d) out.push(['period']);
  if (isMap(d.games) && 'dk' in d.games) out.push(['games', 'dk']);
  return out;
}
const rkey = r => r.join('\u0001');
function getRec(d, r){ let o = d; for (const p of r){ if (!o || typeof o !== 'object') return ABSENT; o = o[p]; } return clone(o); }
/* R9: the Module 4/5 move, written from save.js's header prose. */
function oMapId(id){
  if (typeof id !== 'string') return id;
  let m = /^(practice-)?m([45])(w\d.*)$/.exec(id);
  if (m) return (m[1] || '') + 'm' + (m[2] === '4' ? '5' : '4') + m[3];
  m = /^mr([45])(-.*)?$/.exec(id);
  if (m) return 'mr' + (m[1] === '4' ? '5' : '4') + (m[2] || '');
  m = /^chords-m([45])$/.exec(id);
  if (m) return 'chords-m' + (m[1] === '4' ? '5' : '4');
  return id;
}
function oRemap(d){
  const o = clone(d);
  const keys = map => { const n = {}; for (const k of Object.keys(map)) n[oMapId(k)] = map[k]; return n; };
  for (const f of ['skills', 'responses', 'completed', 'practiceLog']) if (isMap(o[f])) o[f] = keys(o[f]);
  if (isMap(o.games)) for (const f of ['coachSkill', 'drillSkill', 'dk']) if (isMap(o.games[f])) o.games[f] = keys(o.games[f]);
  if (o.lastModule === 4 || o.lastModule === 5) o.lastModule = 9 - o.lastModule;
  if (o.lastModule === '4' || o.lastModule === '5') o.lastModule = String(9 - Number(o.lastModule));
  if ('lastSet' in o) o.lastSet = oMapId(o.lastSet);
  if (isMap(o.songReady)) for (const s of Object.keys(o.songReady)) if (isMap(o.songReady[s])){ const n = {}; for (const k of Object.keys(o.songReady[s])) n[k === '4' ? '5' : k === '5' ? '4' : k] = o.songReady[s][k]; o.songReady[s] = n; }
  return o;
}
const isMarked = d => !!(d && d.migrations && d.migrations.swap45 === true);
/* R5: the streak bump at time t. */
const STREAK = t => prev => {
  const day = oDay(t);
  const s = isMap(prev) ? clone(prev) : { count: 0, lastDay: null };
  if (s.lastDay === day) return prev;
  s.count = oStreakContinues(s.lastDay, day) ? (s.count || 0) + 1 : 1; s.lastDay = day; return s;
};
/* A tab's own view of the doc, as the oracle models it: what it loaded (nothing after a failed read), then its own
   actions. Used to keep the scripted student to what the screen offers (an action that changes nothing on that tab's
   screen is not done) and for the K1/K2 rules. */
function setRec(d, r, v){
  let o = d;
  for (let i = 0; i < r.length - 1; i++){ if (!isMap(o[r[i]])) o[r[i]] = {}; o = o[r[i]]; }
  if (v === ABSENT) delete o[r[r.length - 1]]; else o[r[r.length - 1]] = clone(v);
}
/* The effects of one action: [{ rec, fn(prev) -> next }], in the oracle's own words (R1-R7, R14-R16). */
function effectsOf(a, CHECKS){
  const day = oDay(a.t);
  switch (a.kind){
    case 'step': return [{ rec: ['completed', a.key], fn: () => a.on ? true : ABSENT }];
    case 'caStep': return [{ rec: ['caSteps', a.key], fn: () => a.on ? true : ABSENT }];
    case 'activity': return [{ rec: ['classActivities', a.key], fn: () => a.on ? true : ABSENT }];
    case 'answer': return [{ rec: ['responses', a.key], fn: () => a.text }];
    case 'rep': return [{ rec: ['practiceLog', a.key], fn: prev => {
      const e = isMap(prev) ? clone(prev) : { reps: 0 };
      if (e.lastDay !== day){ e.lastDay = day; e.todayCount = 0; }
      e.reps = (e.reps || 0) + 1; e.todayCount = (e.todayCount || 0) + 1; e.last = a.t;
      if (typeof a.best === 'number') e.best = Math.max(e.best || 0, a.best);
      return e;
    } }];
    case 'dk': return [{ rec: ['games', 'dk'], fn: prev => {
      const m = isMap(prev) ? clone(prev) : {};
      if ((m[a.key] || 0) >= a.n) return prev;
      m[a.key] = a.n; m.at = day; return m;
    } }];
    case 'streak': return [{ rec: ['streak'], fn: STREAK(a.t) }];
    case 'path': return a.keys.map(k => ({ rec: ['caSteps', `${a.key}:path:${k}`], fn: () => k === a.pick ? true : ABSENT, path: true }));
    /* R14: the checklist cell and a Module Review rating set the value the student sees next (a.result, worked out from
       that tab's own view when the student acts); a fresh "I've got it" also counts the day for the streak (R5). */
    case 'skill': case 'rate': {
      const out = [{ rec: ['skills', a.key], fn: () => a.result }];
      if (a.bump) out.push({ rec: ['streak'], fn: STREAK(a.t) });
      return out;
    }
    /* R15: the period picked replaces the stored one. */
    case 'period': return [{ rec: ['period'], fn: () => a.value }];
    /* R16: a PR entry appends {value, date} to that key's history (an old bare value becomes its first entry, with no
       date), keeping the last 8 (save.js:487-490, "a short history instead of a single overwritten value"). */
    case 'pr': return [{ rec: ['responses', a.key], fn: prev => {
      const arr = Array.isArray(prev) ? clone(prev) : (prev != null && prev !== '' ? [{ value: prev, date: null }] : []);
      arr.push({ value: a.value, date: new Date(a.t).toISOString() });
      if (arr.length > 8) arr.shift();
      return arr;
    } }];
    case 'check': {
      const items = CHECKS[a.key];
      const score = items.reduce((n, ans, i) => n + (String(a.picks[i]) === String(ans) ? 1 : 0), 0);
      return [
        { rec: ['exitChecks', a.key], fn: prev => ({ score, total: items.length, picks: a.picks.map(String), at: day, attempts: ((prev && prev.attempts) || 0) + 1 }) },
        { rec: ['classActivities', a.key], fn: () => true, checkMark: true }
      ];
    }
  }
  throw new Error('oracle: unknown action ' + a.kind);
}
function flatten(v, prefix, out){
  if (isMap(v) && Object.keys(v).length){ for (const k of Object.keys(v)) flatten(v[k], prefix.concat(k), out); }
  else out.set(prefix.join('.'), canon(v));
  return out;
}
/* R10: is there a clean point for this tab at or after t? */
function cleanAfter(tab, t, upOver, loose, strict){
  const B = tab.sdkBlockedUntil;
  if (!tab.pokes) return false;
  const alive = s => tab.closeAt == null || tab.closeAt > s;
  for (const s of tab.pokes) if (s >= t && s >= B && alive(s + 6000) && upOver(s - 2000, s + 6000)) return true;
  /* Back online: the site re-arms the save (shell.js 'online' listener), provided none of this tab's writes is still on the wire. */
  for (const s of tab.onlines) if (s >= t && s >= B && alive(s + 6000) && upOver(s, s + 6000) && !tab.net.some(n => n.from < s && n.to > s) && !(strict && tab.sdkLoads.some(n => n.from < s && n.to > s))) return true;
  if (tab.closeAt != null && tab.killKind !== 'die' && !(loose && tab.killKind === 'close' && tab.dropUnload) && tab.closeAt >= t && tab.closeAt >= B && tab.sdkLoadedAt != null && tab.sdkLoadedAt <= tab.closeAt && !tab.unmarkedAtLoad && upOver(tab.closeAt - 2000, tab.closeAt + 1500)) return true;
  return false;
}
function oracle(sc, world, tabs){
  const fails = [], known = [];
  const end = world.docs.get('progress/' + USER.uid);
  const stored = end ? end.data : null;
  const initialMarked = isMarked(sc.initial);
  const base = sc.initial ? (initialMarked ? clone(sc.initial) : oRemap(sc.initial)) : null;
  const tabBy = Object.fromEntries(tabs.map(t => [t.name, t]));
  for (const t of tabs) loadFacts(world, t);
  /* The stored doc as it stood at time t (a fact of the fake world: the writes that had landed by then). */
  const storedAt = t => { let d = sc.initial; for (const h of world.docHist){ if (h.at > t) break; d = h.data; } return d; };
  /* The ledger, with owed flags (R8, R10). `owed` counts a close as a clean point; `owedLoose` does not when that
     scenario's unload writes are not delivered (K3). */
  const acts = sc.actions.filter(a => a.done).slice().sort((x, y) => x.t - y.t || x.i - y.i);
  const recs = new Map();
  const addRec = r => { if (!recs.has(rkey(r))) recs.set(rkey(r), { rec: r, effs: [] }); return recs.get(rkey(r)); };
  for (const r of recordsOfDoc(base)) addRec(r);
  for (const r of recordsOfDoc(stored)) addRec(r);
  let owedN = 0, notOwedN = 0;
  for (const a of acts){
    const tab = tabBy[a.tab];
    const up = (x, y) => tab.device.upOver(x, y);
    const clean = cleanAfter(tab, a.t, up, false), cleanLoose = cleanAfter(tab, a.t, up, true), cleanStrict = cleanAfter(tab, a.t, up, false, true);
    for (const e of effectsOf(a, sc.CHECKS)){
      const held = !tab.loadOk && (HELD_ON_FAILED_LOAD.has(e.rec[0]) || e.checkMark);
      /* R8b: a PR entry typed after a failed sign-in read is never sent: the stored history stays as it was. The effect
         stays in that tab's own view (the screen shows it) but no accepted value applies it. */
      const dropped = !tab.loadOk && a.kind === 'pr';
      const owed = clean && !held && !dropped;
      if (owed) owedN++; else notOwedN++;
      addRec(e.rec).effs.push({ a, e, owed, owedLoose: cleanLoose && !held && !dropped, owedStrict: cleanStrict && !held && !dropped, dropped });
    }
  }
  /* Every value a record may hold: owed effects always applied, each not-owed one applied or not. */
  const acceptOf = (rec, all, flag) => {
    const effs = all.filter(x => !x.dropped);
    const free = effs.filter(x => !x[flag]);
    if (free.length > 12) throw new Error('oracle: more than 12 not-owed actions on one record; shorten the scenario');
    const okVals = new Map();
    for (let mask = 0; mask < (1 << free.length); mask++){
      let v = getRec(base, rec);
      for (const x of effs){ if (!x[flag] && !(mask & (1 << free.indexOf(x)))) continue; v = x.e.fn(v); }
      okVals.set(canon(v), v);
    }
    const accept = new Map();
    for (const v of okVals.values()) flatten(v, rec, new Map()).forEach((c, k) => { if (!accept.has(k)) accept.set(k, new Set()); accept.get(k).add(c); });
    const allLeafKeys = new Set(accept.keys());
    for (const v of okVals.values()){ const f = flatten(v, rec, new Map()); for (const k of allLeafKeys) if (!f.has(k)) accept.get(k).add('∅'); }
    accept.whole = new Set(okVals.keys());
    accept.wholeVals = [...okVals.values()];
    return accept;
  };
  let leaves = 0;
  for (const { rec, effs } of recs.values()){
    /* Which effects changed what their own tab showed (R11 K1 looks only at those). */
    /* A path effect also counts as a change when it changes the STORED doc (the site sends a path's un-tick whatever
       its screen showed). */
    for (const x of effs){
      const v = viewBefore(tabBy[x.a.tab], rec, effs, x);
      const sv = x.e.path ? getRec(storedAt(x.a.t), rec) : v;
      /* ...or when a write of that tab after it said so (an un-tick sent for a path the doc did not hold yet: another
         device's older pick may still be on its way). */
      x.changed = canon(x.e.fn(v)) !== canon(v) || canon(x.e.fn(sv)) !== canon(sv)
        || (!!x.e.path && world.landed.some(w => w.tab === x.a.tab && !w.tx && w.at >= x.a.t && sentLeaf(w.data, rec) === canon(x.e.fn(sv))));
    }
    const accept = acceptOf(rec, effs, 'owed');
    const loose = acceptOf(rec, effs, 'owedLoose');
    const strict = acceptOf(rec, effs, 'owedStrict');
    const got = flatten(getRec(stored, rec), rec, new Map());
    for (const k of got.keys()) if (!accept.has(k)) accept.set(k, new Set(['∅']));
    for (const [k, set] of accept){
      leaves++;
      const g = got.has(k) ? got.get(k) : '∅';
      if (set.has(g)) continue;
      /* R11 K3: the write sent while the tab unloaded never arrived. */
      if (loose.has(k) && loose.get(k).has(g)){ known.push({ kind: 'K3 unload write lost', leaf: k, stored: g, accept: [...set] }); continue; }
      /* R11 K2: path picks. */
      const lastOwed = effs.filter(x => x.owed).pop();
      if (lastOwed && lastOwed.e.path && g === 'true'){
        const y = lastOwed.a.tab;
        const yView = viewBefore(tabBy[y], rec, effs, lastOwed);
        /* ...and the pick that stands came from another tab that did hold it. */
        const other = tabs.find(t => t.name !== y && viewsOf(t, rec, effs).has('true'));
        /* ...and Y's view lacked it because Y loaded before it was there, not because Y's read failed (R2-2); and the
           tab holding the old pick re-sent it AFTER Y's un-tick of it landed (R4-3): Y's pick must always un-tick the
           other paths, so a standing old pick is only ever another tab's stale copy landing later. */
        const yUntick = world.landed.filter(w => w.tab === y && !w.tx && w.at >= lastOwed.a.t && sentLeaf(w.data, leafPath0(k)) === '∅').map(w => w.at);
        const resent = other && yUntick.length && world.landed.some(w => w.tab === other.name && !w.tx && w.at > Math.min(...yUntick) && sentLeaf(w.data, leafPath0(k)) === 'true');
        if (canon(yView) === '∅' && tabBy[y].loadOk && other && resent){ known.push({ kind: 'K2 path picks', leaf: k, stored: g, accept: [...set], by: other.name }); continue; }
      }
      /* R11 K1: a key both tabs hold. */
      const leafPath = k.split('.');
      const k1 = world.landed.find(w => {
        if (w.path !== 'progress/' + USER.uid || w.tx || sentLeaf(w.data, leafPath) !== g) return false;
        const lastOther = effs.filter(x => x.owed && x.changed && x.a.tab !== w.tab).pop();
        if (!lastOther || w.at < lastOther.a.t) return false;
        /* ...and the value sent is what the sender's view held WHEN it sent the write (F8), not any value it once held
           (R2-1). A write that says something its own tab's view no longer held at that moment is that tab's own action
           lost (a pick not un-ticked), a failure. A sender's own later action computed from its stale copy (a rep on 0
           instead of on the other tab's 3) does match its view at send time: that is K1 itself, the other tab's work
           overwritten. */
        if ((flatten(viewAt(tabBy[w.tab], rec, effs, w.sentAt), rec, new Map()).get(k) || '∅') !== g) return false;
        /* ...and, for a sender whose read failed, the value is not a PR history it built from nothing (its outright
           answers and ticks are its own copy like any tab's; R3-4), and the sender did not change the record again
           after this write was sent (that later change is its own action lost, R3-1). */
        if (!tabBy[w.tab].loadOk && effs.some(x => x.a.tab === w.tab && x.a.kind === 'pr')) return false;
        if (effs.some(x => x.owed && x.changed && x.a.tab === w.tab && x.a.t > w.sentAt)) return false;
        /* ...and the other tab's newer value did reach the server before it was overwritten (otherwise nothing of the
           other tab's was lost to this one: its own write went missing, which is a failure). */
        const after = flatten(lastOther.e.fn(viewBefore(tabBy[lastOther.a.tab], rec, effs, lastOther)), rec, new Map()).get(k) || '∅';
        return world.landed.some(w2 => w2.tab === lastOther.a.tab && !w2.tx && w2.path === w.path && w2.at >= lastOther.a.t && w2.at <= w.at && sentLeaf(w2.data, leafPath) === after);
      });
      if (k1){ known.push({ kind: 'K1 a key both tabs hold', leaf: k, stored: g, accept: [...set], by: k1.tab, sentAt: k1.sentAt }); continue; }
      /* Exact tags for the site faults this tool has found (TAGS; R3-2): each one names the precise wrong value the
         fault leaves, so a different fault never hides behind it. */
      const failedTabs = tabs.filter(t => !t.loadOk);
      /* R16-wiped: the stored history is exactly the FINAL history a failed-read tab built from nothing. */
      const wipedByFailedTab = rec[0] === 'responses' && k === rec.join('.') && g.startsWith('[') && failedTabs.some(t => effs.some(x => x.a.kind === 'pr' && x.a.tab === t.name) && canon(viewAt(t, rec, effs, Infinity)) === g);
      /* R6-both-picks: a stored pick left standing beside a newer one picked by a failed-read tab, and no un-tick of it
         ever landed from that tab. */
      const pm = rec[0] === 'caSteps' && /^(.*):path:/.exec(rec[1] || '');
      const bothPicks = !!pm && g === 'true' && isMap(stored && stored.caSteps) && Object.keys(stored.caSteps).filter(x => x.startsWith(pm[1] + ':path:') && stored.caSteps[x] === true).length > 1
        && effs.some(x => x.a.kind === 'path' && !tabBy[x.a.tab].loadOk)
        && !world.landed.some(w => !w.tx && failedTabs.some(t => t.name === w.tab) && sentLeaf(w.data, leafPath) === '∅');
      /* R10-online-retry: the value is exactly what the doc would hold had no 'online' event that came while that tab's
         Firestore SDK was still loading (a save attempt in flight) been a clean point. */
      const onlineRetry = strict.has(k) && strict.get(k).has(g);
      const tag = wipedByFailedTab ? 'R16-wiped' : bothPicks ? 'R6-both-picks' : onlineRetry ? 'R10-online-retry' : null;
      fails.push({ msg: `${k}: stored ${g}, expected ${[...set].join(' or ')}` + (lastOwed ? ` (last owed: ${lastOwed.a.tab} ${describe(lastOwed.a)} at ${rel(lastOwed.a.t)})` : ' (no owed action: the value it started with)') + (tag ? ` [${tag}: ${TAGS[tag]}]` : ''), rule: tag });
    }
  }
  /* A record the site writes WHOLE (an exit-check result, a practice-log entry, the streak) must be one value some
     history gives, not a mixture of leaves from different ones (an old attempts count beside a new score). Checked when
     at most one tab acted on it (two tabs' whole records can legitimately merge, K1) and no leaf already failed. */
  for (const { rec, effs } of recs.values()){
    if (!['exitChecks', 'practiceLog', 'streak'].includes(rec[0])) continue;
    if (new Set(effs.map(x => x.a.tab)).size > 1) continue;
    const g = canon(getRec(stored, rec));
    const whole = acceptOf(rec, effs, 'owed').whole;
    if (whole.has(g) || fails.some(f => f.msg.startsWith(rec.join('.') + '.') || f.msg.startsWith(rec.join('.') + ':'))) continue;
    if (acceptOf(rec, effs, 'owedLoose').whole.has(g)){ known.push({ kind: 'K3 unload write lost', leaf: rec.join('.'), stored: g, accept: [...whole] }); continue; }
    /* The leaves were excused as K1 (another tab sent its whole older copy of this record over the new one): the record
       must then be that tab's whole copy, one value the oracle's model of that tab held, never a mix of the two. */
    const k1s = known.filter(k => k.kind.startsWith('K1') && (k.leaf === rec.join('.') || k.leaf.startsWith(rec.join('.') + '.')));
    if (k1s.some(k => canon(viewAt(tabBy[k.by], rec, effs, k.sentAt)) === g)) continue;
    /* ...or a mixture of two tabs' writes (R4-2): against some accepted value, every leaf that differs was excused as K1,
       and every leaf that agrees was carried by a landed write (merge kept a leaf the stale copy did not name). Counted
       on its own line: the student can see a personal best beside rep counts from another tab's stale copy. */
    const k1Leaves = new Set(k1s.map(k => k.leaf));
    const gf = flatten(getRec(stored, rec), rec, new Map());
    const mixed = k1s.length && acceptOf(rec, effs, 'owed').wholeVals.some(W => {
      const wf = flatten(W, rec, new Map());
      return [...new Set([...wf.keys(), ...gf.keys()])].every(kk => {
        const gv = gf.has(kk) ? gf.get(kk) : '∅', wv = wf.has(kk) ? wf.get(kk) : '∅';
        if (gv !== wv) return k1Leaves.has(kk);
        return gv === '∅' || world.landed.some(w => !w.tx && w.path === 'progress/' + USER.uid && sentLeaf(w.data, kk.split('.')) === gv);
      });
    });
    if (mixed){ known.push({ kind: "M2 a record left as a mixture of two tabs' writes", leaf: rec.join('.'), stored: g, accept: [...whole] }); continue; }
    leaves++;
    const onlineRetry = acceptOf(rec, effs, 'owedStrict').whole.has(g);
    fails.push({ msg: `${rec.join('.')}: stored ${g}, a mixture no history gives; expected one of ${[...whole].join(' or ')}` + (onlineRetry ? ` [R10-online-retry: ${TAGS['R10-online-retry']}]` : ''), rule: onlineRetry ? 'R10-online-retry' : null });
  }
  /* R7 invariant: an exit check marked done has a score behind it. */
  for (const id of Object.keys(sc.CHECKS)){
    if (stored && stored.classActivities && stored.classActivities[id] === true && !(stored.exitChecks && stored.exitChecks[id] && typeof stored.exitChecks[id].score === 'number')){
      /* The facts KNOWN entries are matched on: a tab whose read failed took this check, and the stored score record is
         exactly what the doc started with. */
      const byFailed = acts.some(a => a.kind === 'check' && a.key === id && !tabBy[a.tab].loadOk);
      const scoreAsStarted = canon(getRec(stored, ['exitChecks', id])) === canon(getRec(base, ['exitChecks', id]));
      /* ...and the mark had a carrier: that same tab also saved classActivities for another activity in that session. */
      const carrier = acts.some(c => c.kind === 'check' && c.key === id && !tabBy[c.tab].loadOk && acts.some(a => a.kind === 'activity' && a.key !== id && a.tab === c.tab));
      fails.push({ msg: `classActivities.${id}: the exit check is filed as done with no score behind it (R7, activities-2.js:276-287)`, rule: 'R7-mark', card: id, byFailed, scoreAsStarted, carrier });
    }
  }
  /* R18: a PR entry typed after a failed sign-in read is not saved, and the page says so: right after the entry the save
     indicator shows the not-saving message, and it shows no "Saved" before that tab's next action or its next landed
     write carrying anything but name and email (which would be saving other work). */
  for (const a of acts) if (a.kind === 'pr' && !tabBy[a.tab].loadOk){
    const t = tabBy[a.tab];
    const shown = a.msgAfter;
    const nextAct = acts.slice(acts.indexOf(a) + 1).find(b => b.tab === a.tab);
    const nextW = world.landed.find(w => w.tab === a.tab && !w.tx && w.at > a.t && Object.keys(w.data).some(f => f !== 'name' && f !== 'email'));
    const end = Math.min(nextAct ? nextAct.t : Infinity, nextW ? nextW.at : Infinity);
    const falseSaved = t.msgs.find(m => m.key === 'save.saved' && m.t > a.t && m.t < end);
    if (shown !== 'save.notSaving' || falseSaved){
      leaves++;
      fails.push({ msg: `${a.tab} ${describe(a)} at ${rel(a.t)} after a failed sign-in read: the page shows ${falseSaved ? '"save.saved" at ' + rel(falseSaved.t) : JSON.stringify(shown)}, expected "save.notSaving" and no "Saved" for it [R18-told: ${TAGS['R18-told']}]`, rule: 'R18-told' });
    }
  }
  /* R9: the doc ends marked. R13: name, email, and the fields not modelled. */
  if (stored){
    if (!isMarked(stored) && (acts.length || !initialMarked)) fails.push({ msg: 'migrations.swap45: the stored doc is not marked (R9)' });
    if (stored.name !== USER.displayName || stored.email !== USER.email) fails.push({ msg: `name/email: stored ${JSON.stringify(stored.name)} / ${JSON.stringify(stored.email)}` });
    const other = new Set(Object.keys(stored).concat(Object.keys(base || {})).filter(f => !MODELLED.includes(f) && !['name', 'email', 'migrations', 'games'].includes(f)));
    if (isMap(stored.games) || (base && isMap(base.games))) for (const g of new Set(Object.keys((stored.games || {})).concat(Object.keys((base && base.games) || {})))) if (g !== 'dk'){ leaves++; if (canon(getRec(stored, ['games', g])) !== canon(getRec(base, ['games', g]))) fails.push({ msg: `games.${g}: stored ${canon(getRec(stored, ['games', g]))}, expected ${canon(getRec(base, ['games', g]))} (not touched by the student)` }); }
    /* A checklist tick or a rating also saves the place the student is on (saveProgress: skills + place). This tool
       does not navigate between sets, so after one of those the place is not compared (not modelled). */
    if (acts.some(a => a.kind === 'skill' || a.kind === 'rate')){ other.delete('lastModule'); other.delete('lastSet'); }
    for (const f of other){ leaves++; if (canon(stored[f]) !== canon(base ? base[f] : ABSENT)) fails.push({ msg: `${f}: stored ${canon(stored[f])}, expected ${canon(base ? base[f] : ABSENT)} (not touched by the student)` }); }
  } else if (owedN > 0) fails.push({ msg: 'progress doc: never written' });
  for (const t of tabs) for (const f of t.faults) fails.push({ msg: `${t.name}: site code ${f} (R12)` });
  for (const f of world.faults || []) fails.push({ msg: `site code: ${f} (R12)` });
  return { fails, known, leaves, owedN, notOwedN };
}
/* What a merge write SAID about a leaf: its value, '∅' for a FieldValue.delete(), or null when it did not name the leaf
   (an absent key in a merge leaves the stored value alone, so it carries nothing). */
const leafPath0 = k => k.split('.');
function sentLeaf(data, path){
  let o = data;
  for (const p of path){ if (!o || typeof o !== 'object' || o instanceof FieldDelete || !(p in o)) return null; o = o[p]; }
  return canon(o);
}
/* What a tab loaded at sign-in (a fact of the fake world), and whether that load failed. Only a read settled by the
   time the app came up counts: a later read of the doc (a site that re-reads before a save) is not the sign-in read. */
function loadFacts(world, t){
  const reads = world.gets.filter(x => x.tab === t.name && x.path === 'progress/' + USER.uid);
  let g = reads.find(x => x.at <= (t.bootedAt == null ? Infinity : t.bootedAt));
  /* LATE LOAD (2026-11-16, app/save.js progressLoadRetryNow). After a failed sign-in read the page reads the doc
     again in the background while the student has changed nothing. The FIRST successful re-read is the tab's load
     when it came back before the student's first action began (an exit check begins at its Start: while it runs
     the page waits, and once it is filed something has changed); any later one never is. The tab then counts as
     loaded for its whole session: it made no action before. */
  t.lateLoadAt = null;
  if (!(g && g.ok) && t.bootedAt != null){   // no sign-in read at all when the SDK never loaded
    const late = reads.find(x => x.at > t.bootedAt && x.ok);
    if (late && late.alive && (t.firstActN == null || late.n < t.firstActN)){ g = late; t.lateLoadAt = late.at; }
  }
  t.loadOk = !!(g && g.ok);
  t.loadSnap = t.loadOk ? (g.data && !isMarked(g.data) ? oRemap(g.data) : g.data) : null;
  t.unmarkedAtLoad = t.loadOk && g.data ? !isMarked(g.data) : false;
}
function viewBefore(tab, rec, effs, upto){
  let v = tab.loadOk ? getRec(tab.loadSnap, rec) : ABSENT;
  for (const x of effs){ if (x === upto) break; if (x.a.tab === tab.name) v = x.e.fn(v); }
  return v;
}
/* The oracle's model of a tab's value for a record at time t: what it loaded, then its own actions done by then. */
function viewAt(tab, rec, effs, t){
  let v = tab.loadOk ? getRec(tab.loadSnap, rec) : ABSENT;
  for (const x of effs) if (x.a.tab === tab.name && x.a.t <= t) v = x.e.fn(v);
  return v;
}
/* Every value the oracle's model of a tab held for a record: what it loaded, then its own actions (R11 K1). */
function viewsOf(tab, rec, effs){
  const out = new Set();
  let v = tab.loadOk ? getRec(tab.loadSnap, rec) : ABSENT;
  const add = val => flatten(val, rec, new Map()).forEach(c => out.add(c));
  add(v); out.add(canon(v));
  for (const x of effs) if (x.a.tab === tab.name){ v = x.e.fn(v); add(v); out.add(canon(v)); }
  return out;
}
const rel = t => ((t - T0) / 1000).toFixed(2) + ' s';
function describe(a){
  switch (a.kind){
    case 'step': case 'caStep': case 'activity': return `${a.on ? 'tick' : 'untick'} ${a.kind} ${a.key}`;
    case 'answer': return `answer ${a.key}=${JSON.stringify(a.text)}`;
    case 'rep': return `rep ${a.key}${typeof a.best === 'number' ? ' best ' + a.best : ''}`;
    case 'dk': return `deck best ${a.key}=${a.n}`;
    case 'streak': return 'streak bump';
    case 'path': return `path ${a.key}=${a.pick}`;
    case 'check': return `exit check ${a.key} picks ${a.picks.join(',')}`;
    case 'skill': return `checklist ${a.which === 'gotit' ? "\"I've got it\"" : '"working on it"'} ${a.key} -> ${a.result}${a.bump ? ' (+streak)' : ''}`;
    case 'rate': return `Module Review rating ${a.key} ${a.level} -> ${a.result}`;
    case 'period': return `period ${a.value}`;
    case 'pr': return `PR entry ${a.key}=${a.value}`;
  }
  return a.kind;
}

/* ─────────────────────────── the scripted student ─────────────────────────── */
const DAY = 86400000;
/* The exit checks' answers, choices and retake rule, and ca-46's paths, read from the class-activities.js DATA of the
   site under test (data, not code). */
const DATA = (() => {
  const c = { window: {} }; c.window = c; vm.createContext(c);
  const out = { CHECKS: {}, CHOICES: {}, RETAKE: {}, PATHS: [] };
  try { vm.runInContext(readFileSync(join(ROOT, 'class-activities.js'), 'utf8'), c, { filename: 'class-activities.js' }); }
  catch (e){ if (e && e.name === 'SyntaxError'){ out.parseError = 'class-activities.js does not parse: ' + e.message; return out; } throw e; }
  const all = c.CLASS_ACTIVITIES || [];
  for (const id of ['ca-14', 'ca-15']){
    const a = all.find(x => x.id === id);
    if (!a || !a.check) throw new Error('save-loop: ' + id + ' is no longer an exit check in class-activities.js');
    out.CHECKS[id] = a.check.items.map(it => a.check.type === 'nextNote' ? String(it.answer.fret) : String(it.answer));
    /* nextNote items carry their choices (frets); a noteName row is the seven letters. */
    out.CHOICES[id] = a.check.items.map(it => a.check.type === 'nextNote' ? (it.choices || []).map(ch => String(ch.fret)) : ['A', 'B', 'C', 'D', 'E', 'F', 'G']);
    out.RETAKE[id] = !!a.check.retake;
  }
  const p46 = all.find(x => x.id === 'ca-46');
  out.PATHS = p46 && p46.paths ? p46.paths.map(x => x.key) : [];
  if (!out.PATHS.length) throw new Error('save-loop: ca-46 has no paths any more in class-activities.js');
  return out;
})();
function device(name, phases){
  return { name, localStorage: null, phases,
    phaseAt(t){ for (const p of this.phases) if (t < p.until) return p; return { phase: 'up', until: Infinity }; },
    upOver(a, b){ let s = a; for (const p of this.phases){ if (p.until <= s) continue; if (p.phase !== 'up') return false; if (p.until > b) return true; s = p.until; } return true; } };
}
/* The doc a returning student starts with. Every map the save path can hold back or overwrite holds a NON-default
   value, so a write that starts from zero (a streak of 1, an exit check with attempts 1, a history of one entry, an
   empty map) can never look like the right answer. */
function initialDoc(r, kind){
  const yesterday = oDay(T0 - DAY);
  const ca14 = DATA.CHECKS['ca-14'];
  const d = {
    name: USER.displayName, email: USER.email, migrations: { swap45: true },
    completed: { 'm6w1-b-sec0-0': true, 'm6w1-b-sec0-1': true, 'm7w1-b-sec1-0': true },
    caSteps: { 'ca-18:0': true, 'ca-18:1': true, 'ca-46:path:full': true },
    classActivities: { 'ca-12': true, 'ca-14': true },
    responses: { 'm6w1-b-sec0-2': 'first finger on fret two', 'm6w2-b-sec0-0': 'G',
      'practice-m6w1-s2': [{ value: '72', date: new Date(T0 - 3 * DAY).toISOString() }, { value: '80', date: new Date(T0 - 2 * DAY).toISOString() }] },
    practiceLog: { 'm6w1-s1': { reps: 47, todayCount: 2, lastDay: yesterday, last: T0 - DAY + 3600000, best: 80 } },
    exitChecks: { 'ca-14': { score: ca14.length - 1, total: ca14.length, picks: ca14.map((x, i) => i === 0 ? 'x' : x), at: oDay(T0 - 2 * DAY), attempts: 1 } },
    streak: { count: 15, lastDay: yesterday },
    games: { dk: { 'chords-m6': 10, at: oDay(T0 - 2 * DAY) }, sd: { 'low-E:naturals': 7, at: yesterday }, drillSkill: { 'm6w1-s3': { best: 9, at: yesterday } } },
    skills: { 'm6w1-s1': 'gotit', 'm6w1-s2': 'working', 'm7w1-s1': 'gotit', 'mr6-s1': '2', 'mr6-s3': '3' },
    lastModule: 6, lastSet: 'm6w1', period: '4'
  };
  if (kind === 'unmarked'){
    delete d.migrations;
    Object.assign(d.completed, { 'm4w1-b-sec0-0': true, 'm5w2-b-sec1-0': true });
    Object.assign(d.responses, { 'm5w1-b-sec0-1': 'the box shape', 'mr4-s1': '3' });
    d.practiceLog['m4w2-s1'] = { reps: 12, todayCount: 1, lastDay: yesterday, last: T0 - DAY, best: 70 };
    d.practiceLog['practice-m5w1-s2'] = { reps: 3, todayCount: 3, lastDay: yesterday, last: T0 - DAY };
    d.games.dk['chords-m5'] = 6;
    d.lastModule = 5; d.lastSet = 'm5w2';
    d.songReady = { 'the-cure': { 4: true, 5: false } };
  }
  if (kind === 'none') return null;
  /* Half the two-devices cases start with no path picked, so two devices can each pick one the other never saw (K2);
     with a stored pick and only two paths, that cannot happen. */
  if (kind === 'nopick') delete d.caSteps['ca-46:path:full'];
  void r;
  return d;
}
const POOL = {
  step: ['m6w1-b-sec0-0', 'm6w1-b-sec0-1', 'm6w1-b-sec0-3', 'm7w1-b-sec1-0', 'm7w2-c-sec0-1'],
  stepSwap: ['m5w1-b-sec0-0', 'm4w2-b-sec1-0', 'm4w1-b-sec0-2', 'm5w3-b-sec0-1'],
  caStep: ['ca-18:0', 'ca-18:1', 'ca-18:2', 'ca-20:c1', 'ca-20:c2'],
  activity: ['ca-12', 'ca-18', 'ca-20'],
  answer: ['m6w1-b-sec0-2', 'm6w2-b-sec0-0', 'm7w1-b-sec1-2'],
  answerSwap: ['m4w1-b-sec0-1', 'mr5-s1'],
  words: ['the box shape', 'G', 'first finger', 'A minor', 'slow then fast', 'the low E', 'D', 'it buzzed'],
  rep: ['m6w1-s1', 'm6w2-s3', 'm7w1-s1'],
  /* Checklist skills with no Coach or drill gate (a gated one opens a gate instead of saving). */
  skill: [['m6w1-s1', 'm6w1'], ['m6w1-s2', 'm6w1'], ['m6w1-s4', 'm6w1'], ['m7w1-s1', 'm7w1'], ['m7w1-s2', 'm7w1']],
  rate: ['mr6-s1', 'mr6-s3', 'mr6-s4'],
  pr: ['practice-m6w1-s2', 'practice-m7w1-s3'],
  repSwap: ['m5w2-s1', 'practice-m4w1-s2'],
  dk: ['chords-m6', 'power-m7'],
  dkSwap: ['chords-m4']
};
const FAMILIES = {
  'untick-retick': 'un-tick, re-tick, un-tick again while the first delete is still on a slow wire (save.js:727-731)',
  'sdk-blocked': 'the Firestore SDK blocked at sign-in, a tick and an un-tick before it loads (save.js:644-650)',
  'failed-load': 'the progress read fails at sign-in; streak, reps, deck best, exit check, tick/untick over a slow commit (save.js:562-583, activities-2.js:276-287)',
  'dropped': 'writes rejected, stalled and slow, longer than the retry budget, with hides',
  'hide-close': 'the tab hidden or closed inside the 800 ms debounce, then a second session the next day',
  'two-tabs': 'two tabs on one Chromebook, shared network and localStorage, interleaved on the same keys',
  'two-devices': 'two devices on their own networks, one picks a path the other never saw (WORKFLOW.md 2026-11-09)',
  'swap45': 'an unmarked Module 4/5 doc, a failed move commit, a second tab (save.js:11-58)',
  'mixed': 'everything at random',
  'weekend-streak': 'the streak last counted on a Friday, Saturday, Sunday or Thursday; the next session on the Monday after (weekends never break a streak, Jonathan 2026-11-13; R5)',
  'late-load': 'the sign-in read fails and the student waits a while before acting: the retried read loads the doc first, or the student acts first (2026-11-16, app/save.js progressLoadRetryNow)'
};
function genScenario(seed, idx, famFilter){
  const names = famFilter.length ? famFilter : Object.keys(FAMILIES);
  const fam = names[idx % names.length];
  const r = rng(mix(seed, idx + 1));
  const ri = (a, b) => a + Math.floor(r() * (b - a + 1));
  const pick = arr => arr[Math.floor(r() * arr.length)];
  const S = 1000;
  const sc = { fam, seed, idx, actions: [], tabs: [], devices: [], initial: initialDoc(r, fam === 'swap45' ? 'unmarked' : fam === 'mixed' && r() < 0.15 ? 'none' : fam === 'two-devices' && r() < 0.5 ? 'nopick' : 'marked') };
  const devA = device('dev1', []);
  sc.devices.push(devA);
  let ai = 0;
  const act = (tab, t, kind, x) => { sc.actions.push(Object.assign({ i: ai++, tab, t: T0 + t, kind }, x)); };
  const tabSpec = (name, dev, openAt, x) => { const s = Object.assign({ name, dev, openAt: T0 + openAt, events: [], sdkMs: ri(80, 300), sdkBlockedUntil: 0 }, x || {}); sc.tabs.push(s); return s; };
  const ev = (tab, t, what) => tab.events.push({ t: T0 + t, what });
  const randomAct = (tab, t, swap) => {
    const k = ri(0, 13);
    if (k === 10){ const [sid, wid] = pick(POOL.skill); act(tab, t, 'skill', { key: sid, wid, which: r() < 0.7 ? 'gotit' : 'working' }); return; }
    if (k === 11){ act(tab, t, 'rate', { key: pick(POOL.rate), level: pick(['1', '2', '3']) }); return; }
    if (k === 12){ act(tab, t, 'pr', { key: pick(POOL.pr), value: String(ri(60, 140)) }); return; }
    if (k === 13){ act(tab, t, 'period', { value: pick(['4', '7', 'CAS']) }); return; }
    if (k <= 2){ const key = pick(swap && r() < 0.5 ? POOL.stepSwap : POOL.step); act(tab, t, 'step', { key, on: r() < 0.55 }); }
    else if (k === 3) act(tab, t, 'caStep', { key: pick(POOL.caStep), on: r() < 0.6 });
    else if (k === 4) act(tab, t, 'activity', { key: pick(POOL.activity), on: r() < 0.6 });
    else if (k === 5) act(tab, t, 'answer', { key: pick(swap && r() < 0.5 ? POOL.answerSwap : POOL.answer), text: pick(POOL.words) });
    else if (k === 6) act(tab, t, 'rep', Object.assign({ key: pick(swap && r() < 0.5 ? POOL.repSwap : POOL.rep) }, r() < 0.4 ? { best: ri(60, 120) } : {}));
    else if (k === 7) act(tab, t, 'dk', { key: pick(swap && r() < 0.5 ? POOL.dkSwap : POOL.dk), n: ri(3, 14) });
    else if (k === 8) act(tab, t, 'streak', {});
    else act(tab, t, 'path', { key: 'ca-46', pick: pick(['full', 'chunks']) });
  };
  /* An action that always changes something (a random one is often a no-op: un-ticking what is not ticked). */
  const realChange = (tab, t) => {
    const k = ri(0, 2);
    if (k === 0) act(tab, t, 'answer', { key: pick(POOL.answer), text: 'new answer ' + ri(1, 999) });
    else if (k === 1) act(tab, t, 'rep', { key: pick(POOL.rep) });
    else act(tab, t, 'step', { key: pick(POOL.step.filter(x => !(sc.initial && sc.initial.completed[x]))), on: true });
  };
  let settle;
  if (fam === 'untick-retick'){
    const L = ri(1500, 4500);
    const t1 = ri(4, 8) * S;
    const tA = tabSpec('A', devA, 0);
    const kind = pick(['step', 'caStep', 'activity']);
    const key = kind === 'step' ? pick(['m6w1-b-sec0-0', 'm6w1-b-sec0-1', 'm7w1-b-sec1-0']) : kind === 'caStep' ? pick(['ca-18:0', 'ca-18:1']) : 'ca-12';
    const tuned = r() < 0.6;
    const d2 = tuned ? L + ri(100, 700) : ri(1000, 7000);
    const d1 = tuned ? ri(900, Math.max(900, d2 - 900)) : ri(200, d2 - 100);
    devA.phases = [{ phase: 'up', until: T0 + t1 - 500 }, { phase: 'slow', until: T0 + t1 + 12 * S, lat: L }];
    act('A', t1, kind, { key, on: false }); act('A', t1 + d1, kind, { key, on: true }); act('A', t1 + d2, kind, { key, on: false });
    if (r() < 0.5) act('A', t1 + d2 + ri(100, 3000), kind, { key, on: r() < 0.5 });
    for (let n = ri(0, 3); n > 0; n--) randomAct('A', ri(3, 25) * S);
    if (r() < 0.3) ev(tA, t1 + d2 + ri(200, 2000), 'hide'), ev(tA, t1 + d2 + ri(3000, 5000), 'show');
    settle = 30 * S;
  } else if (fam === 'sdk-blocked'){
    const B = ri(6, 14) * S;
    tabSpec('A', devA, 0, { sdkBlockedUntil: T0 + B });
    const key = pick(POOL.step), t1 = ri(2, 4) * S;
    act('A', t1, 'step', { key, on: true });
    act('A', t1 + ri(100, 2500), 'step', { key, on: false });
    if (r() < 0.5) act('A', t1 + ri(2600, 5000), 'caStep', { key: pick(POOL.caStep), on: false });
    for (let n = ri(1, 3); n > 0; n--) randomAct('A', ri(2, 20) * S);
    settle = 25 * S;
  } else if (fam === 'failed-load'){
    const mode = pick(['refused', 'offline', 'stall']);
    /* A stalled read fails after 10 s, so a stall has to outlast that for the load to fail. */
    const failUntil = mode === 'stall' ? ri(11, 13) * S : ri(2, 4) * S;
    const slowLat = ri(1500, 3500);
    devA.phases = [{ phase: mode, until: T0 + failUntil }, { phase: 'slow', until: T0 + failUntil + 10 * S, lat: slowLat }];
    const tA = tabSpec('A', devA, 0);
    const t1 = failUntil + ri(500, 2500);
    const key = pick(POOL.step.filter(k => !sc.initial.completed[k]));
    act('A', t1, 'step', { key, on: true }); act('A', t1 + ri(100, 600), 'step', { key, on: false });
    act('A', t1 + 800 + ri(500, slowLat), 'step', { key, on: true });
    act('A', t1 + ri(4, 7) * S, 'streak', {});
    act('A', t1 + ri(4, 9) * S, 'rep', { key: 'm6w1-s1', best: ri(30, 70) });
    act('A', t1 + ri(4, 9) * S, 'dk', { key: 'chords-m6', n: ri(2, 9) });
    if (r() < 0.7){
      const tc = t1 + ri(10, 14) * S;
      act('A', tc, 'check', { key: pick(['ca-14', 'ca-15']), picks: null });
      /* Another activity marked done (or not) later in the same session. */
      if (r() < 0.5) act('A', tc + ri(1, 4) * S, 'activity', { key: pick(['ca-18', 'ca-20']), on: r() < 0.7 });
    }
    for (let n = ri(0, 3); n > 0; n--) randomAct('A', t1 + ri(1, 15) * S);
    /* A PR entry, then two answers saved apart: the PR must stay out of every later save of the answers (R8b). */
    if (r() < 0.6){
      const tp = t1 + ri(2, 3) * S;
      act('A', tp, 'pr', { key: 'practice-m6w1-s2', value: String(ri(60, 140)) });
      act('A', tp + 1500, 'answer', { key: pick(POOL.answer), text: 'answer one ' + ri(1, 999) });
      act('A', tp + 3500, 'answer', { key: pick(POOL.answer), text: 'answer two ' + ri(1, 999) });
    }
    if (r() < 0.3) ev(tA, t1 + ri(16, 18) * S, 'close');
    settle = t1 + 22 * S;
  } else if (fam === 'dropped'){
    const segs = []; let t = 0;
    while (t < 40 * S){ const len = ri(2, 12) * S; segs.push({ phase: pick(['up', 'refused', 'offline', 'stall', 'slow']), until: T0 + t + len }); t += len; }
    devA.phases = segs.filter(p => p.until > T0 + 2500);
    devA.phases.unshift({ phase: 'up', until: T0 + 2500 });
    const tA = tabSpec('A', devA, 0);
    for (let n = ri(4, 10); n > 0; n--) randomAct('A', ri(3, 38) * S + ri(0, 999));
    /* An un-tick whose first save the server refuses: the delete must survive the refusal (save.js:680-687). */
    {
      let i = devA.phases.findIndex(p => p.phase === 'refused');
      if (i < 0){ devA.phases = [{ phase: 'up', until: T0 + 10 * S }, { phase: 'refused', until: T0 + 16 * S }, ...devA.phases.filter(p => p.until > T0 + 16 * S)]; i = 1; }
      const from = i ? devA.phases[i - 1].until : T0;
      const kind = pick(['step', 'caStep']);
      act('A', from - T0 + 100, kind, { key: kind === 'step' ? pick(['m6w1-b-sec0-0', 'm6w1-b-sec0-1', 'm7w1-b-sec1-0']) : pick(['ca-18:0', 'ca-18:1']), on: false });
    }
    for (let n = ri(0, 2); n > 0; n--){ const h = ri(5, 35) * S; ev(tA, h, 'hide'); ev(tA, h + ri(1, 4) * S, 'show'); }
    settle = 45 * S;
    /* One case in three: the tab opens with the Wi-Fi down, so the Firestore SDK cannot load (and the read fails); the
       student works; every save fails on the SDK until the retry budget (5 tries, 3 s apart) is spent; the Wi-Fi comes
       back, and the battery dies 8-12 s later with no other action, hide or close in between. */
    if (r() < 0.34){
      const off = ri(22, 26) * S, back = ri(8, 12) * S;
      devA.phases = [{ phase: 'offline', until: T0 + off }, { phase: 'up', until: Infinity }];
      sc.actions = sc.actions.filter(a => a.tab !== 'A');
      tA.events.length = 0;
      for (let n = ri(1, 3); n > 0; n--) realChange('A', ri(2, 4) * S + ri(0, 800));
      ev(tA, off + back, 'die');
      settle = off + back + 5 * S;
    }
  } else if (fam === 'hide-close'){
    const tA = tabSpec('A', devA, 0);
    const t1 = ri(3, 6) * S;
    for (let n = ri(0, 3); n > 0; n--) randomAct('A', t1 + ri(0, 3000));
    /* The last thing before the tab goes is always a real change. */
    realChange('A', t1 + 3100);
    const last = Math.max(...sc.actions.map(a => a.t - T0));
    const mode = pick(['close', 'lid', 'lid', 'hide']);
    if (r() < 0.3) devA.phases = [{ phase: 'up', until: T0 + last + 100 }, { phase: pick(['refused', 'offline', 'stall', 'slow']), until: T0 + last + ri(2, 8) * S }];
    ev(tA, last + ri(50, 750), mode);
    if (mode === 'hide') ev(tA, last + ri(2, 6) * S, 'show');
    const day2 = r() < 0.6;
    if (day2){
      const o = DAY + ri(0, 3600) * S;
      tabSpec('B', devA, o);
      for (let n = ri(1, 4); n > 0; n--) randomAct('B', o + ri(3, 10) * S);
      act('B', o + 11 * S, 'streak', {});
      settle = o + 20 * S;
    } else settle = last + 20 * S;
  } else if (fam === 'two-tabs' || fam === 'two-devices'){
    const devB = fam === 'two-devices' ? device('dev2', []) : devA;
    if (devB !== devA) sc.devices.push(devB);
    const oB = ri(0, 8) * S;
    tabSpec('A', devA, 0); tabSpec('B', devB, oB);
    const shared = { step: pick(POOL.step), ca: pick(POOL.caStep), ans: pick(POOL.answer), rep: pick(POOL.rep) };
    for (let n = ri(3, 8); n > 0; n--){
      const who = r() < 0.5 ? 'A' : 'B', t = (who === 'B' ? oB : 0) + ri(3, 30) * S + ri(0, 999);
      const k = ri(0, 5);
      if (k === 0) act(who, t, 'step', { key: shared.step, on: r() < 0.5 });
      else if (k === 1) act(who, t, 'caStep', { key: shared.ca, on: r() < 0.5 });
      else if (k === 2) act(who, t, 'answer', { key: shared.ans, text: pick(POOL.words) });
      else if (k === 3) act(who, t, 'rep', { key: shared.rep });
      else randomAct(who, t);
    }
    if (fam === 'two-devices'){ act('A', ri(3, 6) * S, 'path', { key: 'ca-46', pick: 'full' }); act('B', oB + ri(7, 12) * S, 'path', { key: 'ca-46', pick: 'chunks' }); }
    if (r() < 0.5) devA.phases = [{ phase: 'up', until: T0 + ri(5, 15) * S }, { phase: pick(['slow', 'refused', 'offline', 'stall']), until: T0 + ri(16, 26) * S }];
    if (devB !== devA && r() < 0.5) devB.phases = [{ phase: 'up', until: T0 + ri(5, 15) * S }, { phase: pick(['slow', 'refused', 'offline', 'stall']), until: T0 + ri(16, 26) * S }];
    settle = 45 * S;
  } else if (fam === 'swap45'){
    /* One case in three: a second tab on the same Chromebook opens with the first, so both move commits race (F10). */
    const race = r() < 0.34;
    const failCommit = !race && r() < 0.6;
    const sdkA = ri(60, 200);
    /* The read is issued when the SDK loads and takes at most 400 ms; the move commit after it meets the failure. */
    const failEnd = ri(3, 9) * S;
    if (failCommit) devA.phases = [{ phase: 'up', until: T0 + sdkA + 401 }, { phase: pick(['refused', 'offline', 'stall']), until: T0 + failEnd }];
    tabSpec('A', devA, 0, { sdkMs: sdkA });
    /* Work saved soon after the failed move: it must not land on the doc while it is still in the old numbering. */
    if (failCommit) act('A', failEnd + ri(100, 2000), 'step', { key: pick(POOL.stepSwap), on: r() < 0.6 });
    for (let n = ri(3, 7); n > 0; n--) randomAct('A', ri(2, 20) * S + ri(0, 999), true);
    act('A', ri(2, 6) * S, 'step', { key: 'm5w1-b-sec0-0', on: false });
    if (race || r() < 0.6){
      const devB = race || r() < 0.5 ? devA : device('dev2', []);
      if (devB !== devA) sc.devices.push(devB);
      const oB = race ? ri(0, 300) : ri(1, 6) * S;
      tabSpec('B', devB, oB);
      for (let n = ri(1, 4); n > 0; n--) randomAct('B', oB + ri(2, 15) * S, true);
    }
    settle = 35 * S;
  } else if (fam === 'weekend-streak'){
    /* T0 is a Wednesday. The stored streak (15) was last counted on the Thursday, Friday, Saturday or Sunday after it,
       in turn by case; the student comes back on the Monday (T0 + 5 days) and the day is counted. Friday, Saturday and
       Sunday continue the streak (16); Thursday does not (Friday was missed: 1). The old "yesterday or reset" rule
       gives 1 in all four. */
    const off = [2, 3, 4, 1][Math.floor(idx / names.length) % 4];
    if (sc.initial) sc.initial.streak = { count: 15, lastDay: oDay(T0 + off * DAY) };
    const o = 5 * DAY + ri(0, 3600) * S;
    tabSpec('A', devA, o);
    for (let n = ri(0, 3); n > 0; n--) randomAct('A', o + ri(3, 10) * S);
    act('A', o + 11 * S, 'streak', {});
    if (r() < 0.3) devA.phases = [{ phase: 'up', until: T0 + o + 10 * S }, { phase: pick(['slow', 'refused', 'offline']), until: T0 + o + ri(13, 17) * S, lat: ri(1500, 3500) }];
    settle = o + 20 * S;
  } else if (fam === 'late-load'){
    /* The read fails at sign-in (refused, offline, a stall that outlasts the 10 s read, or the SDK blocked); the student
       does nothing for 1-40 s, so the background retry (2, 4, 8, 15, 30 s apart, and at once on 'online') sometimes
       loads the doc first and sometimes not. Then ordinary work, sometimes an exit check, sometimes a second tab on the
       same Chromebook working on the same keys, sometimes the tab hidden while it waits. */
    const mode = pick(['refused', 'offline', 'stall', 'sdk']);
    const failUntil = mode === 'stall' ? ri(11, 13) * S : ri(1, 6) * S;
    devA.phases = mode === 'sdk' ? [] : [{ phase: mode, until: T0 + failUntil }];
    if (r() < 0.4) devA.phases.push({ phase: 'slow', until: T0 + failUntil + ri(5, 15) * S, lat: ri(1500, 4000) });
    const tA = tabSpec('A', devA, 0, mode === 'sdk' ? { sdkBlockedUntil: T0 + failUntil } : {});
    const t1 = ri(2, 40) * S + ri(0, 999);
    if (r() < 0.3){ const h = ri(1, Math.max(1, Math.floor(t1 / S) - 1)) * S; ev(tA, h, 'hide'); ev(tA, h + ri(1, 5) * S, 'show'); }
    realChange('A', t1);
    for (let n = ri(2, 6); n > 0; n--) randomAct('A', t1 + ri(1, 18) * S + ri(0, 999));
    if (r() < 0.35) act('A', t1 + ri(-1, 10) * S, 'check', { key: pick(['ca-14', 'ca-15']), picks: null });
    if (r() < 0.35){
      const oB = ri(1, 10) * S;
      tabSpec('B', devA, oB);
      const shared = { step: pick(POOL.step), rep: pick(POOL.rep), ans: pick(POOL.answer) };
      for (let n = ri(2, 5); n > 0; n--){
        const t = oB + ri(2, 25) * S + ri(0, 999), k = ri(0, 3);
        if (k === 0) act('B', t, 'step', { key: shared.step, on: r() < 0.5 });
        else if (k === 1) act('B', t, 'rep', { key: shared.rep });
        else if (k === 2) act('B', t, 'answer', { key: shared.ans, text: pick(POOL.words) });
        else randomAct('B', t);
      }
    }
    if (r() < 0.2) ev(tA, t1 + ri(20, 24) * S, pick(['close', 'lid']));
    settle = t1 + 30 * S;
  } else {
    const nTabs = r() < 0.5 ? 1 : 2;
    const segs = []; let t = 0;
    while (t < 50 * S){ const len = ri(2, 10) * S; segs.push({ phase: pick(['up', 'up', 'slow', 'refused', 'offline', 'stall']), until: T0 + t + len }); t += len; }
    devA.phases = segs;
    const tA = tabSpec('A', devA, 0, r() < 0.2 ? { sdkBlockedUntil: T0 + ri(2, 8) * S } : {});
    for (let n = ri(3, 9); n > 0; n--) randomAct('A', ri(3, 45) * S + ri(0, 999));
    if (r() < 0.2) act('A', ri(5, 40) * S, 'check', { key: pick(['ca-14', 'ca-15']), picks: null });
    if (r() < 0.4){ const h = ri(10, 40) * S; ev(tA, h, pick(['close', 'lid', 'die', 'hide', 'hide'])); if (tA.events[tA.events.length - 1].what === 'hide') ev(tA, h + ri(1, 5) * S, 'show'); }
    if (nTabs === 2){
      const devB = r() < 0.5 ? devA : device('dev2', segs.map(p => Object.assign({}, p, { phase: r() < 0.5 ? 'up' : p.phase })));
      if (devB !== devA) sc.devices.push(devB);
      const oB = ri(1, 20) * S;
      tabSpec('B', devB, oB);
      for (let n = ri(2, 6); n > 0; n--) randomAct('B', oB + ri(3, 25) * S + ri(0, 999));
    }
    settle = 55 * S;
  }
  /* Actions only while their tab is open and showing (the generator's own rule): drop the rest. */
  for (const s of sc.tabs){
    const kill = s.events.find(e => e.what === 'close' || e.what === 'lid' || e.what === 'die') || {};
    const closeAt = kill.t;
    s.closeAt = closeAt; s.killKind = kill.what;
    /* Half the closes: the writes started while the page unloads never leave the browser (K3). */
    if (kill.what === 'close') s.dropUnload = r() < 0.5;
    const hiddenSpans = [];
    let h = null;
    for (const e of s.events.slice().sort((a, b) => a.t - b.t)){ if (e.what === 'hide' || e.what === 'lid') h = e.t; else if (e.what === 'show' && h != null){ hiddenSpans.push([h, e.t]); h = null; } }
    if (h != null) hiddenSpans.push([h, Infinity]);
    sc.actions = sc.actions.filter(a => a.tab !== s.name || (a.t >= s.openAt + 1500 && (closeAt == null || a.t < closeAt - 20) && !hiddenSpans.some(([x, y]) => a.t >= x - 20 && a.t <= y + 20)));
  }
  sc.settleAt = T0 + settle;
  /* The settle (R10): the network up everywhere from settleAt, then every open tab hidden 2 s later. */
  for (const d of sc.devices) d.phases = d.phases.map(p => Object.assign({}, p, { until: Math.min(p.until, sc.settleAt) })).concat([{ phase: 'up', until: Infinity }]);
  sc.endAt = sc.settleAt + 25 * S;
  return sc;
}

/* ─────────────────────────── one case ─────────────────────────── */
let BEAT = { at: Date.now(), where: 'starting' };
const beat = where => { BEAT = { at: Date.now(), where }; };
async function runCase(seed, idx, famFilter){
  const sc = genScenario(seed, idx, famFilter);
  const world = new World(mix(seed, idx + 99));
  if (sc.initial) world.docs.set('progress/' + USER.uid, { data: clone(sc.initial), version: 1 });
  const shared = new Map();
  const mkStorage = () => ({ _d: {}, getItem(k){ return Object.prototype.hasOwnProperty.call(this._d, k) ? this._d[k] : null; }, setItem(k, v){ this._d[k] = String(v); }, removeItem(k){ delete this._d[k]; }, clear(){ this._d = {}; }, key(i){ return Object.keys(this._d)[i] ?? null; }, get length(){ return Object.keys(this._d).length; } });
  for (const d of sc.devices) if (!shared.has(d)){ d.localStorage = mkStorage(); shared.set(d, true); }
  const tabs = [];
  CURRENT_WORLD = world;
  world.faults = [];
  sc.CHECKS = DATA.CHECKS;
  const pr = rng(mix(seed, idx + 7));
  for (const a of sc.actions){
    if (a.kind === 'check') a.picks = DATA.CHOICES[a.key].map((ch, i) => pr() < 0.7 ? DATA.CHECKS[a.key][i] : ch[Math.floor(pr() * ch.length)]);
    if (a.kind === 'path') a.keys = DATA.PATHS;
  }
  /* Schedule the tabs, their events and the student. */
  for (const s of sc.tabs){
    world.at(s.openAt, () => {
      const tab = makeTab(world, s.name, s.dev, { root: ROOT, seed: mix(seed, s.name.charCodeAt(0)), sdkMs: s.sdkMs, sdkBlockedUntil: s.sdkBlockedUntil });
      tab.openAt = s.openAt; tab.closeAt = s.closeAt; tab.killKind = s.killKind; tab.pokes = [];
      tabs.push(tab); s.tab = tab;
      world.log(`${s.name} opens on ${s.dev.name}; signs in`);
      tab.dropUnload = !!s.dropUnload;
      tab.ctx.__booted = () => {
        tab.booted = true; tab.bootedAt = world.now;
        loadFacts(world, tab);
        tab.view = tab.loadOk && tab.loadSnap ? clone(tab.loadSnap) : {};
        world.log(`${s.name} signed in, load ${tab.loadOk ? 'ok' : 'FAILED'} (the app would now be on screen)`);
      };
      siteCall(tab, SIGN_IN);
    }, null, 'script');
    for (const e of s.events){
      world.at(e.t, () => {
        const tab = s.tab;
        if (!tab || !tab.alive) return;
        world.log(`${s.name} ${e.what.toUpperCase()}`);
        /* close: the tab is closed (visibilitychange, then pagehide). lid: the lid shuts and the tab never runs again
           (visibilitychange only). die: the battery dies (no event). Each kills the tab once its microtasks have run. */
        const gone = () => world.at(world.now, () => { tab.alive = false; world.killTimers(tab); world.log(`${s.name} is gone`); }, null, 'script');
        if (e.what === 'die'){ gone(); return; }
        if (e.what === 'hide' || e.what === 'close' || e.what === 'lid'){
          tab.hidden = true;
          if (e.what === 'close') tab.unloading = true;
          if (e.what === 'hide') tab.pokes.push(world.now);
          for (const fn of (tab.docL.visibilitychange || []).slice()) callSite(tab, () => fn({ type: 'visibilitychange' }));
          if (e.what === 'close') for (const fn of (tab.winL.pagehide || []).slice()) callSite(tab, () => fn({ type: 'pagehide' }));
          if (e.what !== 'hide') gone();
        } else {
          tab.hidden = false;
          for (const fn of (tab.docL.visibilitychange || []).slice()) callSite(tab, () => fn({ type: 'visibilitychange' }));
        }
      }, null, 'script');
    }
  }
  /* A phase marked offline: the browser fires 'offline' when it starts and 'online' when it ends, on every open tab of that device. */
  for (const d of sc.devices){
    let from = T0;
    for (const p of d.phases){
      if (p.phase === 'offline'){
        const fire = (type, on) => world.at(on, () => {
          d.offlineNow = type === 'offline';
          for (const t of tabs) if (t.device === d && t.alive){
            if (type === 'online') t.onlines.push(world.now);
            world.log(`${t.name} '${type}' event`);
            for (const fn of (t.winL[type] || []).slice()) callSite(t, () => fn({ type }));
          }
        }, null, 'script');
        fire('offline', from); fire('online', p.until);
      }
      from = p.until;
    }
  }
  /* The student can act only once the app is on screen (after the sign-in read settles) and while the tab shows:
     an action due earlier waits for it, 250 ms at a time; one due on a hidden or closed tab is not done. */
  const whenUp = (s, fn) => {
    const go = () => {
      if (!s.tab || !s.tab.alive || s.tab.hidden) return;
      if (!s.tab.booted){ world.at(world.now + 250, go, null, 'script'); return; }
      fn();
    };
    go();
  };
  /* The screen offers only what changes something on it: un-ticking what is not ticked, re-picking the path already
     picked, a deck score under the best, the same answer again, are not actions (R1-5). The check is made on the oracle's
     model of that tab's view; a one-try exit check that view already holds a result for offers no Start button. */
  const offered = (tab, a) => {
    a.t = world.now;
    if (a.kind === 'skill' || a.kind === 'rate'){
      const cur = getRec(tab.view, ['skills', a.key]) || 'none';
      if (a.kind === 'rate') a.result = cur === a.level ? 'none' : a.level;
      else if (a.which === 'working') a.result = cur === 'gotit' ? 'working' : cur === 'working' ? 'none' : 'working';
      else a.result = cur === 'gotit' ? 'working' : 'gotit';
      a.bump = a.kind === 'skill' && a.result === 'gotit';
    }
    if (a.kind === 'check') return !(DATA.RETAKE[a.key] === false && getRec(tab.view, ['exitChecks', a.key]));
    return effectsOf(a, DATA.CHECKS).some(e => { const v = getRec(tab.view, e.rec); return canon(e.fn(v)) !== canon(v); });
  };
  const applyView = (tab, a) => { for (const e of effectsOf(a, DATA.CHECKS)) setRec(tab.view, e.rec, e.fn(getRec(tab.view, e.rec))); };
  for (const a of sc.actions){
    const s = sc.tabs.find(x => x.name === a.tab);
    if (a.kind === 'check'){
      const t0 = a.t - 500 * (a.picks.length + 1);
      world.at(t0, () => whenUp(s, () => {
        if (!offered(s.tab, a)){ world.log(`${a.tab} (exit check ${a.key} already taken on this screen: no Start button)`); return; }
        world.log(`${a.tab} starts exit check ${a.key}`);
        if (s.tab.firstActN == null) s.tab.firstActN = world.evN;
        siteCall(s.tab, `ecStart(${JSON.stringify(a.key)})`);
        a.picks.forEach((p, i) => world.at(world.now + 500 * (i + 1), () => { if (s.tab.alive) siteCall(s.tab, `ecPick(${JSON.stringify(a.key)}, { dataset: { pick: ${JSON.stringify(p)} } })`); }, null, 'script'));
        world.at(world.now + 500 * (a.picks.length + 1), () => { if (s.tab.alive){ a.t = world.now; a.done = true; applyView(s.tab, a); s.tab.pokes.push(world.now); world.log(`${a.tab} ${describe(a)} (submitted)`); } }, null, 'script');
      }), null, 'script');
      continue;
    }
    world.at(a.t, () => whenUp(s, () => {
      if (!offered(s.tab, a)){ world.log(`${a.tab} (${describe(a)}: changes nothing on this screen, not done)`); return; }
      a.done = true; applyView(s.tab, a); s.tab.pokes.push(world.now);
      if (s.tab.firstActN == null) s.tab.firstActN = world.evN;   // the late load stops here (loadFacts)
      world.log(`${a.tab} ${describe(a)}`);
      siteCall(s.tab, actionCode(a));
      /* What the save indicator says the moment this action's own code has run (R18). */
      a.msgAfter = s.tab.msgs.length ? s.tab.msgs[s.tab.msgs.length - 1].key : null;
    }), null, 'script');
  }
  /* The settle: every open tab hidden at settleAt + 2 s (a clean point, R10). */
  world.at(sc.settleAt + 2000, () => {
    world.log('SETTLE: network up everywhere; every open tab hidden');
    for (const t of tabs) if (t.alive && !t.hidden){
      t.hidden = true; t.pokes.push(world.now);
      for (const fn of (t.docL.visibilitychange || []).slice()) callSite(t, () => fn({ type: 'visibilitychange' }));
    }
  }, null, 'script');
  await world.runUntil(sc.endAt, () => beat(`case ${idx} (${sc.fam}) at ${rel(world.now)}`));
  for (const t of tabs){ t.alive = false; }
  await world.drain();
  CURRENT_WORLD = null;
  const res = oracle(sc, world, tabs);
  return { sc, world, tabs, res };
}
/* ─────────────────────────── directed checks (2026-11-14) ───────────────────────────
   Two fixed scenarios the seeded families never judge (plant-a-fault found both gaps), run after the cases on a full
   run (not with --case or --family). Same fake world, same site code, one tab; nothing here calls site logic to get
   the expected answer.
   D1 THE PLACE. A returning student (initialDoc) opens a set in another module (the set pill's own code, shell.js:
      `lastSetId=w.id; ... saveProgress()`, with the module it is in) and hides the tab. The stored lastModule / lastSet
      must be that set: the next sign-in, on any Chromebook, lands there (save.js loadProgress reads data.lastSet).
   D2 A NEW STUDENT'S FIRST SAVES. No doc at sign-in: the doc is born marked (swap45Commit, one transaction), and every
      later save is a plain write (save.js swap45Commit: "Resolves at once after the first success"). Two ticks with the
      network up, then a third while the browser is OFFLINE: the third waits in the SDK and lands at the reconnect
      (F12: offline, set() does not fail), and the page never says "save.failed" or "save.notSaving" for it. Counted:
      the transactions the tab ran (1). */
async function directedRun(label, initial, phases, steps, untilMs, tabOpts){
  const world = new World(mix(BASE_SEED, 4242));
  const dev = device('chromebook', phases);
  dev.localStorage = { _d: {}, getItem(k){ return Object.prototype.hasOwnProperty.call(this._d, k) ? this._d[k] : null; }, setItem(k, v){ this._d[k] = String(v); }, removeItem(k){ delete this._d[k]; }, clear(){ this._d = {}; }, key(i){ return Object.keys(this._d)[i] ?? null; }, get length(){ return Object.keys(this._d).length; } };
  if (initial) world.docs.set('progress/' + USER.uid, { data: clone(initial), version: 1 });
  CURRENT_WORLD = world;
  world.faults = [];
  const tab = makeTab(world, 'T1', dev, Object.assign({ root: ROOT, seed: mix(BASE_SEED, 77), sdkMs: 150 }, tabOpts));
  tab.ctx.__booted = () => { tab.booted = true; tab.bootedAt = world.now; };
  siteCall(tab, SIGN_IN);
  let from = T0;
  for (const p of phases){
    if (p.phase === 'offline'){
      const fire = (type, on) => world.at(on, () => { dev.offlineNow = type === 'offline'; for (const fn of (tab.winL[type] || []).slice()) callSite(tab, () => fn({ type })); }, null, 'script');
      fire('offline', from); fire('online', p.until);
    }
    from = p.until;
  }
  for (const s of steps) world.at(T0 + s.at, () => {
    world.log(`${label}: ${s.what}`);
    if (s.code) siteCall(tab, s.code);
    if (s.probe) s.probe(tab, world);
    if (s.hide){ tab.hidden = true; for (const fn of (tab.docL.visibilitychange || []).slice()) callSite(tab, () => fn({ type: 'visibilitychange' })); }
  }, null, 'script');
  await world.runUntil(T0 + untilMs, () => beat(`${label} at ${rel(world.now)}`));
  tab.alive = false;
  await world.drain();
  CURRENT_WORLD = null;
  const stored = world.docs.get('progress/' + USER.uid);
  return { world, tab, stored: stored ? stored.data : null };
}
async function directedChecks(){
  const out = { fails: [], checks: 0 };
  const fail = msg => out.fails.push(msg);
  /* D1 */
  {
    const start = initialDoc(null, 'returning');
    const to = { module: 7, set: 'm7w1' };
    if (start.lastSet === to.set || start.lastModule === to.module) fail('D1 setup: the start doc already holds the set D1 opens');
    const { tab, stored } = await directedRun('D1 the place', start, [], [
      { at: 3000, what: `opens set ${to.set} (Module ${to.module})`, code: `lastModuleNum = ${to.module}; lastSetId = ${JSON.stringify(to.set)}; saveProgress();` },
      { at: 6000, what: 'hides the tab', hide: true }
    ], 20000);
    out.checks += 2;
    if (!stored || stored.lastSet !== to.set || stored.lastModule !== to.module)
      fail(`D1 the place: the student opened ${to.set} (Module ${to.module}) and hid the tab; stored lastSet ${JSON.stringify(stored && stored.lastSet)}, lastModule ${JSON.stringify(stored && stored.lastModule)} — the next sign-in on another Chromebook would not land there`);
    for (const f of tab.faults) fail(`D1 the place: site code ${f} (R12)`);
  }
  /* D2 */
  {
    let txRuns = 0;
    const keys = ['m6w1-b-sec0-0', 'm6w1-b-sec0-1', 'm7w1-b-sec1-0'];
    const phases = [{ phase: 'up', until: T0 + 10000 }, { phase: 'offline', until: T0 + 25000 }];
    const OFF = [T0 + 10000, T0 + 25000];
    const { tab, stored } = await directedRun('D2 a new student', null, phases, [
      { at: 3000, what: `ticks ${keys[0]}`, code: `onCompleteChange(${JSON.stringify(keys[0])}, true)` },
      { at: 6000, what: `ticks ${keys[1]}`, code: `onCompleteChange(${JSON.stringify(keys[1])}, true)` },
      { at: 12000, what: `ticks ${keys[2]} while offline`, code: `onCompleteChange(${JSON.stringify(keys[2])}, true)` },
      { at: 32000, what: 'hides the tab', hide: true }
    ], 45000);
    txRuns = tab.txRuns || 0;   // every runTransaction the site called on that tab (the fake client counts them)
    out.checks += 3;
    const missing = keys.filter(k => !(stored && stored.completed && stored.completed[k] === true));
    if (missing.length) fail(`D2 a new student: ${missing.join(', ')} not in the stored doc after the reconnect`);
    if (!stored || !stored.migrations || stored.migrations.swap45 !== true) fail('D2 a new student: the stored doc is not marked (migrations.swap45)');
    const told = tab.msgs.filter(m => m.t >= T0 + 12000 && m.t < OFF[1] && (m.key === 'save.failed' || m.key === 'save.notSaving'));
    if (told.length) fail(`D2 a new student: a tick made offline showed ${JSON.stringify(told[0].key)} at ${rel(told[0].t)} (a plain write waits for the reconnect; a save that needs a transaction fails offline)`);
    if (txRuns !== 1) fail(`D2 a new student: ${txRuns} transactions ran for three saves; wanted 1 (the doc is marked once, then every save is a plain write)`);
    out.txRuns = txRuns;
    for (const f of tab.faults) fail(`D2 a new student: site code ${f} (R12)`);
  }
  await loadRetryChecks(out, fail);
  await favChecks(out, fail);
  return out;
}
/* ─────────────────────────── the Songs page's favorites (2026-12-13) ───────────────────────────
   A star on the Songs page (app/save.js songFavSet / songFavWrite) is ONE merge-write of songFavs.<key> = true, or
   FieldValue.delete() to take it off, with name and email (and the Module 4/5 marker once the page knows it); it is
   never in flushSave's payload. One tab each, the site's own entry point (songsFavToggle, app/explore.js); the start
   doc holds one star (Luna).
     F1 network up: a star (La Bamba), a tick saved, the star taken off Luna. Stored songFavs is exactly { la bamba };
        two writes carry songFavs, each only name, email, songFavs (one key) and the marker; the tick's save carries no
        songFavs; the rest of the doc moves only by the tick.
     F2 a failed sign-in read, then a star while OFFLINE (queued, F12): when the Wi-Fi is back the late load keeps the
        star on the page with the doc's own (the session's taps are laid over the loaded doc), the stored doc holds both,
        and a rep after the load is sent from the stored value (47 -> 48). The Songs page is open (renderSongsHub): its
        strip says "1 favorite, others not loaded" offline, and "2 favorites" once the late load has drawn the page
        again (redrawAllViews; review R2-5).
     F3 a REFUSED write: the star goes back on the page and nothing is stored; the next star (network up) lands.
     F4, F5 two taps on one star, both REFUSED (review R1-1): F4 on then off a star the doc lacks, F5 off then on Luna,
        which the doc holds. The page ends on the stored doc's own stars ({ luna }), nothing is stored.
     F6 a star that LANDS (La Bamba), then the next tap on it REFUSED (review R2-2): the page and the stored doc both
        still hold it ({ luna, la bamba }): what the stored doc holds includes the writes Firestore took.
   A failure prints "✗ FAIL directed F…". */
async function favChecks(out, fail){
  const START = Object.assign(initialDoc(null, 'returning'), { songFavs: { luna: true } });
  const favWrites = world => world.landed.filter(w => w.path === 'progress/' + USER.uid && w.data && Object.prototype.hasOwnProperty.call(w.data, 'songFavs'));
  const shapeOk = w => w.kind === 'set' && Object.keys(w.data).filter(k => k !== 'migrations').sort().join() === 'email,name,songFavs'
    && w.data.name === USER.displayName && w.data.email === USER.email && Object.keys(w.data.songFavs).length === 1
    && (!w.data.migrations || canon(w.data.migrations) === canon({ swap45: true }));
  const pageFavs = t => t.run('JSON.stringify(songFavs)');
  const same = (stored, f) => canon(stored && stored[f]) === canon(START[f]);
  out.favN = 0;
  /* F1 */
  {
    const tick = 'm7w1-b-sec1-1';
    let pre = null, mid = null;
    const { world, tab, stored } = await directedRun('F1 a star and an unstar', START, [], [
      { at: 2000, what: '(reads the page after the sign-in)', probe: t => { pre = pageFavs(t); } },
      { at: 3000, what: 'stars La Bamba', code: 'songsFavToggle("la bamba")' },
      { at: 4000, what: `ticks ${tick}`, code: `onCompleteChange(${JSON.stringify(tick)}, true)` },
      { at: 7000, what: 'takes the star off Luna', code: 'songsFavToggle("luna")' },
      { at: 9000, what: '(reads the page)', probe: t => { mid = pageFavs(t); } },
      { at: 10000, what: 'hides the tab', hide: true }
    ], 20000);
    out.checks += 4; out.favN += 4;
    const fw = favWrites(world);
    if (pre !== '{"luna":true}' || mid !== '{"la bamba":true}') fail(`directed F1: the page's stars — after the sign-in ${pre} (want {"luna":true}), after the taps ${mid} (want {"la bamba":true})`);
    if (canon(stored && stored.songFavs) !== canon({ 'la bamba': true })) fail(`directed F1 a star and an unstar: stored songFavs ${JSON.stringify(stored && stored.songFavs)} (want exactly {"la bamba":true})`);
    if (fw.length !== 2 || !fw.every(shapeOk) || fw[0].data.songFavs['la bamba'] !== true || !(fw[1].data.songFavs.luna instanceof FieldDelete))
      fail(`directed F1: the star writes — ${fw.length} landed (want 2: la bamba true, luna FieldValue.delete()), each only name, email, songFavs and the marker: ${fw.map(w => summarize(w.data)).join(' | ')}`);
    const tickW = world.landed.filter(w => w.path === 'progress/' + USER.uid && w.data && w.data.completed && w.data.completed[tick] === true);
    if (!tickW.length || tickW.some(w => Object.prototype.hasOwnProperty.call(w.data, 'songFavs')) || !(stored && stored.completed && stored.completed[tick] === true))
      fail(`directed F1: the tick's save — ${tickW.length} landed, songFavs in it: ${tickW.some(w => 'songFavs' in w.data)}, stored ${JSON.stringify(stored && stored.completed && stored.completed[tick])}`);
    for (const f of ['skills', 'exitChecks', 'games', 'responses', 'caSteps', 'classActivities', 'practiceLog', 'streak'])
      if (!same(stored, f)) fail(`directed F1: ${f} changed: ${String(JSON.stringify(stored && stored[f])).slice(0, 200)}`);
    for (const f of tab.faults) fail(`directed F1: site code ${f} (R12)`);
  }
  /* F2 */
  {
    let mid = null, end = null;
    /* The strip's favorites line as the open Songs page shows it (#songs-screen-body, drawn by renderSongsHub). */
    const stripFavs = t => { const h = String(t.run("document.getElementById('songs-screen-body').innerHTML") || '');
      const m = /<span class="sh-prog-favs">[\s\S]*?<\/svg><\/span>([^<]*)<\/span>/.exec(h); return m ? m[1] : null; };
    const { world, tab, stored } = await directedRun('F2 a star offline before the late load', START, [{ phase: 'refused', until: T0 + 3000 }, { phase: 'offline', until: T0 + 30000 }], [
      { at: 100, what: '(the app is on screen)', code: "document.getElementById('app').style.display = 'block'" },
      { at: 4000, what: 'stars La Bamba (offline: the write waits)', code: 'songsFavToggle("la bamba")' },
      /* Every module file already ran in this tab; the stub DOM never loads a <script>, so loadModuleData is told so. */
      { at: 5000, what: 'opens the Songs page', code: 'MODULE_MANIFEST.forEach(m => { _moduleLoads[m.num] = _moduleLoads[m.num] || Promise.resolve(); }); renderSongsHub()' },
      { at: 20000, what: '(reads the page, offline)', probe: t => { mid = { failed: t.run('progressLoadFailed'), favs: pageFavs(t), strip: stripFavs(t) }; } },
      { at: 36000, what: '(reads the page, back online)', probe: t => { end = { failed: t.run('progressLoadFailed'), favs: pageFavs(t), strip: stripFavs(t) }; } },
      { at: 38000, what: 'logs a rep on m6w1-s1', code: 'logPracticeRep("m6w1-s1")' },
      { at: 40000, what: 'hides the tab', hide: true }
    ], 55000);
    out.checks += 5; out.favN += 5;
    if (!mid || mid.failed !== true || mid.favs !== '{"la bamba":true}') fail(`directed F2: setup — offline after a failed read the page should show only the session's star; at 20 s ${JSON.stringify(mid)}`);
    if (!mid || !end || mid.strip !== '1 favorite, others not loaded' || end.strip !== '2 favorites')
      fail(`directed F2: the Songs page's strip — offline after the failed read ${JSON.stringify(mid && mid.strip)} (want "1 favorite, others not loaded"), after the late load ${JSON.stringify(end && end.strip)} (want "2 favorites": the late load draws the open page again)`);
    if (!end || end.failed !== false || canon(JSON.parse(end.favs)) !== canon({ luna: true, 'la bamba': true }))
      fail(`directed F2 a star offline before the late load: back online the page must hold the doc's star and the session's (luna, la bamba); at 36 s ${JSON.stringify(end)}`);
    if (canon(stored && stored.songFavs) !== canon({ luna: true, 'la bamba': true })) fail(`directed F2: stored songFavs ${JSON.stringify(stored && stored.songFavs)} (want luna and la bamba: the doc's star is never wiped)`);
    const fw = favWrites(world);
    if (fw.length !== 1 || !shapeOk(fw[0]) || fw[0].data.songFavs['la bamba'] !== true) fail(`directed F2: the star writes — ${fw.map(w => summarize(w.data)).join(' | ')} (want one: la bamba true, only name, email, songFavs)`);
    const rep = stored && stored.practiceLog && stored.practiceLog['m6w1-s1'];
    if (!rep || rep.reps !== START.practiceLog['m6w1-s1'].reps + 1) fail(`directed F2: the rep after the load must be sent from the stored value (47 -> 48); stored ${rep && rep.reps}`);
    for (const f of ['skills', 'exitChecks', 'games', 'responses', 'completed', 'caSteps', 'classActivities'])
      if (!same(stored, f)) fail(`directed F2: ${f} changed: ${String(JSON.stringify(stored && stored[f])).slice(0, 200)}`);
    for (const f of tab.faults) fail(`directed F2: site code ${f} (R12)`);
  }
  /* F3 */
  {
    let mid = null, end = null;
    const { world, tab, stored } = await directedRun('F3 a refused star', START, [{ phase: 'up', until: T0 + 2500 }, { phase: 'refused', until: T0 + 6000 }], [
      { at: 3000, what: 'stars La Bamba (the server refuses it)', code: 'songsFavToggle("la bamba")' },
      { at: 5500, what: '(reads the page after the refusal)', probe: t => { mid = pageFavs(t); } },
      { at: 8000, what: 'stars Seven Nation Army (network up)', code: 'songsFavToggle("seven nation army")' },
      { at: 11000, what: '(reads the page)', probe: t => { end = pageFavs(t); } },
      { at: 12000, what: 'hides the tab', hide: true }
    ], 20000);
    out.checks += 3; out.favN += 3;
    if (mid !== '{"luna":true}') fail(`directed F3 a refused star: the refused star must go back on the page; at 5.5 s ${mid}`);
    if (canon(JSON.parse(end || '{}')) !== canon({ luna: true, 'seven nation army': true }) || canon(stored && stored.songFavs) !== canon({ luna: true, 'seven nation army': true }))
      fail(`directed F3: the next star must land; page ${end}, stored ${JSON.stringify(stored && stored.songFavs)} (want luna and seven nation army, no la bamba)`);
    const fw = favWrites(world);
    if (fw.length !== 1 || !fw.every(shapeOk)) fail(`directed F3: the star writes that landed — ${fw.map(w => summarize(w.data)).join(' | ')} (want one, only name, email, songFavs and the marker)`);
    for (const f of tab.faults) fail(`directed F3: site code ${f} (R12)`);
  }
  /* F4, F5 (review R1-1, 2026-12-13): two taps on one star, both REFUSED. The page must end on what the stored doc
     holds (app/save.js songFavsSaved), not on the opposite of the last tap. F4 a star that was off: on, off; F5 a star
     the doc holds (Luna): off, on. */
  for (const [id, key, label] of [['F4', 'la bamba', 'stars La Bamba and takes it off'], ['F5', 'luna', 'takes the star off Luna and puts it back']]){
    let mid = null;
    const { world, tab, stored } = await directedRun(`${id} two refused taps`, START, [{ phase: 'up', until: T0 + 2500 }, { phase: 'refused', until: T0 + 8000 }], [
      { at: 3000, what: `${label}: the first tap (the server refuses it)`, code: `songsFavToggle(${JSON.stringify(key)})` },
      { at: 3300, what: 'the second tap (the server refuses it)', code: `songsFavToggle(${JSON.stringify(key)})` },
      { at: 7000, what: '(reads the page after both refusals)', probe: t => { mid = pageFavs(t); } },
      { at: 9000, what: 'hides the tab', hide: true }
    ], 20000);
    out.checks += 2; out.favN += 2;
    if (mid !== '{"luna":true}') fail(`directed ${id} two refused taps (${label}): the page must show what the stored doc holds, {"luna":true}; at 7 s ${mid}`);
    if (canon(stored && stored.songFavs) !== canon({ luna: true }) || favWrites(world).length) fail(`directed ${id}: stored songFavs ${JSON.stringify(stored && stored.songFavs)}, ${favWrites(world).length} star writes landed (want {"luna":true}, none)`);
    for (const f of tab.faults) fail(`directed ${id}: site code ${f} (R12)`);
  }
  /* F6 (review R2-2, 2026-12-13): a star that LANDS, then the next tap on it REFUSED. The stored doc holds the star, so
     the page must keep it: what the stored doc holds (songFavsSaved) takes in every write Firestore took. */
  {
    let mid = null, end = null;
    const { world, tab, stored } = await directedRun('F6 a landed star, then a refused tap', START, [{ phase: 'up', until: T0 + 5000 }, { phase: 'refused', until: T0 + 9000 }], [
      { at: 3000, what: 'stars La Bamba (it lands)', code: 'songsFavToggle("la bamba")' },
      { at: 4500, what: '(reads the page after the write landed)', probe: t => { mid = pageFavs(t); } },
      { at: 6000, what: 'takes the star off La Bamba (the server refuses it)', code: 'songsFavToggle("la bamba")' },
      { at: 8500, what: '(reads the page after the refusal)', probe: t => { end = pageFavs(t); } },
      { at: 10000, what: 'hides the tab', hide: true }
    ], 20000);
    out.checks += 2; out.favN += 2;
    const both = canon({ luna: true, 'la bamba': true });
    if (canon(JSON.parse(mid || '{}')) !== both || canon(JSON.parse(end || '{}')) !== both)
      fail(`directed F6 a landed star, then a refused tap: the page must keep the star the stored doc holds; after the write ${mid}, after the refusal ${end} (want luna and la bamba)`);
    const fw = favWrites(world);
    if (canon(stored && stored.songFavs) !== both || fw.length !== 1 || !shapeOk(fw[0]) || fw[0].data.songFavs['la bamba'] !== true)
      fail(`directed F6: stored songFavs ${JSON.stringify(stored && stored.songFavs)}, writes that landed ${fw.map(w => summarize(w.data)).join(' | ')} (want luna and la bamba; one write, la bamba true)`);
    for (const f of tab.faults) fail(`directed F6: site code ${f} (R12)`);
  }
}
/* ─────────────────────────── the late load (2026-11-16) ───────────────────────────
   After a failed sign-in read the page reads progress/{uid} again in the background while the student has changed
   nothing, and applies it as a sign-in would (app/save.js progressLoadRetryNow). Run with the directed checks, one tab
   each, the site's own sign-in steps (SIGN_IN), facts read from the fake world and the page's state.
     L1 a late load: the student browses to another set first (not a change), the doc then loads; a rep and a streak
        bump after it are SENT from the real values (47 reps -> 48, streak 15 -> 16), the set on screen stays, the
        "not loaded yet" line is shown from the sign-in and taken down when the doc loads, nothing else in the doc moves
     L2 a change first (a rep, held back as before): the retry stops at once, reads nothing more, the line goes, and the
        session stays on the failed-read rules (the stored log untouched)
     L3 offline at sign-in: the 'online' event tries the read at once (the backoff would wait to ~29 s)
     L4 an exit check started on the empty screen: the doc that comes back mid-check is NOT applied (a one-try check
        must not be filed over the stored result), and once the check is filed the retry stops
     L5 signed out with a retried read on the wire, and another student signed in on the SAME page with no reload (worse
        than the site, which reloads): the first student's doc is never applied to the second
   A failure prints "✗ FAIL directed L…". */
async function loadRetryChecks(out, fail){
  const START = initialDoc(null, 'returning');
  const reads = (world, after) => world.gets.filter(g => g.tab === 'T1' && g.path === 'progress/' + USER.uid && g.at > after);
  const box = tab => tab.boxes.filter(b => b.id === 'load-notice');
  /* L1 */
  {
    let mid = null, atSignIn = null;
    /* Denied until 6 s: the read that loads (at ~6.5 s) still finds the doc's own place (m6w1), because the place
       save of 1.5 s keeps failing until then and lands only at ~8.5 s; so keeping m7w1 on screen is the page's doing.
       The sign-in read is a REFUSAL (permission-denied, F15), and so are the retries until 6 s: a refused read is
       retried like any other (W19 P12), and the late load clears the refusal flag as a good sign-in read would (W19 P4:
       progressLoadDenied; today only accessRefusedAtBoot reads it, once per sign-in, after loadProgress resets it). */
    const { world, tab, stored } = await directedRun('L1 a late load', START, [{ phase: 'denied', until: T0 + 6000 }], [
      { at: 1000, what: '(reads the page after the sign-in read)', probe: t => { atSignIn = { failed: t.run('progressLoadFailed'), denied: t.run('progressLoadDenied'), retry: t.run('_loadRetry !== null') }; } },
      { at: 1500, what: 'opens set m7w1 (browsing: not a change)', code: 'lastModuleNum = 7; lastSetId = "m7w1"; saveProgress();' },
      { at: 9000, what: '(reads the page)', probe: t => { mid = { failed: t.run('progressLoadFailed'), denied: t.run('progressLoadDenied'), set: t.run('lastSetId'), retry: t.run('_loadRetry !== null'), skills: t.run('JSON.stringify(progress)') }; } },
      { at: 10000, what: 'logs a rep on m6w1-s1 and the day counts for the streak', code: 'logPracticeRep("m6w1-s1"); bumpPracticeStreak();' },
      { at: 13000, what: 'hides the tab', hide: true }
    ], 30000);
    out.checks += 9;
    if (!atSignIn || atSignIn.failed !== true || atSignIn.denied !== true)
      fail(`directed L1 a late load: setup — the sign-in read should be REFUSED (permission-denied, a 'denied' phase) by 1 s; ${JSON.stringify(atSignIn)}`);
    else if (atSignIn.retry !== true) fail('directed L1 a late load: the sign-in read was refused (permission-denied) and no retry runs at 1 s; a refused read is retried like any other failed read (progressLoadRetryStart)');
    if (!mid || mid.denied !== false) fail(`directed L1 a late load: the late load left the refusal flag set (progressLoadDenied ${JSON.stringify(mid && mid.denied)} at 9 s); a doc that loaded was not refused`);
    const ok = world.gets.filter(g => g.tab === 'T1' && g.path === 'progress/' + USER.uid);
    const lateAt = (ok.find(g => g.ok) || {}).at;
    if (!(ok.length >= 2 && !ok[0].ok && lateAt != null && mid && mid.failed === false && mid.retry === false))
      fail(`directed L1 a late load: the sign-in read failed and a retried read should have loaded the doc by 9 s; reads ${JSON.stringify(ok.map(g => g.ok))}, at 9 s ${JSON.stringify(mid)}`);
    const lateRead = ok.find(g => g.ok);
    if (!lateRead || !lateRead.data || lateRead.data.lastSet !== START.lastSet) fail(`directed L1 a late load: setup — the read that loaded should still hold the doc's own place ${START.lastSet}; it held ${JSON.stringify(lateRead && lateRead.data && lateRead.data.lastSet)}`);
    if (!mid || mid.skills !== JSON.stringify(START.skills)) fail(`directed L1 a late load: the loaded skills are not the stored ones (${mid && mid.skills})`);
    if (!mid || mid.set !== 'm7w1') fail(`directed L1 a late load: the set on screen moved to ${JSON.stringify(mid && mid.set)} when the doc loaded; wanted m7w1, the set the student opened`);
    const rep = stored && stored.practiceLog && stored.practiceLog['m6w1-s1'];
    if (!rep || rep.reps !== 48 || !stored.streak || stored.streak.count !== 16)
      fail(`directed L1 a late load: a rep and a streak bump after the load should be sent from the stored values (reps 47 -> 48, streak 15 -> 16); stored reps ${rep && rep.reps}, streak ${JSON.stringify(stored && stored.streak)}`);
    const rest = d => { const c = clone(d || {}); delete c.practiceLog; delete c.streak; delete c.lastModule; delete c.lastSet; return canon(c); };
    if (rest(stored) !== rest(START) || !stored || stored.lastSet !== 'm7w1')
      fail(`directed L1 a late load: the rest of the doc moved: ${JSON.stringify(stored)}`);
    const b = box(tab);
    if (!(b.length === 1 && b[0].key === 'save.notLoaded' && b[0].at <= T0 + 1000 && b[0].el.removedAt === lateAt))
      fail(`directed L1 a late load: the "not loaded yet" line should be shown at sign-in and taken down when the doc loads (${rel(lateAt || T0)}); boxes ${JSON.stringify(b.map(x => ({ key: x.key, at: rel(x.at), gone: x.el.removedAt == null ? null : rel(x.el.removedAt) })))}`);
    for (const f of tab.faults) fail(`directed L1 a late load: site code ${f} (R12)`);
  }
  /* L2 */
  {
    let mid = null;
    const { world, tab, stored } = await directedRun('L2 a change first', START, [{ phase: 'refused', until: T0 + 8000 }], [
      { at: 1500, what: 'logs a rep on m6w1-s1 (held back after a failed read)', code: 'logPracticeRep("m6w1-s1")' },
      { at: 1501, what: '(reads the page)', probe: t => { mid = { retry: t.run('_loadRetry !== null'), gone: box(t).map(x => x.el.removedAt) }; } },
      { at: 15000, what: 'hides the tab', hide: true }
    ], 40000);
    out.checks += 4;
    const after = reads(world, T0 + 1500);
    if (after.length) fail(`directed L2 a change first: the page read the doc ${after.length} more time(s) after the student's change (at ${after.map(g => rel(g.at)).join(', ')}); the retry must stop at the first change`);
    if (!mid || mid.retry !== false || mid.gone[0] !== T0 + 1500) fail(`directed L2 a change first: the retry should stop, and the line come down, at the change (1.50 s); ${JSON.stringify(mid)}`);
    if (tab.run('progressLoadFailed') !== true) fail('directed L2 a change first: the session left the failed-read rules after the student had changed something');
    if (!stored || canon(stored.practiceLog) !== canon(START.practiceLog)) fail(`directed L2 a change first: the held-back practice log was written: ${JSON.stringify(stored && stored.practiceLog)}`);
    for (const f of tab.faults) fail(`directed L2 a change first: site code ${f} (R12)`);
  }
  /* L3 */
  {
    let at22 = null;
    const { world, tab } = await directedRun('L3 back online', START, [{ phase: 'offline', until: T0 + 20000 }], [
      { at: 22000, what: '(reads the page)', probe: t => { at22 = t.run('progressLoadFailed'); } }
    ], 26000);
    out.checks += 1;
    const r = reads(world, T0 + 20000);
    if (at22 !== false || !r.length || r[0].at > T0 + 21000) fail(`directed L3 back online: the 'online' event at 20.00 s should retry the read at once; progressLoadFailed at 22 s ${at22}, reads after 20 s at ${r.map(g => rel(g.at)).join(', ') || 'none'}`);
    for (const f of tab.faults) fail(`directed L3 back online: site code ${f} (R12)`);
  }
  /* L4 */
  {
    const id = 'ca-15', items = DATA.CHECKS[id];
    let mid = null;
    const steps = [{ at: 5000, what: `starts exit check ${id} (the doc comes back while it runs)`, code: `ecStart(${JSON.stringify(id)})` }];
    items.forEach((ans, i) => steps.push({ at: 5000 + 900 * (i + 1), what: `picks ${ans}`, code: `ecPick(${JSON.stringify(id)}, { dataset: { pick: ${JSON.stringify(ans)} } })` }));
    const subAt = 5000 + 900 * items.length;
    steps.push({ at: subAt - 300, what: '(reads the page while the check runs)', probe: t => { mid = { failed: t.run('progressLoadFailed'), retry: t.run('_loadRetry !== null') }; } });
    steps.push({ at: subAt + 12000, what: 'hides the tab', hide: true });
    const { world, tab, stored } = await directedRun('L4 an exit check part-way', START, [{ phase: 'refused', until: T0 + 6000 }], steps, subAt + 30000);
    out.checks += 3;
    const okWhile = world.gets.filter(g => g.tab === 'T1' && g.path === 'progress/' + USER.uid && g.ok && g.at > T0 + 5000 && g.at < T0 + subAt);
    if (!okWhile.length) fail('directed L4 an exit check part-way: setup — no read of the doc came back while the check ran');
    if (!mid || mid.failed !== true || mid.retry !== true) fail(`directed L4 an exit check part-way: the doc that came back mid-check was applied, or the retry gave up; ${JSON.stringify(mid)}`);
    if (tab.run('progressLoadFailed') !== true || !stored || canon(stored.exitChecks) !== canon(START.exitChecks) || reads(world, T0 + subAt + 1).length)
      fail(`directed L4 an exit check part-way: once the check is filed the retry must stop and the check stay held back; failed ${tab.run('progressLoadFailed')}, stored exitChecks ${JSON.stringify(stored && stored.exitChecks)}, reads after ${reads(world, T0 + subAt + 1).length}`);
    for (const f of tab.faults) fail(`directed L4 an exit check part-way: site code ${f} (R12)`);
  }
  /* L5 */
  {
    const B = { uid: 'uid-test-b2', displayName: 'Test Student B', email: 'student.b@example.test', photoURL: null };
    let mid = null, end = null;
    /* A's sign-in read is refused; the retried read goes out at ~2.5 s on a 4 s round trip and comes back at ~6.5 s,
       after A has signed out (3.5 s, Firebase's answer at 3.6 s) and B has signed in on this page (4.0 s; B's own read
       comes back at ~8 s). */
    const { world, tab } = await directedRun('L5 sign-out with a read on the wire', START, [{ phase: 'refused', until: T0 + 1000 }, { phase: 'slow', until: T0 + 60000, lat: 4000 }], [
      { at: 3500, what: 'A signs out', code: 'signOut()' },
      { at: 3600, what: 'Firebase: signed out', probe: t => { t.run('auth.currentUser = null'); t.authCb && callSite(t, () => t.authCb(null)); } },
      { at: 4000, what: 'B signs in on the same page (no reload)', probe: t => { t.ctx.__userB = B; t.run('auth.currentUser = __userB'); t.authCb && callSite(t, () => t.authCb(B)); } },
      { at: 7500, what: '(reads the page after A\'s read came back)', probe: t => { mid = { user: t.run('currentUser && currentUser.uid'), completed: t.run('JSON.stringify(completed)'), retry: t.run('_loadRetry !== null') }; } },
      { at: 20000, what: '(reads the page)', probe: t => { end = { user: t.run('currentUser && currentUser.uid'), completed: t.run('JSON.stringify(completed)'), responses: t.run('JSON.stringify(responses)'), failed: t.run('progressLoadFailed') }; } }
    ], 25000);
    out.checks += 3;
    const aRead = world.gets.filter(g => g.tab === 'T1' && g.path === 'progress/' + USER.uid && g.ok && g.at > T0 + 3600);
    if (!tab.authCb) fail('directed L5: setup — the page registered no auth callback');
    if (!aRead.length) fail(`directed L5: setup — A's retried read did not come back after A signed out (reads ${JSON.stringify(world.gets.filter(g => g.tab === 'T1').map(g => [g.path, rel(g.at), g.ok]))})`);
    if (!mid || mid.user !== B.uid || mid.completed !== '{}' || mid.retry !== false) fail(`directed L5: A's doc reached B's session, or a retry still runs under B; at 7.5 s ${JSON.stringify(mid)}`);
    if (!end || end.user !== B.uid || end.completed !== '{}' || end.responses !== '{}' || end.failed !== false) fail(`directed L5: B's session at 20 s holds ${JSON.stringify(end)}; wanted B's own (no doc: empty)`);
    /* The retry stops AT the sign-out (app/start.js, the signed-out branch): the "not loaded yet" line comes down then. */
    const line = tab.boxes.filter(x => x.id === 'load-notice');
    if (!line.length || line.some(x => x.el.removedAt == null || x.el.removedAt > T0 + 3600)) fail(`directed L5: the "not loaded yet" line should come down at the sign-out (3.60 s); lines ${JSON.stringify(line.map(x => ({ at: rel(x.at), gone: x.el.removedAt == null ? null : rel(x.el.removedAt) })))}`);
    for (const f of tab.faults) fail(`directed L5: site code ${f} (R12)`);
  }
  /* L7 A FROZEN TAB'S ORDER. Firebase already signed another student in on this Chromebook (auth.currentUser is B) but
     this page's auth callback has not run yet (a tab the browser froze, woken up: its timers and network answers can
     run before the callback, which then reloads the page). A's retried read comes back in that moment: it must not be
     applied (it would fold A's device copies into a page that is going away, and its saves would go out under B). */
  {
    const B = { uid: 'uid-test-b2', displayName: 'Test Student B', email: 'student.b@example.test', photoURL: null };
    let mid = null;
    const { world, tab } = await directedRun('L7 Firebase moved on before the callback', START, [{ phase: 'refused', until: T0 + 1000 }, { phase: 'slow', until: T0 + 60000, lat: 4000 }], [
      { at: 3500, what: 'Firebase now says B (the page has not heard)', probe: t => { t.ctx.__userB = B; t.run('auth.currentUser = __userB'); } },
      { at: 8000, what: '(reads the page after A\'s read came back)', probe: t => { mid = { user: t.run('currentUser && currentUser.uid'), failed: t.run('progressLoadFailed'), completed: t.run('JSON.stringify(completed)'), retry: t.run('_loadRetry !== null') }; } }
    ], 12000);
    out.checks += 1;
    const aRead = world.gets.filter(g => g.tab === 'T1' && g.path === 'progress/' + USER.uid && g.ok && g.at > T0 + 3500);
    if (!aRead.length) fail('directed L7: setup — A\'s retried read did not come back after Firebase moved on');
    if (!mid || mid.failed !== true || mid.completed !== '{}' || mid.retry !== false) fail(`directed L7 Firebase moved on before the callback: A's doc was applied, or the retry goes on; at 8 s ${JSON.stringify(mid)}`);
    for (const f of tab.faults) fail(`directed L7: site code ${f} (R12)`);
  }
  /* L9 / L10 A CACHE ANSWER IS NOT THE DOC (review of fix/load-retry R1-1, 2026-11-17). The sign-in read is refused,
     then the Wi-Fi drops (3 s) and the student does something that is NOT a change but queues a write to their doc:
     L9 opens a "More Play Along songs" row (songsLibraryOpen, app/explore.js: an increment of songOpens); L10 opens
     another set while the Wi-Fi is up for a moment (3-5 s: that place save lands, and the doc's Module 4/5 marker is
     confirmed, so later saves are plain writes), then another once it has dropped (a place save queued offline). The retried read at ~6.5 s gets no server answer, and a plain get() resolves from the
     SDK's cache with a PARTIAL doc (F13): only the queued fields. It must not be applied: the session stays on the
     failed-read rules until the Wi-Fi is back (40 s), the 'online' retry then loads the real doc, and a rep and a
     streak bump at 45 s are sent from the stored values (47 -> 48, 15 -> 16), nothing else in the doc moving. */
  for (const [tag, phases, first] of [
    ['L9', [{ phase: 'refused', until: T0 + 3000 }, { phase: 'offline', until: T0 + 40000 }],
      [{ at: 4000, what: 'opens a More Play Along songs row (songOpens +1)', code: 'try { songsLibraryOpen("pa-test-song"); } catch(e) {}' }]],
    ['L10', [{ phase: 'refused', until: T0 + 3000 }, { phase: 'up', until: T0 + 5000 }, { phase: 'offline', until: T0 + 40000 }],
      [{ at: 3100, what: 'opens set m7w2 (a place save that lands)', code: 'lastModuleNum = 7; lastSetId = "m7w2"; saveProgress();' },
       { at: 5500, what: 'opens set m7w1 (a place save, queued offline)', code: 'lastModuleNum = 7; lastSetId = "m7w1"; saveProgress();' }]],
    /* L9u (2026-11-27): the usage counts (app/save.js countToolOpen). Opens the tuner twice and Change Up once, and the
       pending counts go as a hidden tab sends them (flushToolOpens, what the visibilitychange listener calls), queued
       offline before the retried read; a tuner at 12 s goes by the 30 s batch timer (42 s, online again); one at 46 s by
       the hide at 48 s. The doc starts with toolOpens.tuner 4: 4 + 2 + 1 + 1 = 8, game-cc 1, in three writes. */
    ['L9u', [{ phase: 'refused', until: T0 + 3000 }, { phase: 'offline', until: T0 + 40000 }],
      [{ at: 4000, what: 'opens the tuner twice and Change Up once; the counts are sent (queued offline)', code: 'countToolOpen("tuner"); countToolOpen("tuner"); countToolOpen("game-cc"); flushToolOpens();' },
       { at: 12000, what: 'opens the tuner (sent by the batch timer at 42 s)', code: 'countToolOpen("tuner");' },
       { at: 46000, what: 'opens the tuner (sent by the hide at 48 s)', code: 'countToolOpen("tuner");' }]]]){
    let mid = null, end = null;
    const label = `${tag} a cache answer while offline`;
    const { world, tab, stored } = await directedRun(label, tag === 'L9u' ? Object.assign(clone(START), { toolOpens: { tuner: 4 } }) : START, phases, [
      ...first,
      { at: 20000, what: '(reads the page, offline)', probe: t => { mid = { failed: t.run('progressLoadFailed'), retry: t.run('_loadRetry !== null'), skills: t.run('JSON.stringify(progress)'), streak: t.run('JSON.stringify(streak)') }; } },
      { at: 44000, what: '(reads the page, back online)', probe: t => { end = { failed: t.run('progressLoadFailed'), skills: t.run('JSON.stringify(progress)') }; } },
      { at: 45000, what: 'logs a rep on m6w1-s1 and the day counts for the streak', code: 'logPracticeRep("m6w1-s1"); bumpPracticeStreak();' },
      { at: 48000, what: 'hides the tab', hide: true }
    ], 60000);
    out.checks += 4;
    const cached = world.gets.filter(g => g.tab === 'T1' && g.path === 'progress/' + USER.uid && g.cache);
    if (tag === 'L9' && !(stored && stored.songOpens && stored.songOpens['pa-test-song'] === (START.songOpens && START.songOpens['pa-test-song'] || 0) + 1)) fail(`directed ${label}: setup — the songs row's +1 is not stored (songOpens ${JSON.stringify(stored && stored.songOpens)})`);
    if (tag === 'L9u'){
      const sent = world.landed.filter(w => w.path === 'progress/' + USER.uid && w.data && w.data.toolOpens);
      if (!(stored && stored.toolOpens && stored.toolOpens.tuner === 8 && stored.toolOpens['game-cc'] === 1 && Object.keys(stored.toolOpens).length === 2))
        fail(`directed ${label}: the usage counts must add up on the stored count (tuner 4 + 4 = 8, game-cc 1); stored toolOpens ${JSON.stringify(stored && stored.toolOpens)}`);
      if (sent.length !== 3) fail(`directed ${label}: the usage counts went in ${sent.length} writes, want 3 (the hide flush, the batch timer, the hide)`);
    }
    if (tag === 'L10' && !(stored && stored.lastSet === 'm7w1' && world.landed.some(w => w.at < T0 + 5000 && w.data.lastSet === 'm7w2'))) fail(`directed ${label}: setup — the first place save did not land while the Wi-Fi was up, or the second is not stored (lastSet ${JSON.stringify(stored && stored.lastSet)})`);
    if (!mid || mid.failed !== true || mid.skills !== '{}' || mid.retry !== true) fail(`directed ${label}: a partial doc answered from the cache was applied as the student's work, or the retry gave up; at 20 s ${JSON.stringify(mid)} (cache answers to the page: ${cached.length})`);
    if (!end || end.failed !== false || end.skills !== JSON.stringify(START.skills)) fail(`directed ${label}: back online, the real doc should load; at 44 s ${JSON.stringify(end)}`);
    const rep = stored && stored.practiceLog && stored.practiceLog['m6w1-s1'];
    if (!rep || rep.reps !== START.practiceLog['m6w1-s1'].reps + 1 || !stored.streak || stored.streak.count !== START.streak.count + 1)
      fail(`directed ${label}: the rep and streak after the load must be sent from the stored values (reps ${START.practiceLog['m6w1-s1'].reps} -> +1, streak ${START.streak.count} -> +1); stored reps ${rep && rep.reps}, streak ${JSON.stringify(stored && stored.streak)}`);
    for (const f of ['skills', 'exitChecks', 'games', 'responses', 'completed', 'caSteps', 'classActivities'])
      if (canon(stored && stored[f]) !== canon(START[f])) fail(`directed ${label}: ${f} changed: ${String(JSON.stringify(stored && stored[f])).slice(0, 200)}`);
    for (const f of tab.faults) fail(`directed ${label}: site code ${f} (R12)`);
  }
  /* L8 EVERY "BUSY" SOURCE (progressLoadRetryBusy). The read comes back while the page is busy with something the redraw
     would cut off: it is not applied then, and once that ends (and the student changed nothing) the next try applies it.
     The busy state is set and cleared by hand here (the drills, cards and recorder are not driven by this tool). */
  {
    const BUSY = [['an exit check part-way', 'ecRuns["ca-15"] = { i: 0, picks: [] }', 'delete ecRuns["ca-15"]'],
      ['a practice card playing', 'pcState = { fake: 1 }', 'pcState = null'], ['a snippet playing', 'snipState = { fake: 1 }', 'snipState = null'],
      ['a tab line playing', 'playSeqState = { fake: 1 }', 'playSeqState = null'], ['a Note Call round', 'ncLive = "x"', 'ncLive = null'],
      ['a Call the chord round', 'chcLive = "x"', 'chcLive = null'], ['a take recording', 'recState.__t = { recording: true }', 'delete recState.__t'],
      ['a Shuffle round', 'shuffleDrills.__t = { phase: "play" }', 'delete shuffleDrills.__t'], ['a Deck round', 'deckDrills.__t = { phase: "run" }', 'delete deckDrills.__t'],
      ['an Ear round', 'earDrills.__t = { phase: "run" }', 'delete earDrills.__t'],
      /* 2026-11-17 (the busy-list question of the review of fix/load-retry): the Coach card is inserted inside the
         step it was opened from (coach-core.js coachOpen: anchor.insertAdjacentElement), and the redraw replaces
         every set panel's HTML (rebuildModuleContentPanels), so a Coach check or the strum check listening loses its
         card mid-take; a Name the power chord round is quit by stopCardAudio (pwnStopAll). */
      ['the mic listening (a Coach check, a mic game)', 'window.coachMicLive = true', 'window.coachMicLive = false'],
      ['a Name the power chord round', 'powerNames.__t = { phase: "play", answer: false }', 'delete powerNames.__t'],
      /* 2026-12-03 (Friday check 2026-11-30 finding; narrowed by review R1-2 the same day): what a card drawn again
         cuts off (cardGamesBusy(true), app/save.js): redrawAllViews draws the open In class page again, and a playing
         Echo phrase or Spot line stops, as does a take being recorded or played back. */
      ['an Echo phrase playing', 'echoLive = "__t"', 'echoLive = null'],
      ['a Spot the mistake line playing', 'spots.__t = { key: "__t", phase: "round", playing: true }', 'delete spots.__t'],
      ['a Record mine take being made', 'pcRecLive = { root: null }', 'pcRecLive = null'],
      ['a Record mine take playing back', 'pcRecPlayer = { root: null, el: null }', 'pcRecPlayer = null']];
    let bad = 0;
    for (const [what, on, off] of BUSY){
      let mid = null, end = null, busyOn = null, busyOff = null;
      const { tab } = await directedRun('L8 busy: ' + what, START, [{ phase: 'refused', until: T0 + 3000 }], [
        { at: 1500, what: `(${what} starts)`, code: on },
        { at: 12000, what: '(reads the page, then it ends)', probe: t => { mid = t.run('progressLoadFailed'); busyOn = t.run('progressLoadRetryBusy()'); } },
        { at: 12001, what: `(${what} ends)`, code: off },
        { at: 12002, what: '(asks the busy test again)', probe: t => { busyOff = t.run('progressLoadRetryBusy()'); } },
        { at: 24000, what: '(reads the page)', probe: t => { end = { failed: t.run('progressLoadFailed'), skills: t.run('JSON.stringify(progress)') }; } }
      ], 26000);
      out.checks += 1;
      /* progressLoadRetryBusy() itself, run in the page: true while it runs, false (idle) once it ended (2026-12-03). */
      if (busyOn !== true || busyOff !== false || mid !== true || !end || end.failed !== false || end.skills !== JSON.stringify(START.skills)){ bad++; fail(`directed L8 busy, ${what}: the doc should wait while it runs and load after (progressLoadRetryBusy() ${busyOn} while it runs, ${busyOff} after it ends; at 12 s failed=${mid}; at 24 s ${JSON.stringify(end)})`); }
      for (const f of tab.faults) fail(`directed L8 busy, ${what}: site code ${f} (R12)`);
    }
    /* NOT busy for the redraw (review R1-2, 2026-12-03): what a rebuild keeps (an Echo or Spot game part-way: its place,
       dots and score) and a Record mine take kept on an open card. Each is on screen (a stand-in box with the three
       things the on-screen test reads; this tool's DOM has no layout), so the update reload WOULD wait for it. The
       student then ticks an activity step and logs a rep while it lasts: the late load must have applied first, so the
       rep lands on the stored count. While these held the redraw, the tick stopped the retry for good and the rep was
       never written (reps stayed 47 on 430a404). */
    /* [what, the state, a page test that the state is really there (for the card games: the update reload's own test
       would wait for it)]. Review R2-2: the Name the power chord play-along (Show answer on) never leaves 'play' and
       has no score; holding the late load for it lost the rep the same way (reps 47 stayed 47). */
    const IDLE = [
      ['an Echo game part-way on screen (at "Got it?")', L8_BOX('echor-__t') + 'echoes.__t = { key: "__t", phase: "ask", idx: 0, got: [] }', '!!cardGamesBusy()'],
      ['a Spot the mistake round on screen, between lines', L8_BOX('spotr-__t') + 'spots.__t = { key: "__t", phase: "round", playing: false }', '!!cardGamesBusy()'],
      ['a Record mine take kept on an open card', L8_BOX('rec-__t') + 'pcRecTake = { root: document.getElementById("rec-__t"), url: "blob:x", secs: 5, label: "Chorus" }', '!!cardGamesBusy()'],
      ['a Name the power chord play-along (Show answer on)', 'powerNames.__t = { phase: "play", answer: true }', 'powerNames.__t.phase === "play"']];
    for (const [what, on, real] of IDLE){
      let busy = null, held = null, mid = null, stored = null;
      ({ stored } = await directedRun('L8 not busy: ' + what, START, [{ phase: 'refused', until: T0 + 3000 }], [
        { at: 1500, what: `(${what})`, code: on },
        { at: 2000, what: '(asks the busy tests)', probe: t => { busy = t.run('progressLoadRetryBusy()'); held = t.run(real) === true; } },
        { at: 12000, what: '(reads the page)', probe: t => { mid = t.run('progressLoadFailed'); } },
        { at: 12500, what: '(ticks an activity step)', code: 'onCaStepChange("ca-20:c1", true)' },
        { at: 13000, what: '(logs a rep)', code: 'logPracticeRep("m6w1-s1")' }
      ], 30000));
      out.checks += 1;
      const reps = stored && stored.practiceLog && stored.practiceLog['m6w1-s1'] && stored.practiceLog['m6w1-s1'].reps;
      if (busy !== false || held !== true || mid !== false || reps !== START.practiceLog['m6w1-s1'].reps + 1){ bad++; fail(`directed L8 not busy, ${what}: the redraw must not wait for it, and the rep after the late load must land (progressLoadRetryBusy() ${busy}, the state there ${held}; at 12 s failed=${mid}; stored reps ${reps}, START ${START.practiceLog['m6w1-s1'].reps})`); }
    }
    out.busyN = BUSY.length + IDLE.length - bad; out.busyAll = BUSY.length + IDLE.length;
  }
  /* L11 EVERY KIND OF CHANGE STOPS THE RETRY (review of fix/load-retry R1-2, 2026-11-17). One run per field of the
     change snapshot (progressWorkSnapshot): the sign-in read is refused (the doc would come back at ~7 s), the student
     makes ONE change of that kind at 1.5 s through the site's own entry point, and the page is read straight after
     it: the retry must be stopped and the line taken down at once, and at 12 s the session must still be on the
     failed-read rules (the doc not applied over the change). A field the snapshot misses lets the doc in over a
     held-back score, streak or answer. Two more runs change the state WITHOUT queueSave (by hand, like L8): before
     the retried read goes out (progressLoadRetryNow's first test) and while it is on the wire (its test before the
     apply). songReady / songReadyAt are not here: nothing in the app writes them (only the Journey pages do). */
  {
    const j = JSON.stringify;
    const KINDS = [
      ['an answer (responses)', `onResponseChange(${j('m7w1-b-sec1-2')}, ${j('a new answer')}, false)`],
      ['a PR entry, held back (responses)', `onResponseChange(${j('practice-m6w1-s2')}, "90", true)`],
      ['a checklist cell (skills; it also counts the day for the streak)', `toggleSkill(${j('m6w1-s4')}, ${j('m6w1')}, 'gotit')`],
      ['a Module Review rating (skills alone)', `setSkillLevel(${j('mr6-s4')}, 'mr6', '2')`],
      ['a step tick (completed)', `onCompleteChange(${j('m7w2-c-sec0-1')}, true)`],
      ['an activity tick (classActivities)', `onClassActivityChange(${j('ca-20')}, true)`],
      ['an activity-step tick (caSteps)', `onCaStepChange(${j('ca-20:c1')}, true)`],
      ['a rep, held back (practiceLog)', `logPracticeRep(${j('m7w1-s1')})`],
      ['a deck best, held back (games)', `dkSaveBest(${j('power-m7')}, 12)`],
      ['a streak bump, held back (streak)', 'bumpPracticeStreak()'],
      ['a period (period)', `periodPick(${j('7')})`],
      ['an exit check filed, held back (exitChecks)', null],
      ['an un-tick still queued (completed deletes)', `onCompleteChange(${j('m6w1-b-sec0-3')}, false)`],
      ['an un-tick still queued (classActivities deletes)', `onClassActivityChange(${j('ca-18')}, false)`],
      ['an un-tick still queued (caSteps deletes)', `onCaStepChange(${j('ca-20:c2')}, false)`]];
    for (const [what, code] of KINDS){
      let now = null, mid = null;
      const steps = [];
      let at = 1500;
      if (code) steps.push({ at, what, code });
      else {
        const id = 'ca-15', items = DATA.CHECKS[id];
        /* A pick under 400 ms after the row appeared is ignored (ecPick): 450 ms apart, all before the read at ~2.4 s
           is answered (refused) and long before the one that loads (~7 s). */
        steps.push({ at: 500, what: `starts exit check ${id}`, code: `ecStart(${j(id)})` });
        items.forEach((ans, i) => steps.push({ at: 500 + 450 * (i + 1), what: `picks ${ans}`, code: `ecPick(${j(id)}, { dataset: { pick: ${j(ans)} } })` }));
        at = 500 + 450 * items.length;
      }
      steps.push({ at: at + 1, what: '(reads the page just after)', probe: t => { now = { retry: t.run('_loadRetry !== null'), line: t.boxes.filter(b => b.id === 'load-notice' && b.el.removedAt == null).length }; } });
      steps.push({ at: 12000, what: '(reads the page)', probe: t => { mid = { failed: t.run('progressLoadFailed'), skills: t.run('JSON.stringify(progress)') }; } });
      const { world, tab } = await directedRun('L11 a change: ' + what, START, [{ phase: 'refused', until: T0 + 6000 }], steps, 14000);
      out.checks += 1;
      const after = reads(world, T0 + at + (code ? 1 : 1000));   // a read sent just before the last pick may answer just after it
      if (!now || now.retry !== false || now.line !== 0 || after.length || !mid || mid.failed !== true || mid.skills === JSON.stringify(START.skills))
        fail(`directed L11 a change, ${what}: the retry must stop at that change and the doc never load over it; just after ${JSON.stringify(now)}, reads after it ${after.length}, at 12 s ${JSON.stringify(mid && mid.failed)}`);
      for (const f of tab.faults) fail(`directed L11 a change, ${what}: site code ${f} (R12)`);
    }
    /* By hand, no queueSave: before the retried read goes out, and while it is out (a 4 s round trip from ~2.5 s); and,
       before the read, the three fields no entry point changes ALONE: an exit check also ticks its activity in memory
       (ecSubmit), and nothing in the app writes songReady / songReadyAt (the Journey pages do). */
    for (const [what, atMs, code] of [['games, before the read goes out', 1500, 'games.__l11 = 1'], ['games, while the read is on the wire', 4000, 'games.__l11 = 1'],
      ['exitChecks, before the read goes out', 1500, 'exitChecks.__l11 = { score: 1 }'], ['songReady, before the read goes out', 1500, 'songReady.__l11 = { 4: true }'],
      ['songReadyAt, before the read goes out', 1500, 'songReadyAt.__l11 = 1']]){
      let mid = null;
      const { world, tab } = await directedRun('L11 a change by hand: ' + what, START, [{ phase: 'refused', until: T0 + 1000 }, { phase: 'slow', until: T0 + 60000, lat: 4000 }], [
        { at: atMs, what: '(a change with no save asked)', code },
        { at: 12000, what: '(reads the page)', probe: t => { mid = { failed: t.run('progressLoadFailed'), retry: t.run('_loadRetry !== null'), skills: t.run('JSON.stringify(progress)') }; } }
      ], 14000);
      out.checks += 1;
      const ok = world.gets.filter(g => g.tab === 'T1' && g.path === 'progress/' + USER.uid && g.ok);
      if (atMs === 4000 && !ok.some(g => g.at > T0 + atMs)) fail(`directed L11 a change by hand, ${what}: setup — no read came back after the change`);
      if (atMs === 1500 && reads(world, T0 + atMs).length) fail(`directed L11 a change by hand, ${what}: the page still read the doc ${reads(world, T0 + atMs).length} time(s) after the change; the retry must stop before its next read`);
      if (!mid || mid.failed !== true || mid.retry !== false || mid.skills !== '{}') fail(`directed L11 a change by hand, ${what}: the doc was applied over it, or the retry goes on; at 12 s ${JSON.stringify(mid)}`);
      for (const f of tab.faults) fail(`directed L11 a change by hand, ${what}: site code ${f} (R12)`);
    }
  }
  /* L12 THE NEXT STUDENT'S OWN RETRY (R1-2). As L5, but B's sign-in read fails too, so B's page runs its own retry. A's
     retried read comes back (~6.4 s) after B's retry has started: it must leave B's retry alone (progressLoadRetryNow:
     `_loadRetry !== r`), and B's own doc must load. */
  {
    const B = { uid: 'uid-test-b2', displayName: 'Test Student B', email: 'student.b@example.test', photoURL: null };
    const BDOC = { name: B.displayName, email: B.email, migrations: { swap45: true }, skills: { 'm7w1-s2': 'gotit' }, period: '7' };
    let mid = null, end = null;
    const { world, tab } = await directedRun('L12 the next student\'s own retry', START, [{ phase: 'refused', until: T0 + 1000 }, { phase: 'slow', until: T0 + 3900, lat: 4000 }, { phase: 'refused', until: T0 + 5000 }, { phase: 'slow', until: T0 + 60000, lat: 1000 }], [
      { at: 100, what: '(B has a doc)', probe: (t, w) => { w.docs.set('progress/' + B.uid, { data: clone(BDOC), version: 1 }); } },
      { at: 3500, what: 'A signs out', code: 'signOut()' },
      { at: 3600, what: 'Firebase: signed out', probe: t => { t.run('auth.currentUser = null'); t.authCb && callSite(t, () => t.authCb(null)); } },
      { at: 4000, what: 'B signs in on the same page (no reload); B\'s read is refused', probe: t => { t.ctx.__userB = B; t.run('auth.currentUser = __userB'); t.authCb && callSite(t, () => t.authCb(B)); } },
      { at: 6000, what: '(reads the page: B\'s retry runs)', probe: t => { mid = { user: t.run('currentUser && currentUser.uid'), failed: t.run('progressLoadFailed'), retry: t.run('_loadRetry !== null && _loadRetry.user.uid') }; } },
      { at: 40000, what: '(reads the page)', probe: t => { end = { user: t.run('currentUser && currentUser.uid'), failed: t.run('progressLoadFailed'), skills: t.run('JSON.stringify(progress)') }; } }
    ], 42000);
    out.checks += 1;
    const aRead = world.gets.filter(g => g.tab === 'T1' && g.path === 'progress/' + USER.uid && g.ok && g.at > T0 + 6000);
    if (!aRead.length || !mid || mid.user !== B.uid || mid.failed !== true || mid.retry !== B.uid) fail(`directed L12: setup — wanted B on a failed read with B's own retry running at 6 s and A's read coming back after it; ${JSON.stringify(mid)}, A's late reads ${aRead.length}`);
    else if (!end || end.user !== B.uid || end.failed !== false || end.skills !== JSON.stringify(BDOC.skills)) fail(`directed L12 the next student's own retry: A's late read stopped B's retry, or B's doc never loaded; at 40 s ${JSON.stringify(end)}`);
    for (const f of tab.faults) fail(`directed L12: site code ${f} (R12)`);
  }
  /* L13 THE BACKOFF ENDS AT ONE READ A MINUTE (R1-2). Every read refused for 130 s: the page reads at most 8 times
     (sign-in, then ~2, 6, 14, 29, 59, 119 s: LOAD_RETRY_MS), each wait no shorter than the one before. */
  {
    const { world, tab } = await directedRun('L13 the backoff', START, [{ phase: 'refused', until: T0 + 130000 }], [], 130000);
    out.checks += 1;
    const at = reads(world, T0 - 1).map(g => g.at - T0);
    const gaps = at.slice(1).map((x, i) => x - at[i]);
    if (at.length > 8 || at.length < 5 || gaps.some((g, i) => i && g < gaps[i - 1] - 1000)) fail(`directed L13 the backoff: reads at ${at.map(x => (x / 1000).toFixed(1)).join(', ')} s; wanted 5-8 reads, each wait no shorter than the last (LOAD_RETRY_MS)`);
    for (const f of tab.faults) fail(`directed L13: site code ${f} (R12)`);
  }
  /* L14 A READ THAT NEVER ANSWERS (R1-2). A 'hang' phase (a read sent in it never settles, as a real stalled get() can
     do): the retried read sent at ~2.4 s is lost; LOAD_RETRY_READ_MS (15 s) must count it as failed so the retry goes
     on, and the doc loads once the network is back (25 s). */
  {
    let end = null;
    const { tab } = await directedRun('L14 a read that never answers', START, [{ phase: 'refused', until: T0 + 1000 }, { phase: 'hang', until: T0 + 25000 }], [
      { at: 60000, what: '(reads the page)', probe: t => { end = { failed: t.run('progressLoadFailed'), skills: t.run('JSON.stringify(progress)') }; } }
    ], 62000);
    out.checks += 1;
    if (!end || end.failed !== false || end.skills !== JSON.stringify(START.skills)) fail(`directed L14 a read that never answers: at 60 s ${JSON.stringify(end)}; a lost read must time out and the retry go on`);
    for (const f of tab.faults) fail(`directed L14: site code ${f} (R12)`);
  }
  /* L15 A DOC THE PAGE CANNOT APPLY (R1-2). progressApplyDoc throws (forced here by hand: no doc the fake can store
     makes it throw): the page stays on the failed-read rules for good (the retry stops), so a rep and a streak bump
     after it are still held back and the stored log and streak are untouched. */
  {
    let mid = null;
    const { tab, stored } = await directedRun('L15 a doc the page cannot apply', START, [{ phase: 'refused', until: T0 + 3000 }], [
      { at: 500, what: '(progressApplyDoc made to throw)', code: 'progressApplyDoc = function(){ throw new Error("a malformed doc (test)"); }' },
      { at: 12000, what: '(reads the page)', probe: t => { mid = { failed: t.run('progressLoadFailed'), retry: t.run('_loadRetry !== null') }; } },
      { at: 13000, what: 'logs a rep on m6w1-s1 and the day counts for the streak', code: 'logPracticeRep("m6w1-s1"); bumpPracticeStreak();' },
      { at: 16000, what: 'hides the tab', hide: true }
    ], 30000);
    out.checks += 1;
    if (!mid || mid.failed !== true || mid.retry !== false || canon(stored && stored.practiceLog) !== canon(START.practiceLog) || canon(stored && stored.streak) !== canon(START.streak))
      fail(`directed L15 a doc the page cannot apply: at 12 s ${JSON.stringify(mid)}; stored streak ${JSON.stringify(stored && stored.streak)}, reps ${JSON.stringify(stored && stored.practiceLog && stored.practiceLog['m6w1-s1'])}`);
    for (const f of tab.faults) fail(`directed L15: site code ${f} (R12)`);
  }
  /* L16 THE PAGE IS DRAWN AGAIN (2026-11-17, W19: P15 no redraw, P16 no period question; its review R1-1..R1-3). The
     app is on screen (the one element appIsOnScreen reads, as the reset cases set it) and the student is on Module 6
     (browsing, not a change). At 1 s the page asks for the period as showApp does after a failed read
     (maybeShowPeriodPicker): it must NOT ask ("never ask a question we can't save the answer to", app/shell.js). Once
     the doc loads (~7 s) the page must be drawn from it, as showApp draws it: the rail's module progress
     (renderProgressStrip, through redrawAllViews: rmp-lbl "done/total", done > 0 from the doc's m6w1-s1 'gotit'), the
     module picker set to the module on screen (module-select, which only onModuleChange sets), and the period question
     asked at the late load when the doc holds no period (L16a), never when it holds one (L16b).
     Not testable here: applyActivityGate. The lock is off (CA_GATE_LOCKS = false, app/activities-list.js), so it always
     sets body.ca-gated to false and has nothing to redraw; dropping it changes nothing a student sees today. */
  for (const [tag, doc, asks] of [['L16a', (() => { const d = clone(START); delete d.period; return d; })(), true], ['L16b', START, false]]){
    let pre = null, mid = null;
    const look = t => ({ failed: t.run('progressLoadFailed'), lbl: t.run("document.getElementById('rmp-lbl').textContent"), sel: String(t.run("document.getElementById('module-select').value")), asked: t.boxes.filter(b => b.id === 'period-overlay').map(b => b.at) });
    const label = `${tag} the late load draws the page again (${asks ? 'no period in the doc' : 'the doc holds period ' + START.period})`;
    const { world, tab } = await directedRun(label, doc, [{ phase: 'refused', until: T0 + 3000 }], [
      { at: 100, what: '(the app is on screen)', code: "document.getElementById('app').style.display = 'block'" },
      { at: 1000, what: 'the page asks for the period after the failed read (as showApp does)', code: 'maybeShowPeriodPicker()' },
      { at: 1500, what: 'opens set m6w1 (browsing: not a change)', code: 'lastModuleNum = 6; lastSetId = "m6w1"; saveProgress();' },
      { at: 2000, what: '(reads the page before the doc loads)', probe: t => { pre = look(t); } },
      { at: 9000, what: '(reads the page after the doc loaded)', probe: t => { mid = look(t); } }
    ], 12000, { absent: ['period-overlay'] });
    out.checks += 4;
    const lateAt = (reads(world, T0 - 1).find(g => g.ok) || {}).at;
    if (!pre || pre.failed !== true || pre.lbl !== '' || pre.sel !== '' || !mid || mid.failed !== false || lateAt == null)
      fail(`directed ${tag}: setup — wanted the failed-read state at 2 s (no module progress, no module picked) and the doc loaded by 9 s; at 2 s ${JSON.stringify(pre)}, at 9 s ${JSON.stringify(mid)}`);
    else {
      if (pre.asked.length) fail(`directed ${label}: the period question was asked at ${pre.asked.map(rel).join(', ')}, while the sign-in read had failed (maybeShowPeriodPicker's progressLoadFailed guard)`);
      if (!/^[1-9]\d*\/\d+$/.test(String(mid.lbl))) fail(`directed ${label}: the rail's module progress at 9 s is ${JSON.stringify(mid.lbl)}; the page was not drawn again from the loaded doc (progressLoadRedraw)`);
      if (mid.sel !== '6') fail(`directed ${label}: the module picker at 9 s holds ${JSON.stringify(mid.sel)}; wanted 6, the module on screen (progressLoadRedraw's onModuleChange)`);
      const late = mid.asked.filter(a => a > T0 + 2000);
      if (asks && (late.length !== 1 || late[0] !== lateAt)) fail(`directed ${label}: the period question was ${late.length ? 'asked at ' + late.map(rel).join(', ') : 'never asked'}; the doc holds no period, so it is asked when the doc loads (${rel(lateAt)}; maybeShowPeriodPicker)`);
      if (!asks && late.length) fail(`directed ${label}: the period question was asked at ${late.map(rel).join(', ')}; the doc holds period ${START.period}, so it is never asked`);
    }
    for (const f of tab.faults) fail(`directed ${tag}: site code ${f} (R12)`);
  }
  /* L6 (the old KNOWN K-online-retry, fixed 2026-11-16 in shell.js's 'online' listener). The page opens offline (no
     SDK, no read); the student answers a question at 3 s; every save fails on the SDK; the Wi-Fi comes back WHILE the
     last automatic retry is loading the SDK. That retry still fails (it started offline) and says "Not saving"; the
     'online' listener must re-arm the save once it has settled, so the answer lands with no further action. Two
     passes: the first, offline throughout, finds when the last retry loads the SDK (the fake world is deterministic);
     the second brings the Wi-Fi back 100 ms into that load. */
  {
    const key = 'm7w1-b-sec1-2', text = 'answer after the last retry';
    const steps = [{ at: 3000, what: `answers ${key}`, code: `onResponseChange(${JSON.stringify(key)}, ${JSON.stringify(text)}, false)` }];
    const p1 = await directedRun('L6 pass 1 (offline throughout)', START, [{ phase: 'offline', until: T0 + 60000 }], steps, 40000);
    const giveUp = p1.tab.msgs.find(m => m.key === 'save.notSaving' && m.t > T0 + 3000);
    const lastLoad = giveUp && p1.tab.sdkLoads.filter(l => l.to <= giveUp.t).pop();
    out.checks += 2;
    if (!lastLoad) fail(`directed L6: setup — offline throughout, the saves never ran out of retries ("save.notSaving"); messages ${JSON.stringify(p1.tab.msgs.map(m => [rel(m.t), m.key]))}`);
    else {
      const back = lastLoad.from + 100;
      const { tab, stored } = await directedRun('L6 back online during the last retry', START, [{ phase: 'offline', until: back }], steps, back - T0 + 10000);
      const inLoad = tab.sdkLoads.some(l => l.from < back && l.to > back);
      const said = tab.msgs.find(m => m.key === 'save.notSaving' && m.t > back);
      if (!inLoad || !said) fail(`directed L6: setup — the Wi-Fi did not come back during the last retry's SDK load (in a load: ${inLoad}; "Not saving" after it: ${!!said})`);
      if (!stored || !stored.responses || stored.responses[key] !== text) fail(`directed L6 back online during the last retry: the answer made at 3 s is not stored 10 s after the Wi-Fi came back (stored ${JSON.stringify(stored && stored.responses && stored.responses[key])}); the 'online' re-save must wait for the save in flight and re-arm it`);
      for (const f of tab.faults) fail(`directed L6: site code ${f} (R12)`);
    }
  }
}
function actionCode(a){
  const j = JSON.stringify;
  switch (a.kind){
    case 'step': return `onCompleteChange(${j(a.key)}, ${a.on})`;
    case 'caStep': return `onCaStepChange(${j(a.key)}, ${a.on})`;
    case 'activity': return `onClassActivityChange(${j(a.key)}, ${a.on})`;
    case 'answer': return `onResponseChange(${j(a.key)}, ${j(a.text)}, false)`;
    case 'rep': return typeof a.best === 'number' ? `logPracticeRep(${j(a.key)}, { best: ${a.best} })` : `logPracticeRep(${j(a.key)})`;
    case 'dk': return `dkSaveBest(${j(a.key)}, ${a.n})`;
    case 'streak': return 'bumpPracticeStreak()';
    case 'path': return `caPickPath(${j(a.key)}, ${j(a.pick)})`;
    case 'skill': return `toggleSkill(${j(a.key)}, ${j(a.wid)}, ${j(a.which)})`;
    case 'rate': return `setSkillLevel(${j(a.key)}, 'mr6', ${j(a.level)})`;
    case 'period': return `periodPick(${j(a.value)})`;
    case 'pr': return `onResponseChange(${j(a.key)}, ${j(a.value)}, true); onResponsePRBlur(${j(a.key)})`;
  }
  throw new Error('no code for ' + a.kind);
}

/* ─────────────────────────── Start over / Delete: the reset cases (2026-11-14) ───────────────────────────
   The console's "Start this student over…" writes progressStartOver[uid] = T in config/class; "Delete this student's
   data…" deletes the doc and writes progressDeleted[uid] = T. The student's own page looks at them ONCE, at sign-in, and
   only when both sign-in reads succeeded (progressStartOverAtSignIn, app/save.js). Scripted cases, run in the same fake
   world as the random cases, each with the site's own sign-in sequence:
     S1 a Start over is applied at the next sign-in: the lesson fields gone; name, email, period, activities, exit
        checks, games, streak and practice minutes kept; startOverApplied = T; the notice says it once
     S2 applied once only: the next sign-in does nothing
     S3 NOT applied when the progress read fails (the next good sign-in applies it); the retried read (2026-11-16) sees the
        waiting Start over, applies nothing and stops
     S4 NOT applied when the settings read fails (no cached marker is used)
     S5 a marker for another student does nothing
     S8 a Delete marker, the student came back, and a sign-in whose progress read fails: nothing is cleared; the retried
        read then loads the doc they came back with (no Start over waits on it), and, as that doc holds no practice log,
        not the device's copy in its place (2026-11-25, see S14-S17)
     S13 (2026-11-17) a Delete marker, no doc, a sign-in whose progress read fails: the retried read loads nothing and stops
     S9 two Chromebooks sign in at the same moment: applied once (the transaction re-checks)
     S10 (R3-1) Start over, later Delete, the student returns as new and works: the next sign-in keeps that work
     S11 (R3-6) a new student (no doc, no marker) keeps this Chromebook's copies at sign-in
     S12 (R3-4) Delete, and the Chromebook holds only the legacy activity ticks: nothing old is uploaded
     S14-S17 (2026-11-25, sweep APP-CORE-2 / APP-CORE-4) a second Chromebook keeps its practiceLog:<uid> copy, and a
        doc the teacher emptied holds no practiceLog, so the copy must not be read back in its place (Jonathan: "ignore
        the old device copy"): S14 Start over applied on A, then a sign-in on B; S16 Delete, the record re-created on A
        with no rep, then a sign-in on B; S17 as S16 with B's sign-in read failing and its retry loading the record.
        Each: B starts with an empty log, the stored log holds only B's new rep, B's copy holds nothing old (read before
        B's rep as well as after: review R1-5).
        S15, the Start-over twin of S12: the legacy activity ticks adopted at that sign-in are kept (a Start over keeps
        activities). S18 (review R1-4) the other side: a record never reset that holds no practice log still reads the
        Chromebook's copy back (a doc that predates the field)
     S19-S21 (2026-11-26, sweep JOURNEY-3) the Module 4/5 marker on a record created after a Delete: S19 the app's save
        from a page open across the Delete, S20 a Song Journey page's, S21 a sign-in after the Delete; the next sign-in
        keeps Module 4 (Layer 4) as Module 4. S31 (2026-11-27, review R1-6) the same page's tool tap (the usage counts'
        toolOpens) re-creates it before any save, and a Journey page opened after that ticks Layer 4
     S22-S26 (2026-11-26) the per-Chromebook reset marker (gc-resetSeen:<uid>, app/save.js progressDeviceReset): S22 B's
        settings read fails at sign-in (nothing old shown or sent; the tab's next good read clears B), S23 every kind of
        copy a Delete removes goes from B before anything is sent (another student's and site-wide keys stay), S24 two
        tabs on B with the record still gone, the second one having read the copies before the first cleared them, S25 never
        reset, settings read failing (the copy is not used then and stays for the next sign-in), S26 a Start over
        removes only B's lesson copies. A case can make one tab's reads of one path fail or answer late for a while
        (world.failReads, in the fake's read)
     S27-S30 (2026-11-26, review reset-1): S27/S28 a never-reset student's practice log copy, set aside while the
        settings read failed, comes back at the tab's next read that works (before a rep / after one); S29/S30 a
        Chromebook that already cleared for the Delete / Start over keeps the copy made since
     ZJ1-ZJ2 a Song Journey page's practice-minutes hold (tabs/journey.js PM_HOST.localOk): no marker, a sign-out, a
        Delete while out, the read late or failed, a Start over only
     S6 a deleted student signs in again on the Chromebook holding their old copies: a new student, nothing old
        re-uploaded at sign-in
     S7 THE LIMIT, documented: a page left open writes its old copy back, after a Start over and after a Delete
     Z1, Z1c, Z3, Z5 (review R2): a Song Journey tick made offline, before a close, on slow or stalled Wi-Fi reaches
        the server (tabs/journey.js is main's, byte for byte)
   The teacher acts from outside the student's world (the marker into config/class, the doc removed). Every case also
   fails on any fault the site raised (R12). */
/* A Song Journey page (tabs/journey.js, unmodified) in the same fake world (review R1-2, 2026-11-14): its own vm
   context, the world's Firestore client on its device, a small DOM of five layers with an "I'm ready" box each (the
   shape tools/checks.mjs 1bw uses), the page's own load / pagehide listeners and its own auth callback. A tick is
   the page's readyChanged(box). A location.reload() it asks for is recorded (the page then counts as gone). */
const JOURNEY_SRC = (() => { try { return readFileSync(join(ROOT, 'tabs', 'journey.js'), 'utf8'); } catch { return null; } })();
function makeJourneyTab(world, name, device){
  const tab = { name, device, alive: true, hidden: false, net: [], lastLandAt: 0, stallQueued: 0, faults: [], unloading: false, dropUnload: false, journey: true };
  const parseSel = sel => /^(\w+)?((?:\.[\w-]+)*)(?::not\(\.([\w-]+)\))?(?:\[([\w-]+)(?:="([^"]*)")?\])?$/.exec(sel);
  const all = [];
  class El {
    constructor(tag, cls = [], attrs = {}){
      this.tagName = tag.toUpperCase(); this.children = []; this.parentNode = null; this._cls = new Set(cls); this.dataset = {}; this.attrs = {}; this.style = {};
      this.checked = false; this.hidden = false; this.textContent = ''; this._html = '';
      for (const [k, v] of Object.entries(attrs)) this.setAttribute(k, v);
      const cl = this._cls;
      this.classList = { add: c => cl.add(c), remove: c => cl.delete(c), contains: c => cl.has(c), toggle: (c, on) => { const v = on === undefined ? !cl.has(c) : !!on; if (v) cl.add(c); else cl.delete(c); return v; } };
      all.push(this);
    }
    get id(){ return this.attrs.id || ''; }
    setAttribute(k, v){ this.attrs[k] = String(v); if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = String(v); }
    getAttribute(k){ return k in this.attrs ? this.attrs[k] : null; }
    removeAttribute(k){ delete this.attrs[k]; }
    appendChild(c){ c.parentNode = this; this.children.push(c); return c; }
    insertBefore(c, ref){ c.parentNode = this; const i = ref ? this.children.indexOf(ref) : -1; if (i < 0) this.children.push(c); else this.children.splice(i, 0, c); return c; }
    removeChild(c){ this.children = this.children.filter(x => x !== c); }
    remove(){ if (this.parentNode) this.parentNode.removeChild(this); }
    get innerHTML(){ return this._html; } set innerHTML(v){ this._html = v; }
    get firstChild(){ return this.children[0] || null; }
    addEventListener(){} removeEventListener(){} scrollIntoView(){} getBoundingClientRect(){ return { width: 0, left: 0 }; }
    matches(sel){ const m = parseSel(sel); if (!m) return false; const [, tg, clsPart, notCls, attr, val] = m;
      if (tg && this.tagName !== tg.toUpperCase()) return false;
      for (const c of (clsPart || '').split('.').filter(Boolean)) if (!this._cls.has(c)) return false;
      if (notCls && this._cls.has(notCls)) return false;
      if (attr){ const v = this.getAttribute(attr); if (v === null || (val !== undefined && v !== val)) return false; }
      return true; }
    closest(sel){ let e = this; while (e && e.matches){ if (e.matches(sel)) return e; e = e.parentNode; } return null; }
    querySelectorAll(sel){ const out = []; const walk = e => { for (const c of e.children){ if (c.matches(sel)) out.push(c); walk(c); } }; walk(this); return out; }
    querySelector(sel){ return this.querySelectorAll(sel)[0] || null; }
  }
  const body = new El('body');
  body.appendChild(new El('span', ['prog-pill']));
  body.appendChild(new El('span', [], { id: 'save-msg' }));
  const boxes = {};
  for (let n = 1; n <= 5; n++){
    const sec = body.appendChild(new El('section', n === 1 ? ['layer'] : ['layer', 'closed'], { id: 'layer-' + n }));
    sec.appendChild(new El('button', ['layer-head'])); sec.appendChild(new El('span', ['layer-rate-chip']));
    const lb = sec.appendChild(new El('div', [], { id: 'layer-' + n + '-body' }));
    boxes[n] = lb.appendChild(new El('div', ['ready-row'], { 'data-layer': String(n) })).appendChild(new El('input', ['ready-box']));
  }
  const attached = e => { while (e){ if (e === body) return true; e = e.parentNode; } return false; };
  const document = { body, readyState: 'complete', documentElement: { clientWidth: 1366 }, head: new El('head'),
    createElement: t => new El(t), getElementById: id => all.find(e => e.id === id && attached(e)) || null,
    querySelectorAll: s => body.querySelectorAll(s), querySelector: s => body.querySelector(s), addEventListener(){},
    get hidden(){ return tab.hidden; } };
  const listeners = {};
  const db = makeClient(world, tab);
  let authCb = null;
  const auth = { currentUser: null, onAuthStateChanged(cb){ authCb = cb; return () => {}; } };
  const call = fn => { if (!tab.alive) return; try { const r = fn(); if (r && typeof r.then === 'function') r.then(null, e => tab.faults.push('unhandled rejection: ' + (e && e.message || e))); } catch (e){ tab.faults.push('threw: ' + (e && e.stack ? e.stack.split('\n').slice(0, 2).join(' | ') : e)); } };
  const win = { document, console: { log(){}, warn(){}, error(){}, info(){} },
    setTimeout: (fn, ms) => world.at(world.now + Math.max(0, Number(ms) || 0), () => call(fn), tab, 'timer'),
    clearTimeout: id => { if (id != null) world.cancel(id); },
    requestAnimationFrame: () => 0, cancelAnimationFrame(){},
    location: { hash: '', href: 'https://class.example.test/tabs/the-cure.html', reload(){ tab.reloaded = true; world.log(`${name} RELOADS (journey.js asked)`); } },
    history: { scrollRestoration: 'auto', replaceState(){}, length: 1 },
    scrollTo(){}, matchMedia: () => ({ matches: false, addEventListener(){} }), getComputedStyle: () => ({ paddingLeft: '0', paddingRight: '0' }),
    addEventListener: (ev, fn) => { (listeners[ev] = listeners[ev] || []).push(fn); }, removeEventListener(){},
    t: k => k, getLang: () => 'en', setLang(){}, applyI18n(){},
    firebase: { initializeApp(){}, auth: () => auth, firestore: Object.assign(() => db, { FieldValue: { delete: () => DELETE } }) },
    firebaseConfig: {}, TEACHER_EMAIL: 'teacher@example.test', SONG_ID: 'the-cure', navigator: { onLine: true, userAgent: 'save-loop' },
    localStorage: device.localStorage };
  win.window = win;
  vm.createContext(win);
  vm.runInContext(`(function(){ const D = Date, clock = __clock; function FakeDate(...a){ if (!new.target) return new D(clock()).toString(); return a.length ? new D(...a) : new D(clock()); } FakeDate.prototype = D.prototype; FakeDate.now = () => clock(); FakeDate.UTC = D.UTC; FakeDate.parse = D.parse; globalThis.Date = FakeDate; })();`, Object.assign(win, { __clock: () => world.now }));
  vm.runInContext(JOURNEY_SRC, win, { filename: 'tabs/journey.js', timeout: 10000 });
  tab.win = win;
  tab.boot = () => { for (const fn of (listeners.load || []).slice()) call(() => fn({})); auth.currentUser = { uid: USER.uid, email: USER.email, displayName: USER.displayName }; call(() => authCb && authCb(auth.currentUser)); };
  tab.tick = n => { if (!tab.alive || tab.reloaded) return; boxes[n].checked = !boxes[n].checked; call(() => win.readyChanged(boxes[n])); };
  /* Firebase signs this page out (null) or in again (2026-11-26, ZJ1): the page's own auth callback. */
  tab.auth = signedIn => { if (!tab.alive) return; auth.currentUser = signedIn ? { uid: USER.uid, email: USER.email, displayName: USER.displayName } : null; call(() => authCb && authCb(auth.currentUser)); };
  tab.close = () => { tab.unloading = true; for (const fn of (listeners.pagehide || []).slice()) call(() => fn({})); world.at(world.now, () => { tab.alive = false; world.killTimers(tab); }, null, 'script'); };
  return tab;
}
const MODULE_FIELDS = ['skills', 'responses', 'completed', 'lastModule', 'lastSet', 'songReady', 'songReadyAt', 'practiceLog'];
async function resetCases(){
  const out = [];
  const OLD = initialDoc(null, 'marked');
  const OLD_TICKS = Object.keys(OLD.completed);
  const NEW_TICK = 'm7w2-c-sec0-1';
  const mkStorage = () => ({ _d: {}, getItem(k){ return Object.prototype.hasOwnProperty.call(this._d, k) ? this._d[k] : null; }, setItem(k, v){ this._d[k] = String(v); }, removeItem(k){ delete this._d[k]; }, clear(){ this._d = {}; }, key(i){ return Object.keys(this._d)[i] ?? null; }, get length(){ return Object.keys(this._d).length; } });
  const BOOT = 'currentUser = __user; auth.currentUser = __user; (async () => { await loadProgress(); await loadClassConfig(); caAdoptLocalTicks(); await progressStartOverAtSignIn(); progressLoadRetryStart(); })().finally(() => __booted())';
  const scenario = async (id, what, script) => {
    beat('reset case ' + id);
    const world = new World(mix(BASE_SEED, 9000 + id.charCodeAt(1) * 7 + id.length));
    world.faults = []; CURRENT_WORLD = world;
    const tabs = [];
    const dev = (name, phases) => { const d = device(name, phases || []); d.localStorage = mkStorage(); return d; };
    const at = (ms, fn) => world.at(T0 + ms, fn, null, 'script');
    /* The site's own sign-in sequence (app/start.js): the two reads, then progressStartOverAtSignIn(). */
    const boot = (name, d, ms) => at(ms, () => {
      const tab = makeTab(world, name, d, { root: ROOT, seed: mix(BASE_SEED, name.charCodeAt(0)), sdkMs: 150 });
      tabs.push(tab); world.log(`${name} opens on ${d.name}; signs in`);
      tab.ctx.__booted = () => { tab.booted = true; tab.failedAtBoot = tab.run('progressLoadFailed'); tab.notice = tab.run('progressResetNotice'); tab.run("document.getElementById('app').style.display = 'block'"); };
      siteCall(tab, BOOT);
    });
    const tab = name => tabs.filter(t => t.name === name).pop();
    const act = (name, ms, code) => at(ms, () => { const t = tab(name); if (t && t.alive && !t.hidden) siteCall(t, code); });
    const vis = (name, ms, hidden) => at(ms, () => {
      const t = tab(name); if (!t || !t.alive) return;
      t.hidden = hidden;
      for (const fn of (t.docL.visibilitychange || []).slice()) callSite(t, () => fn({ type: 'visibilitychange' }));
    });
    const kill = (name, ms) => at(ms, () => { const t = tab(name); if (t){ t.alive = false; world.killTimers(t); } });
    /* The console's writes, landing at ms: the marker in config/class, and for a Delete the doc gone. */
    const teacher = (ms, kind, uid = USER.uid) => at(ms, () => {
      const cfg = world.docs.get('config/class') || { data: {}, version: 0 };
      const field = kind === 'del' ? 'progressDeleted' : 'progressStartOver';
      cfg.data[field] = Object.assign({}, cfg.data[field], { [uid]: world.now });
      cfg.version++; world.docs.set('config/class', cfg);
      if (kind === 'del' && uid === USER.uid) world.docs.delete('progress/' + USER.uid);
      world.marker = world.now;
      world.log(`TEACHER: ${kind === 'del' ? 'Delete' : 'Start over'} for ${uid} (marker ${world.now})`);
    });
    const jboot = (name, d, ms) => at(ms, () => { const t = makeJourneyTab(world, name, d); tabs.push(t); world.log(`${name} (a Journey page) opens on ${d.name}`); t.boot(); });
    const jtick = (name, ms, n) => at(ms, () => { const t = tab(name); if (t && t.alive) t.tick(n); });
    const jclose = (name, ms) => at(ms, () => { const t = tab(name); if (t && t.alive) t.close(); });
    const ctx = { world, dev, boot, act, vis, kill, teacher, tab, at, tabs, jboot, jtick, jclose };
    const plan = script(ctx);
    await world.runUntil(T0 + plan.endMs, () => beat(`reset case ${id} at ${rel(world.now)}`));
    for (const t of tabs) t.alive = false;
    await world.drain();
    CURRENT_WORLD = null;
    const d = world.docs.get('progress/' + USER.uid);
    const doc = d ? clone(d.data) : null;
    const checks = plan.check(doc, world, tabs);
    const faults = [...world.faults, ...tabs.flatMap(t => t.faults.map(f => t.name + ': ' + f))];
    if (faults.length) checks.push(['no fault raised (R12)', false, faults.slice(0, 2).join(' | ')]);
    const bad = checks.filter(c => !c[1]);
    out.push({ id, what, n: checks.length, bad });
    console.log(`${bad.length ? '✗' : '✓'} ${id} ${what}: ${checks.length - bad.length} of ${checks.length} hold`);
    for (const c of bad) console.log(`    ✗ ${c[0]}${c[2] ? ' — ' + c[2] : ''}`);
    if (VERBOSE || bad.length){ console.log('    stored doc: ' + JSON.stringify(doc)); if (VERBOSE) for (const l of world.trace) console.log('      ' + l); }
  };
  const seed = (world, data) => world.docs.set('progress/' + USER.uid, { data: clone(data), version: 1 });
  const lessonsEmpty = doc => !!doc && MODULE_FIELDS.every(f => !(f in doc));
  const kept = doc => !!doc && doc.name === USER.displayName && doc.email === USER.email && doc.period === OLD.period
    && canon(doc.classActivities) === canon(OLD.classActivities) && canon(doc.caSteps) === canon(OLD.caSteps)
    && canon(doc.exitChecks) === canon(OLD.exitChecks) && canon(doc.games) === canon(OLD.games) && canon(doc.streak) === canon(OLD.streak);
  const applies = w => w.landed.filter(l => l.tx && l.data && 'startOverApplied' in l.data).length;
  const jR = doc => (doc && doc.songReady && doc.songReady['the-cure']) || {};
  const minutesOf = w => [...w.docs.keys()].filter(k => k.startsWith('minutes/'));

  await scenario('S1', 'a Start over is applied at the next sign-in', c => {
    seed(c.world, OLD);
    c.world.docs.set(`minutes/${USER.uid}/days/2026-11-10`, { data: { seconds: 300 }, version: 1 });
    const A = c.dev('A');
    A.localStorage.setItem('practiceLog:' + USER.uid, JSON.stringify(OLD.practiceLog));   // this Chromebook's copy of the old log
    c.teacher(100, 'over');
    c.boot('A', A, 1000);
    c.at(4000, () => { c.tab('A').s1 = c.tab('A').run('JSON.stringify(practiceLog)'); });
    return { endMs: 10000, check: (doc, w, tabs) => [
      ['the lesson fields are empty', lessonsEmpty(doc), JSON.stringify(doc)],
      ['name, email, period, In-Class Activities, activity steps, exit checks, games and streak are kept', kept(doc)],
      ['startOverApplied is the marker', doc && doc.startOverApplied === w.marker, String(doc && doc.startOverApplied)],
      ['practice minutes are untouched', minutesOf(w).length === 1],
      ['one transaction applied it', applies(w) === 1],
      ['the page says it once ("over")', tabs[0].notice === 'over'],
      ["the page's practice log is empty (the device's old copy is not read back)", tabs[0].s1 === '{}', tabs[0].s1] ] };
  });
  await scenario('S2', 'applied once only: the next sign-in does nothing', c => {
    seed(c.world, OLD);
    const A = c.dev('A');
    c.teacher(100, 'over');
    c.boot('A', A, 1000);
    c.act('A', 4000, `onCompleteChange(${JSON.stringify(NEW_TICK)}, true)`);
    c.vis('A', 5000, true); c.kill('A', 6000);
    c.boot('B', A, 8000);
    return { endMs: 15000, check: (doc, w, tabs) => [
      ['the tick made after the start over is kept', !!(doc && doc.completed && doc.completed[NEW_TICK]), JSON.stringify(doc && doc.completed)],
      ['one transaction in all (the second sign-in applied nothing)', applies(w) === 1],
      ['the second page says nothing', !tabs.find(t => t.name === 'B').notice],
      ['the second sign-in read the doc once (no second look at the marker)', w.gets.filter(g => g.tab === 'B' && g.path === 'progress/' + USER.uid).length === 1, String(w.gets.filter(g => g.tab === 'B' && g.path === 'progress/' + USER.uid).length)] ] };
  });
  await scenario('S3', 'NOT applied when the progress read fails; applied at the next good sign-in', c => {
    seed(c.world, OLD);
    const A = c.dev('A', [{ phase: 'up', until: T0 + 1100 }, { phase: 'refused', until: T0 + 1300 }]);
    c.teacher(100, 'over');
    c.boot('A', A, 1100);                                    // its progress read is refused; the settings read later succeeds
    c.at(5000, () => { c.tab('A').s3 = { failed: c.tab('A').run('progressLoadFailed'), ok: c.tab('A').run('progressMarkers.ok'), doc: clone(c.world.docs.get('progress/' + USER.uid).data), retrying: c.tab('A').run('_loadRetry !== null'), reads: c.world.gets.filter(g => g.tab === 'A' && g.path === 'progress/' + USER.uid).map(g => g.ok) }; });
    c.kill('A', 6000);
    c.boot('B', c.dev('B'), 8000);
    return { endMs: 15000, check: (doc, w, tabs) => {
      const s3 = tabs.find(t => t.name === 'A').s3 || {};
      return [
        ['the first sign-in\'s progress read failed (its settings read succeeded)', s3.failed === true && s3.ok === true],
        ['…and it did nothing: the doc was untouched then', canon(s3.doc) === canon(OLD), JSON.stringify(s3.doc)],
        /* The retry (app/save.js progressLoadRetryNow) read the doc again and found the Start over waiting: it left the
           load to the next sign-in and stopped (old lesson work loaded here would be saved back over the Start over). */
        ['…its retry read the doc, saw the waiting Start over, did not apply it, and stopped', s3.failed === true && s3.retrying === false && canon(s3.reads) === canon([false, true]), JSON.stringify(s3)],
        ['the next good sign-in applied it', lessonsEmpty(doc) && doc.startOverApplied === w.marker && applies(w) === 1] ];
    } };
  });
  await scenario('S4', 'NOT applied when the settings read fails (no cached marker is used)', c => {
    seed(c.world, OLD);
    const A = c.dev('A', [{ phase: 'up', until: T0 + 1400 }, { phase: 'offline', until: T0 + 4000 }]);
    c.teacher(100, 'over');
    c.boot('A', A, 1000);                                    // the progress read lands, the settings read fails (offline)
    c.at(6000, () => { c.tab('A').s4 = { loadFailed: c.tab('A').run('progressLoadFailed'), ok: c.tab('A').run('progressMarkers.ok') }; });
    return { endMs: 15000, check: (doc, w, tabs) => {
      const s4 = tabs[0].s4 || {};
      return [
        ['the progress read landed and the settings read failed', s4.loadFailed === false && s4.ok === false, JSON.stringify(s4)],
        ['nothing was applied: the doc is as it was', canon(doc) === canon(OLD), JSON.stringify(doc)] ];
    } };
  });
  await scenario('S5', 'a marker for ANOTHER student does nothing', c => {
    seed(c.world, OLD);
    const A = c.dev('A');
    c.teacher(100, 'over', 'uid-someone-else');
    c.teacher(200, 'del', 'uid-another-one');
    c.boot('A', A, 1000);
    c.act('A', 4000, `onCompleteChange(${JSON.stringify(NEW_TICK)}, true)`);
    c.vis('A', 6000, true);
    return { endMs: 12000, check: (doc, w, tabs) => {
      const want = clone(OLD); want.completed[NEW_TICK] = true;
      return [
        ['every stored value kept, the new tick added', canon(doc) === canon(want), JSON.stringify(doc)],
        ['no transaction applied anything', applies(w) === 0],
        ['the page says nothing', !tabs[0].notice] ];
    } };
  });
  await scenario('S6', 'a deleted student signs in again on the Chromebook holding their old copies: a new student', c => {
    seed(c.world, OLD);
    const A = c.dev('A');
    c.boot('A', A, 0);
    c.act('A', 2500, "logPracticeRep('m6w1-s1')");                                   // a local practice-log copy on the device
    c.at(3500, () => { c.tab('A').ctx.localStorage.setItem('caStepsToday:' + USER.uid, JSON.stringify({ done: { 'ca-20:c1': true } })); });
    c.vis('A', 4000, true); c.kill('A', 4100);
    c.teacher(6000, 'del');
    c.boot('A2', A, 9000);
    c.act('A2', 13000, `onCompleteChange(${JSON.stringify(NEW_TICK)}, true)`);
    c.vis('A2', 16000, true);
    return { endMs: 25000, check: (doc, w, tabs) => {
      const ls = tabs.find(t => t.name === 'A2').ctx.localStorage;
      return [
        ['the doc their first save made holds only the new tick', !!doc && Object.keys(doc.completed || {}).join() === NEW_TICK, JSON.stringify(doc && doc.completed)],
        ['nothing old re-uploaded: no practice log, answers, ratings, activity ticks, streak, games', !!doc && !doc.practiceLog && !doc.responses && !doc.skills && !doc.caSteps && !doc.classActivities && !doc.streak && !doc.games && !doc.exitChecks, JSON.stringify(doc)],
        ['the device copies are cleared', ls.getItem('practiceLog:' + USER.uid) === null || ls.getItem('practiceLog:' + USER.uid) === '{}', String(ls.getItem('practiceLog:' + USER.uid))],
        ['no write landed before the student acted (sign-in uploads nothing)', !w.landed.some(l => l.tab === 'A2' && l.at < T0 + 13000 && !l.tx)],
        ['the page says it once ("del")', tabs.find(t => t.name === 'A2').notice === 'del'] ];
    } };
  });
  await scenario('S8', 'a Delete marker, the student came back, and this sign-in\'s progress read fails: nothing is cleared', c => {
    seed(c.world, OLD);
    const A = c.dev('A', [{ phase: 'up', until: T0 + 3100 }, { phase: 'refused', until: T0 + 3300 }]);
    c.teacher(100, 'del');
    c.at(1000, () => { const back = { name: USER.displayName, email: USER.email, migrations: { swap45: true }, completed: { [NEW_TICK]: true } }; seed(c.world, back); });
    A.localStorage.setItem('practiceLog:' + USER.uid, JSON.stringify({ 'm7w1-s1': { reps: 2 } }));   // made since coming back
    /* The student came back on THIS Chromebook, so it applied the Delete then (2026-11-26: gc-resetSeen, app/save.js
       progressDeviceReset); a Chromebook that never did clears its copies at once, even with this read failing (S22-S24). */
    A.localStorage.setItem('gc-resetSeen:' + USER.uid, String(T0 + 100));
    c.boot('A', A, 3100);
    /* Between the end of the sign-in (4.45 s at the latest) and the first retry (2 s after it). */
    c.at(5000, () => { c.tab('A').s8 = { failed: c.tab('A').run('progressLoadFailed'), copy: A.localStorage.getItem('practiceLog:' + USER.uid) }; });
    return { endMs: 10000, check: (doc, w, tabs) => {
      const s8 = tabs[0].s8 || {};
      return [
        ['the progress read failed and the settings read succeeded', tabs[0].failedAtBoot === true && tabs[0].run('progressMarkers.ok') === true],
        ['the failed sign-in cleared nothing: the device copy made since coming back is still there before the retry', s8.failed === true && /m7w1-s1/.test(String(s8.copy)), JSON.stringify(s8)],
        /* No Start over waits on a doc that exists (the sign-in would do nothing either): the retry applies it. */
        ['the retried read then loaded the doc the student came back with', tabs[0].run('progressLoadFailed') === false && tabs[0].run('completed[' + JSON.stringify(NEW_TICK) + ']') === true],
        /* 2026-11-25 (sweep APP-CORE-2): a record re-created after a Delete that holds no practice log never takes an OLD
           copy in its place. Since 2026-11-26 (review reset-1 R1-3) the per-Chromebook marker tells them apart: this
           Chromebook had already cleared for the Delete (gc-resetSeen), so its copy is the student's work since coming
           back, whose save never landed, and the late load reads it back (S29, S30: the same with both reads working). */
        ["…and, this Chromebook having cleared for the Delete already, read back the copy made since coming back", tabs[0].run('JSON.stringify(practiceLog)') === JSON.stringify({ 'm7w1-s1': { reps: 2 } }), tabs[0].run('JSON.stringify(practiceLog)')],
        ['the doc is untouched', !!doc && doc.completed && doc.completed[NEW_TICK] === true && !w.landed.some(l => l.tx)] ];
    } };
  });
  /* S13 (2026-11-17, review of fix/load-retry R1-2) A Delete marker and NO doc, and this sign-in's progress read
     fails: the retried read finds no doc with the Delete waiting (progressResetWaiting): it must not load the empty
     "new student" state here (only a sign-in runs the Delete's device clean-up, progressStartOverAtSignIn), so the
     retry stops and the session keeps the failed-read rules. */
  await scenario('S13', 'a Delete marker, no doc, and this sign-in\'s progress read fails: the retry stops and loads nothing', c => {
    seed(c.world, OLD);
    const A = c.dev('A', [{ phase: 'up', until: T0 + 3100 }, { phase: 'refused', until: T0 + 3300 }]);
    c.teacher(100, 'del');
    c.boot('A', A, 3100);
    c.at(9000, () => { c.tab('A').s13 = { failed: c.tab('A').run('progressLoadFailed'), retrying: c.tab('A').run('_loadRetry !== null'), reads: c.world.gets.filter(g => g.tab === 'A' && g.path === 'progress/' + USER.uid).map(g => g.ok && (g.data ? 'doc' : 'none')) }; });
    return { endMs: 10000, check: (doc, w, tabs) => {
      const s13 = tabs[0].s13 || {};
      return [
        ['the progress read failed and the settings read succeeded', tabs[0].failedAtBoot === true && tabs[0].run('progressMarkers.ok') === true],
        ['the retried read found no doc, loaded nothing and stopped', s13.failed === true && s13.retrying === false && canon(s13.reads) === canon([false, 'none']), JSON.stringify(s13)],
        ['no doc was written', !doc] ];
    } };
  });
  await scenario('S9', 'two Chromebooks sign in at the same moment: the Start over is applied once', c => {
    seed(c.world, OLD);
    const A = c.dev('A'), B = c.dev('B');
    c.teacher(100, 'over');
    c.boot('A', A, 1000); c.boot('B', B, 1000);
    c.act('A', 6000, `onCompleteChange(${JSON.stringify(NEW_TICK)}, true)`);
    c.vis('A', 8000, true);
    return { endMs: 15000, check: (doc, w) => [
      ['one transaction applied it', applies(w) === 1, String(applies(w))],
      ['the lesson fields are empty but for the new tick', !!doc && Object.keys(doc.completed || {}).join() === NEW_TICK && !doc.responses && !doc.skills, JSON.stringify(doc)] ] };
  });
  /* Review R3 (2026-11-14). */
  await scenario('S10', 'Start over, later Delete; the student returns as new and works; the next sign-in keeps that work (R3-1)', c => {
    seed(c.world, OLD);
    const A = c.dev('A');
    c.teacher(100, 'over');
    c.teacher(500, 'del');                                                           // later: doc gone, progressDeleted > progressStartOver
    c.boot('A', A, 1000);                                                            // a new student
    c.act('A', 4000, `onCompleteChange(${JSON.stringify(NEW_TICK)}, true)`);
    c.vis('A', 5000, true); c.kill('A', 6000);
    c.boot('B', A, 8000);                                                            // day 2
    return { endMs: 15000, check: (doc, w, tabs) => [
      ['the new tick is still there', !!(doc && doc.completed && doc.completed[NEW_TICK]), JSON.stringify(doc)],
      ['no start-over transaction ran', applies(w) === 0, String(applies(w))],
      ['day 2 says nothing', !tabs.find(t => t.name === 'B').notice, String(tabs.find(t => t.name === 'B').notice)] ] };
  });
  await scenario('S11', 'a new student (no doc, no marker) keeps this Chromebook\'s copies at sign-in (R3-6)', c => {
    const A = c.dev('A');
    A.localStorage.setItem('practiceLog:' + USER.uid, JSON.stringify({ 'm1w1-s1': { reps: 3 } }));
    c.teacher(100, 'del', 'uid-someone-else');                                      // the class settings exist (both sign-in reads succeed)
    c.boot('A', A, 1000);
    return { endMs: 6000, check: (doc, w, tabs) => [
      ['both sign-in reads succeeded', tabs[0].run('progressMarkers.ok') === true && tabs[0].run('progressLoadFailed') === false],
      ['the device copy is kept', A.localStorage.getItem('practiceLog:' + USER.uid) !== null],
      ['the page says nothing', !tabs[0].notice] ] };
  });
  await scenario('S12', 'Delete; the Chromebook holds ONLY the legacy activity ticks; nothing old is uploaded (R3-4)', c => {
    seed(c.world, OLD);
    const A = c.dev('A');
    A.localStorage.setItem('caStepsToday:' + USER.uid, JSON.stringify({ done: { 'ca-20:c1': true } }));
    c.teacher(500, 'del');
    c.boot('A', A, 1000);
    c.act('A', 5000, `onCompleteChange(${JSON.stringify(NEW_TICK)}, true)`);
    c.vis('A', 7000, true);
    return { endMs: 12000, check: (doc, w, tabs) => [
      ['no old activity tick in the new record', !!doc && !(doc.caSteps && doc.caSteps['ca-20:c1']), JSON.stringify(doc)],
      ['the page says it once ("del")', tabs[0].notice === 'del', String(tabs[0].notice)] ] };
  });
  /* S14-S17 (2026-11-25, sweep APP-CORE-2 / APP-CORE-4, LOOPS E3). A Start over or a Delete reaches the ONE Chromebook
     the student signs in on next; another Chromebook still holds its practiceLog:<uid> copy. A doc the teacher emptied
     holds no practiceLog, so that copy must not be read back as "a doc that predates the field" (Jonathan, 2026-11-25:
     "ignore the old device copy"). */
  const oldLogOn = d => d.localStorage.setItem('practiceLog:' + USER.uid, JSON.stringify(OLD.practiceLog));
  const noOldIn = v => { let m = {}; try { m = JSON.parse(v || '{}') || {}; } catch {} return !Object.keys(m).some(k => k in OLD.practiceLog); };
  const noOldLog = ls => noOldIn(ls.getItem('practiceLog:' + USER.uid));
  /* The device copy read in the same moment as the page's log, BEFORE B's rep: the rep rewrites the copy from memory, so
     a check made only at the end cannot see whether the sign-in's own drop cleared it (review R1-5, 2026-11-25). */
  const copyNow = d => d.localStorage.getItem('practiceLog:' + USER.uid);
  const NEW_REP = 'm7w1-s1';
  const onlyNewRep = doc => !!doc && canon(Object.keys(doc.practiceLog || {})) === canon([NEW_REP]) && doc.practiceLog[NEW_REP].reps === 1;
  await scenario('S14', 'Start over applied on Chromebook A; a sign-in on B, which still holds the old practice log: nothing old returns', c => {
    seed(c.world, OLD);
    const A = c.dev('A'), B = c.dev('B');
    oldLogOn(B);                                                                     // B's copy from before the Start over
    c.teacher(100, 'over');
    c.boot('A', A, 1000);                                                            // applies it, clears A's copies
    c.vis('A', 3000, true); c.kill('A', 3100);
    c.boot('B', B, 5000);                                                            // the doc has startOverApplied and no practiceLog
    c.at(8000, () => { c.tab('B').s14 = c.tab('B').run('JSON.stringify(practiceLog)'); c.tab('B').s14copy = copyNow(B); });
    c.act('B', 9000, `logPracticeRep(${JSON.stringify(NEW_REP)})`);
    c.vis('B', 11000, true);
    return { endMs: 16000, check: (doc, w, tabs) => {
      const b = tabs.find(t => t.name === 'B');
      return [
        ['applied once, on A; B says nothing', applies(w) === 1 && tabs.find(t => t.name === 'A').notice === 'over' && !b.notice, String(applies(w))],
        ["B's page starts with an empty practice log (its device copy is not read back)", b.s14 === '{}', b.s14],
        ['the stored practice log holds only the rep made on B after the Start over', onlyNewRep(doc), JSON.stringify(doc && doc.practiceLog)],
        ['the doc stays started over (startOverApplied is the marker, no lesson field but the new rep)', !!doc && doc.startOverApplied === w.marker && MODULE_FIELDS.every(f => f === 'practiceLog' || !(f in doc)), JSON.stringify(doc)],
        ["B's device copy holds nothing old once B is signed in, before its rep", b.s14copy !== undefined && noOldIn(b.s14copy), String(b.s14copy)],
        ["B's device copy holds nothing old", noOldLog(B.localStorage), String(B.localStorage.getItem('practiceLog:' + USER.uid))] ];
    } };
  });
  await scenario('S15', 'Start over; the Chromebook holds the legacy activity ticks: they are kept (the Start-over twin of S12)', c => {
    seed(c.world, OLD);
    const A = c.dev('A');
    A.localStorage.setItem('caStepsToday:' + USER.uid, JSON.stringify({ done: { 'ca-20:c1': true } }));
    c.teacher(500, 'over');
    c.boot('A', A, 1000);
    return { endMs: 10000, check: (doc, w, tabs) => [
      ['the lesson fields are empty', lessonsEmpty(doc), JSON.stringify(doc)],
      ['the legacy tick is in the record beside the activity ticks it had (a Start over keeps activities)', !!doc && !!doc.caSteps && doc.caSteps['ca-20:c1'] === true && Object.keys(OLD.caSteps).every(k => doc.caSteps[k] === true), JSON.stringify(doc && doc.caSteps)],
      ['the page holds it too', tabs[0].run("caStepDone['ca-20:c1']") === true],
      ['the device key is gone (adopted once)', A.localStorage.getItem('caStepsToday:' + USER.uid) === null],
      ['the page says it once ("over")', tabs[0].notice === 'over', String(tabs[0].notice)] ] };
  });
  await scenario('S16', 'Delete; the student comes back on A (no rep); a sign-in on B, which still holds the old practice log: nothing old returns', c => {
    seed(c.world, OLD);
    const A = c.dev('A'), B = c.dev('B');
    oldLogOn(B);
    c.teacher(100, 'del');
    c.boot('A', A, 1000);
    c.act('A', 4000, `onCompleteChange(${JSON.stringify(NEW_TICK)}, true)`);         // re-creates the record, with no practice log
    c.vis('A', 6000, true); c.kill('A', 6100);
    c.boot('B', B, 8000);
    c.at(11000, () => { c.tab('B').s16 = c.tab('B').run('JSON.stringify(practiceLog)'); c.tab('B').s16copy = copyNow(B); });
    c.act('B', 12000, `logPracticeRep(${JSON.stringify(NEW_REP)})`);
    c.vis('B', 14000, true);
    /* Then a third Chromebook, also holding the old copy, once the record HAS a practice log: the record's is shown. */
    const C = c.dev('C'); oldLogOn(C);
    c.boot('C', C, 16000);
    c.at(19000, () => { c.tab('C').s16 = c.tab('C').run('JSON.stringify(practiceLog)'); });
    return { endMs: 24000, check: (doc, w, tabs) => {
      const b = tabs.find(t => t.name === 'B'), cc = tabs.find(t => t.name === 'C');
      return [
        ['the record A re-created holds its new tick', !!doc && Object.keys(doc.completed || {}).join() === NEW_TICK, JSON.stringify(doc && doc.completed)],
        ["B's page starts with an empty practice log (its device copy is not read back)", b.s16 === '{}', b.s16],
        ['the stored practice log holds only the rep made on B', onlyNewRep(doc), JSON.stringify(doc && doc.practiceLog)],
        ['nothing else old came back (answers, ratings, activities, exit checks)', !!doc && !doc.responses && !doc.skills && !doc.caSteps && !doc.classActivities && !doc.exitChecks, JSON.stringify(doc)],
        ["B's device copy holds nothing old once B is signed in, before its rep", b.s16copy !== undefined && noOldIn(b.s16copy), String(b.s16copy)],
        ["B's device copy holds nothing old", noOldLog(B.localStorage), String(B.localStorage.getItem('practiceLog:' + USER.uid))],
        ["C, signing in once the record has a practice log, shows the record's (B's rep), not its old copy and not nothing", !!doc && cc.s16 === JSON.stringify(doc.practiceLog), String(cc.s16)] ];
    } };
  });
  /* The late load (progressLoadRetryNow) applies the doc through the same code as the sign-in, but after the class
     settings were read: the Delete marker is known there. */
  await scenario('S17', 'Delete; the student comes back on A; B\'s sign-in read fails and its retry loads the record: B\'s old practice log is dropped', c => {
    seed(c.world, OLD);
    const A = c.dev('A'), B = c.dev('B', [{ phase: 'up', until: T0 + 8000 }, { phase: 'refused', until: T0 + 8200 }]);
    oldLogOn(B);
    c.teacher(100, 'del');
    c.boot('A', A, 1000);
    c.act('A', 4000, `onCompleteChange(${JSON.stringify(NEW_TICK)}, true)`);
    c.vis('A', 6000, true); c.kill('A', 6100);
    c.boot('B', B, 8000);                                                            // its progress read is refused; the settings read succeeds
    c.at(16000, () => { const t = c.tab('B'); t.s17 = { failed: t.run('progressLoadFailed'), retrying: t.run('_loadRetry !== null'), log: t.run('JSON.stringify(practiceLog)'), tick: t.run('completed[' + JSON.stringify(NEW_TICK) + '] === true'), copy: copyNow(B) }; });
    c.act('B', 17000, `logPracticeRep(${JSON.stringify(NEW_REP)})`);
    c.vis('B', 19000, true);
    return { endMs: 25000, check: (doc, w, tabs) => {
      const b = tabs.find(t => t.name === 'B'), s17 = b.s17 || {};
      return [
        ["B's sign-in read failed and its settings read succeeded", b.failedAtBoot === true && b.run('progressMarkers.ok') === true],
        ['the retry loaded the record (A\'s tick on screen, no retry left)', s17.failed === false && s17.retrying === false && s17.tick === true, JSON.stringify(s17)],
        ["B's practice log is empty after the late load", s17.log === '{}', s17.log],
        ["B's device copy holds nothing old after the late load, before its rep", s17.copy !== undefined && noOldIn(s17.copy), String(s17.copy)],
        ['the stored practice log holds only the rep made on B', onlyNewRep(doc), JSON.stringify(doc && doc.practiceLog)],
        ["B's device copy holds nothing old", noOldLog(B.localStorage), String(B.localStorage.getItem('practiceLog:' + USER.uid))] ];
    } };
  });
  /* S18 (2026-11-25, review R1-4): the other side of S14-S17. A record never reset (no startOverApplied, no marker
     for this student) that holds no practice log predates the field: this Chromebook's copy is still read back, and the
     next rep saves it whole (progressApplyDoc's fallback). */
  await scenario('S18', 'a record never reset that holds no practice log (it predates the field): this Chromebook\'s copy is still read back', c => {
    const noLog = clone(OLD); delete noLog.practiceLog;
    seed(c.world, noLog);
    const A = c.dev('A');
    oldLogOn(A);
    c.teacher(100, 'del', 'uid-someone-else');                                      // the class settings exist, with nothing for this student
    c.boot('A', A, 1000);
    c.at(4000, () => { c.tab('A').s18 = c.tab('A').run('JSON.stringify(practiceLog)'); });
    c.act('A', 5000, `logPracticeRep(${JSON.stringify(NEW_REP)})`);
    c.vis('A', 7000, true);
    return { endMs: 12000, check: (doc, w, tabs) => {
      const keys = o => Object.keys(o || {}).sort().join();
      return [
        ['both sign-in reads succeeded; the record was never reset', tabs[0].run('progressMarkers.ok') === true && tabs[0].run('progressLoadFailed') === false && tabs[0].run('progressStartOverApplied') === 0 && tabs[0].run('progressMarkers.del') === 0],
        ["the page shows this Chromebook's copy", tabs[0].s18 === JSON.stringify(OLD.practiceLog), String(tabs[0].s18)],
        ['the next rep saved the copy whole with the new rep', !!doc && keys(doc.practiceLog) === keys(Object.assign({ [NEW_REP]: 1 }, OLD.practiceLog)) && canon(doc.practiceLog['m6w1-s1']) === canon(OLD.practiceLog['m6w1-s1']), JSON.stringify(doc && doc.practiceLog)],
        ['the page says nothing', !tabs[0].notice, String(tabs[0].notice)] ];
    } };
  });
  /* S19-S21 (2026-11-26, sweep JOURNEY-3): the Module 4/5 marker on a record created after a Delete. A record with no
     migrations.swap45 is read as OLD-numbered (app/save.js swap45OnLoad), so one that today's code creates must carry
     it, or the next sign-in swaps its Module 4/5 keys (Layers 4/5) the wrong way. S19 the app's save from a page left
     open across the Delete (the stated limit re-creates the record: here only its numbering is judged); S20 a Song
     Journey page's; S21 a sign-in after the Delete (the record is born marked through swap45Commit; passes on main
     too, kept as the guard of the order the lead named). */
  const M4 = 'm4w1-b-sec0-0', M4NEW = 'm4w2-b-sec1-0';
  const with4 = () => { const d = clone(OLD); d.completed[M4] = true; d.songReady = { 'the-cure': { 4: true } }; return d; };
  const no5 = o => !Object.keys(o || {}).some(k => /^m5w/.test(k));
  await scenario('S19', 'Module 4/5: a page open across a Delete re-creates the record; it is marked, and the next sign-in keeps Module 4 as Module 4', c => {
    seed(c.world, with4());
    const A = c.dev('A'), B = c.dev('B');
    c.boot('A', A, 0);
    c.teacher(3000, 'del');
    c.act('A', 5000, `onCompleteChange(${JSON.stringify(M4NEW)}, true)`);
    c.vis('A', 7000, true);
    c.at(9000, () => { c.world.s19m = clone(((c.world.docs.get('progress/' + USER.uid) || {}).data || {}).migrations || null); });
    c.boot('B', B, 10000);
    c.at(14000, () => { c.tab('B').s19 = c.tab('B').run(`JSON.stringify([completed[${JSON.stringify(M4)}] === true, completed[${JSON.stringify(M4NEW)}] === true, Object.keys(completed).some(k => /^m5w/.test(k))])`); });
    return { endMs: 20000, check: (doc, w, tabs) => [
      ['the record the open page re-created carries migrations.swap45 (read before the next sign-in)', !!w.s19m && w.s19m.swap45 === true, JSON.stringify(w.s19m)],
      ['the stored ticks are still Module 4 (no m5w key)', !!doc && !!doc.completed && doc.completed[M4] === true && doc.completed[M4NEW] === true && no5(doc.completed), JSON.stringify(doc && doc.completed)],
      ["…and B's page shows them as Module 4", tabs.find(t => t.name === 'B').s19 === '[true,true,false]', String(tabs.find(t => t.name === 'B').s19)] ] };
  });
  await scenario('S20', 'Module 4/5: a Song Journey page open across a Delete re-creates the record; it is marked, and the next sign-in keeps Layer 4 as Layer 4', c => {
    seed(c.world, with4());
    const J = c.dev('J'), B = c.dev('B');
    c.jboot('J', J, 0);
    c.teacher(3000, 'del');
    c.jtick('J', 5000, 2);
    c.at(9000, () => { c.world.s20m = clone(((c.world.docs.get('progress/' + USER.uid) || {}).data || {}).migrations || null); });
    c.boot('B', B, 10000);
    return { endMs: 20000, check: (doc, w) => [
      ['the record the Journey page re-created carries migrations.swap45 (read before the next sign-in)', !!w.s20m && w.s20m.swap45 === true, JSON.stringify(w.s20m)],
      ['Layer 4 is still Layer 4 after the next sign-in (and Layer 2 ticked)', jR(doc)[4] === true && jR(doc)[5] !== true && jR(doc)[2] === true, JSON.stringify(doc && doc.songReady)] ] };
  });
  await scenario('S21', 'Module 4/5: Delete, sign in, work, sign in again: the record is born marked and the keys stay as they were', c => {
    seed(c.world, with4());
    const A = c.dev('A');
    c.teacher(100, 'del');
    c.boot('A', A, 1000);
    c.act('A', 4000, `onCompleteChange(${JSON.stringify(M4NEW)}, true)`);
    c.vis('A', 6000, true); c.kill('A', 6100);
    c.boot('A2', A, 8000);
    c.at(12000, () => { c.tab('A2').s21 = c.tab('A2').run(`JSON.stringify(Object.keys(completed).sort())`); });
    return { endMs: 15000, check: (doc, w, tabs) => [
      ['the record is marked', !!doc && !!doc.migrations && doc.migrations.swap45 === true, JSON.stringify(doc && doc.migrations)],
      ['it holds the one new Module 4 tick, as Module 4', !!doc && Object.keys(doc.completed || {}).join() === M4NEW, JSON.stringify(doc && doc.completed)],
      ['the next sign-in shows it as Module 4', tabs.find(t => t.name === 'A2').s21 === JSON.stringify([M4NEW]), String(tabs.find(t => t.name === 'A2').s21)] ] };
  });
  /* S31 (2026-11-27, review R1-6 of the usage counts): a page open across a Delete re-creates the record with a TOOL
     TAP, before any save of its own (toolOpens, app/save.js flushToolOpens, sent here by the hide). A Song Journey page
     opened after that reads the record and writes a Layer 4 tick in the numbering its marker says; the open page's
     next save then merges the marker whatever the record holds (S19). Unmarked, the Journey page wrote the tick as old
     Layer 5 and that save's marker kept it there. */
  await scenario('S31', 'Module 4/5: a page open across a Delete re-creates the record with a tool tap; it is marked, and a Layer 4 tick made after it stays Layer 4', c => {
    seed(c.world, with4());
    const A = c.dev('A'), J = c.dev('J'), B = c.dev('B');
    c.boot('A', A, 0);
    c.teacher(3000, 'del');
    c.act('A', 4000, 'countToolOpen("tuner")');
    c.vis('A', 5000, true); c.vis('A', 5500, false);
    c.at(7500, () => { c.world.s31 = clone(((c.world.docs.get('progress/' + USER.uid) || {}).data) || null); });
    c.jboot('J', J, 8000);
    c.jtick('J', 11000, 4);
    c.act('A', 14000, `onCompleteChange(${JSON.stringify(M4NEW)}, true)`);
    c.vis('A', 16000, true);
    c.boot('B', B, 20000);
    c.at(25000, () => { c.tab('B').s31 = c.tab('B').run(`JSON.stringify([songReady['the-cure'] || null, completed[${JSON.stringify(M4NEW)}] === true])`); });
    return { endMs: 28000, check: (doc, w, tabs) => [
      ['the record the tool tap re-created carries migrations.swap45 and the count (read before the Journey page opens)', !!w.s31 && !!w.s31.migrations && w.s31.migrations.swap45 === true && !!w.s31.toolOpens && w.s31.toolOpens.tuner === 1, JSON.stringify(w.s31)],
      ['Layer 4 ticked after it is still Layer 4 (no Layer 5)', jR(doc)[4] === true && jR(doc)[5] !== true, JSON.stringify(doc && doc.songReady)],
      ["the open page's saved tick is still Module 4", !!doc && !!doc.completed && doc.completed[M4NEW] === true && no5(doc.completed), JSON.stringify(doc && doc.completed)],
      ["…and B's page shows Layer 4 and the tick", (() => { try { const [r, t] = JSON.parse(tabs.find(t => t.name === 'B').s31); return !!r && r[4] === true && r[5] !== true && t === true; } catch { return false; } })(), String(tabs.find(t => t.name === 'B').s31)] ] };
  });
  /* S22-S26 (2026-11-26, the per-Chromebook reset marker; APP-CORE-2's other copies, R1-7). Every Chromebook the
     student used keeps its own copies; each remembers, per student, the newest marker it cleared them for
     (gc-resetSeen:<uid>, app/save.js progressDeviceReset), and nothing it took from them is sent before its sign-in has
     compared that with the class settings. */
  const OTHER_KEY = 'practiceLog:uid-someone-else';
  const deviceCopies = d => {
    const u = USER.uid, ls = d.localStorage;
    ls.setItem('practiceLog:' + u, JSON.stringify(OLD.practiceLog));
    ls.setItem('gc-lastModule:' + u, '6'); ls.setItem('gc-lastSet:' + u, 'm6w1');
    ls.setItem('gc-srPicks:' + u, JSON.stringify({ day: '2026-11-10', ids: ['m6w1-s1'] }));
    ls.setItem('caStepsToday:' + u, JSON.stringify({ done: { 'ca-20:c1': true } }));
    ls.setItem('micRecConsent:' + u, 'yes');
    ls.setItem('hif:v1:' + u, JSON.stringify({ sessions: 4 }));
    ls.setItem('pm:c:' + u, JSON.stringify({ days: { '2026-11-10': 600 } })); ls.setItem('pm:t:' + u, '2026-W46');
    ls.setItem('pm:t5:' + u, '2026-W46'); ls.setItem('pm:w:' + u, JSON.stringify({ at: 1 }));
    ls.setItem('pm:q:' + u + ':0ldpage00001', JSON.stringify({ days: { '2026-11-10': 240 }, at: T0 - 3600000 }));
    ls.setItem(OTHER_KEY, JSON.stringify({ 'm1w1-s1': { reps: 1 } })); ls.setItem('gc-lang', 'es');
  };
  const LESSON_KEYS = ['practiceLog', 'gc-lastModule', 'gc-lastSet', 'gc-srPicks'];
  const OTHER_COPIES = ['caStepsToday', 'micRecConsent', 'hif:v1', 'pm:c', 'pm:t', 'pm:t5', 'pm:w', 'pm:q'];
  const keysLeft = (d, bases) => bases.filter(b => b === 'pm:q' ? Object.keys(d.localStorage._d).some(k => k.startsWith('pm:q:' + USER.uid)) : d.localStorage.getItem(b + ':' + USER.uid) !== null);
  const seenOn = d => d.localStorage.getItem('gc-resetSeen:' + USER.uid);
  const backOnA = c => { c.boot('A', c.dev('A'), 1000); c.act('A', 4000, `onCompleteChange(${JSON.stringify(NEW_TICK)}, true)`); c.vis('A', 6000, true); c.kill('A', 6100); };
  await scenario('S22', 'Delete; the student came back on A; B (old copies) signs in and its class-settings read FAILS: nothing old is shown or sent, and the next good read clears B', c => {
    seed(c.world, OLD);
    const B = c.dev('B');
    deviceCopies(B);
    c.teacher(100, 'del');
    backOnA(c);
    c.world.failReads = [{ path: 'config/class', tab: 'B', from: T0 + 8000, until: T0 + 14000 }];
    c.boot('B', B, 8000);
    c.at(11000, () => { const t = c.tab('B'); t.s22 = { ok: t.run('progressMarkers.ok'), failed: t.run('progressLoadFailed'), log: t.run('JSON.stringify(practiceLog)'), legacy: t.run("caStepDone['ca-20:c1'] === true"), copy: copyNow(B) }; });
    c.act('B', 12000, `logPracticeRep(${JSON.stringify(NEW_REP)})`);
    c.vis('B', 13000, true);
    c.vis('B', 15000, false);                                                        // the tab comes back: the class settings are read again
    c.at(18000, () => { c.tab('B').s22b = { seen: seenOn(B), left: keysLeft(B, LESSON_KEYS.slice(1).concat(OTHER_COPIES)) }; });
    return { endMs: 24000, check: (doc, w, tabs) => {
      const b = tabs.find(t => t.name === 'B'), s = b.s22 || {}, s2 = b.s22b || {};
      return [
        ["B's progress read worked and its settings read failed", s.ok === false && s.failed === false, JSON.stringify(s)],
        ["B's page shows no old practice log", s.log === '{}', s.log],
        ['…and has not folded in the old legacy tick', s.legacy === false],
        ["B's copy is left on B (not read, not overwritten) until a settings read decides", !noOldIn(s.copy), String(s.copy)],
        ['the stored practice log holds only the rep made on B', onlyNewRep(doc), JSON.stringify(doc && doc.practiceLog)],
        ['no old legacy tick in the record', !!doc && !(doc.caSteps && doc.caSteps['ca-20:c1']), JSON.stringify(doc && doc.caSteps)],
        ['the tab came back with the settings read working: B cleared its copies and remembered the marker', s2.seen === String(w.marker) && Array.isArray(s2.left) && !s2.left.length, JSON.stringify(s2)],
        ["B's device copy holds nothing old", noOldLog(B.localStorage), String(B.localStorage.getItem('practiceLog:' + USER.uid))] ];
    } };
  });
  await scenario('S23', 'Delete; the student came back on A; B (old copies of every kind) signs in: they are all gone before anything is sent, other keys stay', c => {
    seed(c.world, OLD);
    const B = c.dev('B');
    deviceCopies(B);
    c.teacher(100, 'del');
    backOnA(c);
    c.boot('B', B, 8000);
    c.at(11000, () => { const t = c.tab('B'); t.s23 = { left: keysLeft(B, LESSON_KEYS.concat(OTHER_COPIES)), seen: seenOn(B), log: t.run('JSON.stringify(practiceLog)'), legacy: t.run("caStepDone['ca-20:c1'] === true"), set: t.run('lastSetId') }; });
    c.vis('B', 13000, true);
    return { endMs: 18000, check: (doc, w, tabs) => {
      const b = tabs.find(t => t.name === 'B'), s = b.s23 || {};
      return [
        ["every copy a Delete removes is gone from B (practice log, place, picks, legacy ticks, recording answer, Hear It First, practice-minutes copies and unsent seconds)", Array.isArray(s.left) && !s.left.length, JSON.stringify(s.left)],
        ['B remembers the marker it cleared them for', s.seen === String(w.marker), String(s.seen)],
        ["another student's copy and the language stay", B.localStorage.getItem(OTHER_KEY) !== null && B.localStorage.getItem('gc-lang') === 'es'],
        ["B's page: no old practice log, no old legacy tick", s.log === '{}' && s.legacy === false, JSON.stringify(s)],
        ['no old legacy tick reached the record', !!doc && !(doc.caSteps && doc.caSteps['ca-20:c1']), JSON.stringify(doc && doc.caSteps)],
        ['B says nothing (the record is there)', !b.notice, String(b.notice)] ];
    } };
  });
  await scenario('S24', 'Delete, the record still gone; TWO tabs on B (old copies) sign in at once: the second read the copies before the first cleared them, and shows or sends nothing old either', c => {
    seed(c.world, OLD);
    const B = c.dev('B');
    deviceCopies(B);
    c.teacher(100, 'del');
    /* B1's settings read answers 1 s late and B2's 3 s late, so B2 reads the copies (its progress read) before B1's
       comparison clears them and compares after B1 stored the marker: B2 drops what it took by the marker as it stood
       when it read them (progressDeviceReadSeen), not as it stands now. */
    c.world.failReads = [{ path: 'config/class', tab: 'B1', from: T0 + 8000, until: T0 + 10000, delay: 1000 }, { path: 'config/class', tab: 'B2', from: T0 + 8000, until: T0 + 10000, delay: 3000 }];
    c.boot('B1', B, 8000); c.boot('B2', B, 8000);
    c.at(13000, () => { for (const n of ['B1', 'B2']){ const t = c.tab(n); t.s24 = { log: t.run('JSON.stringify(practiceLog)'), legacy: t.run("caStepDone['ca-20:c1'] === true"), set: t.run('lastSetId'), ok: t.run('progressMarkers.ok') }; } });
    c.act('B1', 14000, `logPracticeRep(${JSON.stringify(NEW_REP)})`);
    c.act('B2', 15000, `logPracticeRep('m7w1-s2')`);
    c.vis('B1', 17000, true); c.vis('B2', 17500, true);
    return { endMs: 24000, check: (doc, w, tabs) => {
      const s1 = tabs.find(t => t.name === 'B1').s24 || {}, s2 = tabs.find(t => t.name === 'B2').s24 || {};
      const keys = Object.keys((doc && doc.practiceLog) || {}).sort().join();
      const order = (() => { const g = w.gets.filter(x => x.ok); const at = (tab, path) => (g.find(x => x.tab === tab && x.path === path) || {}).at; return at('B2', 'progress/' + USER.uid) < at('B1', 'config/class') && at('B1', 'config/class') < at('B2', 'config/class'); })();
      return [
        ["B2 read the copies before B1's settings read, and its own settings read came after B1's", order],
        ["both tabs' settings reads worked", s1.ok === true && s2.ok === true, JSON.stringify([s1, s2])],
        ['neither page shows the old practice log, the old place or the old legacy tick', s1.log === '{}' && s2.log === '{}' && s1.legacy === false && s2.legacy === false && s1.set !== 'm6w1' && s2.set !== 'm6w1', JSON.stringify([s1, s2])],
        ['the stored practice log holds only the two reps made on B', keys === [NEW_REP, 'm7w1-s2'].sort().join(), JSON.stringify(doc && doc.practiceLog)],
        ['no old legacy tick in the record', !!doc && !(doc.caSteps && doc.caSteps['ca-20:c1']), JSON.stringify(doc && doc.caSteps)],
        ["B's device copy holds nothing old", noOldLog(B.localStorage), String(B.localStorage.getItem('practiceLog:' + USER.uid))] ];
    } };
  });
  await scenario('S25', 'never reset: a record holding no practice log, and this sign-in\'s settings read FAILS: the copy is not used then (a Delete may be waiting), and stays for the next sign-in', c => {
    const noLog = clone(OLD); delete noLog.practiceLog;
    seed(c.world, noLog);
    const A = c.dev('A');
    oldLogOn(A);
    c.teacher(100, 'del', 'uid-someone-else');
    c.world.failReads = [{ path: 'config/class', tab: 'A', from: T0 + 1000, until: T0 + 6000 }];
    c.boot('A', A, 1000);
    c.at(4000, () => { const t = c.tab('A'); t.s25 = { ok: t.run('progressMarkers.ok'), log: t.run('JSON.stringify(practiceLog)') }; });
    c.kill('A', 5000);
    c.boot('A2', A, 8000);
    c.at(12000, () => { c.tab('A2').s25 = c.tab('A2').run('JSON.stringify(practiceLog)'); });
    return { endMs: 15000, check: (doc, w, tabs) => {
      const a = tabs.find(t => t.name === 'A').s25 || {}, a2 = tabs.find(t => t.name === 'A2').s25;
      return [
        ["A's settings read failed", a.ok === false, JSON.stringify(a)],
        ["A's page does not show the Chromebook's copy in place of the record's", a.log === '{}', a.log],
        ['the copy is still on the Chromebook', A.localStorage.getItem('practiceLog:' + USER.uid) === JSON.stringify(OLD.practiceLog), String(A.localStorage.getItem('practiceLog:' + USER.uid))],
        ['the next sign-in (both reads working) shows it', a2 === JSON.stringify(OLD.practiceLog), String(a2)],
        ['nothing was sent: the record is as it was', canon(doc) === canon(noLog), JSON.stringify(doc)],
        ['no marker remembered (none was ever set for this student)', A.localStorage.getItem('gc-resetSeen:' + USER.uid) === null] ];
    } };
  });
  await scenario('S26', 'Start over applied on A; B (old copies of every kind) signs in: only the lesson copies go; the legacy tick, recording answer, Hear It First and minutes stay', c => {
    seed(c.world, OLD);
    const A = c.dev('A'), B = c.dev('B');
    deviceCopies(B);
    c.teacher(100, 'over');
    c.boot('A', A, 1000); c.vis('A', 3000, true); c.kill('A', 3100);
    c.boot('B', B, 5000);
    c.at(9000, () => { const t = c.tab('B'); t.s26 = { lesson: keysLeft(B, LESSON_KEYS), other: keysLeft(B, OTHER_COPIES.filter(k => k !== 'caStepsToday')), seen: seenOn(B), legacy: t.run("caStepDone['ca-20:c1'] === true") }; });
    c.vis('B', 11000, true);
    return { endMs: 16000, check: (doc, w, tabs) => {
      const b = tabs.find(t => t.name === 'B'), s = b.s26 || {};
      return [
        ['B: the lesson copies (practice log, place, picks) are gone', Array.isArray(s.lesson) && !s.lesson.length, JSON.stringify(s.lesson)],
        ['B: the recording answer, Hear It First and the practice-minutes copies stay (a Start over keeps them)', Array.isArray(s.other) && s.other.length === OTHER_COPIES.length - 1, JSON.stringify(s.other)],
        ['B remembers the marker', s.seen === String(w.marker), String(s.seen)],
        ['the legacy tick is folded in (a Start over keeps activities)', s.legacy === true && !!doc && !!doc.caSteps && doc.caSteps['ca-20:c1'] === true, JSON.stringify(doc && doc.caSteps)],
        ['applied once, on A; B says nothing', applies(w) === 1 && !b.notice, String(applies(w))] ];
    } };
  });
  /* S27-S30 (2026-11-26, review reset-1). S27/S28 (R1-1): a never-reset student, a record with no practice log, this
     Chromebook's copy, and a sign-in whose settings read fails: the copy is set aside, and the tab's next read that
     works puts it back (S27: before any rep, the reviewer's X1; S28: after a rep that wrote over the copy on the
     Chromebook). S29/S30 (R1-3): a Chromebook that already cleared for the Delete / Start over keeps the copy made
     since, when the record has no log. */
  await scenario('S27', 'never reset: no practice log in the record; the settings read fails at sign-in, the tab comes back with it working, then a rep: the copy is back and saved with the rep', c => {
    const noLog = clone(OLD); delete noLog.practiceLog;
    seed(c.world, noLog);
    const A = c.dev('A');
    oldLogOn(A);
    c.world.failReads = [{ path: 'config/class', tab: 'A', from: T0 + 1000, until: T0 + 6000 }];
    c.boot('A', A, 1000);
    c.vis('A', 7000, true); c.vis('A', 8000, false);
    c.at(11000, () => { const t = c.tab('A'); t.s27 = { ok: t.run('progressMarkers.ok'), log: t.run('JSON.stringify(practiceLog)') }; });
    c.act('A', 12000, `logPracticeRep(${JSON.stringify(NEW_REP)})`);
    c.vis('A', 14000, true);
    return { endMs: 20000, check: (doc, w, tabs) => {
      const a = tabs.find(t => t.name === 'A').s27 || {};
      const keys = o => Object.keys(o || {}).sort().join();
      return [
        ["after the read that works, the page shows the Chromebook's copy", a.ok === true && a.log === JSON.stringify(OLD.practiceLog), JSON.stringify(a)],
        ['the record holds the copy and the new rep', keys(doc && doc.practiceLog) === keys(Object.assign({ [NEW_REP]: 1 }, OLD.practiceLog)) && canon(doc.practiceLog['m6w1-s1']) === canon(OLD.practiceLog['m6w1-s1']), JSON.stringify(doc && doc.practiceLog)],
        ["the Chromebook's copy still holds the old entries", !noOldIn(copyNow(A)), String(copyNow(A))] ];
    } };
  });
  await scenario('S28', 'never reset: as S27, but a rep is logged BEFORE the tab comes back (it writes over the copy on the Chromebook): the copy set aside comes back, added to that rep', c => {
    const noLog = clone(OLD); delete noLog.practiceLog;
    seed(c.world, noLog);
    const A = c.dev('A');
    oldLogOn(A);
    c.world.failReads = [{ path: 'config/class', tab: 'A', from: T0 + 1000, until: T0 + 6000 }];
    c.boot('A', A, 1000);
    c.act('A', 4000, "logPracticeRep('m6w1-s1')");
    c.vis('A', 5000, true);
    c.at(5500, () => { c.tab('A').s28a = copyNow(A); });
    c.vis('A', 7000, false);
    c.at(10000, () => { c.tab('A').s28 = c.tab('A').run('JSON.stringify(practiceLog)'); });
    c.vis('A', 11000, true);
    return { endMs: 16000, check: (doc, w, tabs) => {
      const t = tabs.find(x => x.name === 'A'), want = OLD.practiceLog['m6w1-s1'].reps + 1;
      let page = {}; try { page = JSON.parse(t.s28 || '{}'); } catch {}
      return [
        ['the rep during the failed read wrote over the copy on the Chromebook (the case is real)', noOldIn(t.s28a) || /"reps":1[,}]/.test(String(t.s28a)), String(t.s28a)],
        ["after the read that works, the page's log is the copy plus that rep", !!page['m6w1-s1'] && page['m6w1-s1'].reps === want && page['m6w1-s1'].best === OLD.practiceLog['m6w1-s1'].best, String(t.s28)],
        ['…and so is the record', !!doc && !!doc.practiceLog && !!doc.practiceLog['m6w1-s1'] && doc.practiceLog['m6w1-s1'].reps === want && doc.practiceLog['m6w1-s1'].best === OLD.practiceLog['m6w1-s1'].best, JSON.stringify(doc && doc.practiceLog)],
        ["…and the Chromebook's copy", /"reps":48/.test(String(copyNow(A))), String(copyNow(A))] ];
    } };
  });
  const SINCE = { 'm7w1-s1': { reps: 2, todayCount: 2, lastDay: '2026-11-11', last: T0 - 60000 } };
  await scenario('S29', 'a Chromebook that already cleared for the Delete; the record (re-created) has no practice log: the copy made since is kept and saved with the next rep', c => {
    const A = c.dev('A');
    c.teacher(100, 'del');
    c.at(1000, () => seed(c.world, { name: USER.displayName, email: USER.email, migrations: { swap45: true }, completed: { [NEW_TICK]: true } }));
    A.localStorage.setItem('gc-resetSeen:' + USER.uid, String(T0 + 100));
    A.localStorage.setItem('practiceLog:' + USER.uid, JSON.stringify(SINCE));
    c.boot('A', A, 3000);
    c.at(6000, () => { c.tab('A').s29 = c.tab('A').run('JSON.stringify(practiceLog)'); });
    c.act('A', 7000, "logPracticeRep('m7w1-s1')");
    c.vis('A', 9000, true);
    return { endMs: 14000, check: (doc, w, tabs) => [
      ['both sign-in reads worked', tabs[0].run('progressMarkers.ok') === true && tabs[0].failedAtBoot === false],
      ["the page shows the copy made since the Delete", tabs[0].s29 === JSON.stringify(SINCE), String(tabs[0].s29)],
      ['the record holds it with the new rep', !!doc && !!doc.practiceLog && !!doc.practiceLog['m7w1-s1'] && doc.practiceLog['m7w1-s1'].reps === 3, JSON.stringify(doc && doc.practiceLog)],
      ['nothing was cleared again (the marker is the one stored)', A.localStorage.getItem('gc-resetSeen:' + USER.uid) === String(T0 + 100)] ] };
  });
  await scenario('S30', 'a Chromebook that already cleared for the Start over; the record (emptied) has no practice log: the copy made since is kept and saved with the next rep', c => {
    const A = c.dev('A');
    const emptied = clone(OLD); MODULE_FIELDS.forEach(f => { delete emptied[f]; }); emptied.startOverApplied = T0 + 100;
    seed(c.world, emptied);
    c.teacher(100, 'over');
    A.localStorage.setItem('gc-resetSeen:' + USER.uid, String(T0 + 100));
    A.localStorage.setItem('practiceLog:' + USER.uid, JSON.stringify(SINCE));
    c.boot('A', A, 3000);
    c.at(6000, () => { c.tab('A').s30 = c.tab('A').run('JSON.stringify(practiceLog)'); });
    c.act('A', 7000, "logPracticeRep('m7w1-s1')");
    c.vis('A', 9000, true);
    return { endMs: 14000, check: (doc, w, tabs) => [
      ["the page shows the copy made since the Start over", tabs[0].s30 === JSON.stringify(SINCE), String(tabs[0].s30)],
      ['the record holds it with the new rep', !!doc && !!doc.practiceLog && !!doc.practiceLog['m7w1-s1'] && doc.practiceLog['m7w1-s1'].reps === 3, JSON.stringify(doc && doc.practiceLog)],
      ['no Start over applied again', applies(w) === 0 && !tabs[0].notice, String(applies(w))] ] };
  });
  /* ZJ1/ZJ2 (2026-11-26, review reset-1 R1-2, R1-4): a Song Journey page's practice-minutes host (tabs/journey.js
     PM_HOST.localOk, from its own class-settings read) lets the engine pick up other pages' seconds only when no Delete
     waits that this Chromebook has not cleared for; a sign-out forgets that read. Read from the real page. */
  const jOk = t => { try { return t.win.PM_HOST.localOk(); } catch (e) { return 'threw: ' + e.message; } };
  await scenario('ZJ1', 'Journey page: no marker -> allowed; signed out -> not; a Delete while out, back in with the read late -> not until it answers, then not until this Chromebook cleared for it', c => {
    seed(c.world, OLD);
    c.teacher(50, 'del', 'uid-someone-else');
    const J = c.dev('J');
    c.jboot('J', J, 0);
    const L = {};
    c.at(3000, () => { L.a = jOk(c.tab('J')); });
    c.at(3500, () => c.tab('J').auth(false));
    c.at(3600, () => { L.b = jOk(c.tab('J')); });
    c.teacher(4000, 'del');
    c.world.failReads = [{ path: 'config/class', tab: 'J', from: T0 + 4400, until: T0 + 5000, delay: 4000 }];
    c.at(4500, () => c.tab('J').auth(true));
    c.at(6000, () => { L.c = jOk(c.tab('J')); });
    c.at(11000, () => { L.d = jOk(c.tab('J')); });
    c.at(11500, () => { J.localStorage.setItem('gc-resetSeen:' + USER.uid, String(c.world.marker)); });
    c.at(12000, () => { L.e = jOk(c.tab('J')); });
    return { endMs: 14000, check: () => [
      ['no marker for this student: allowed', L.a === true, String(L.a)],
      ['signed out: not', L.b === false, String(L.b)],
      ['signed in again, its settings read not back yet: not (the read before the sign-out is forgotten)', L.c === false, String(L.c)],
      ['the read says a Delete this Chromebook has not cleared for: not', L.d === false, String(L.d)],
      ['…allowed once the main site cleared for it (gc-resetSeen)', L.e === true, String(L.e)] ] };
  });
  await scenario('ZJ2', 'Journey page: a Start over only -> allowed (minutes are kept); its settings read failing -> not', c => {
    seed(c.world, OLD);
    c.teacher(50, 'over');
    const J1 = c.dev('J1'), J2 = c.dev('J2');
    c.world.failReads = [{ path: 'config/class', tab: 'J2', from: T0, until: T0 + 8000 }];
    c.jboot('J1', J1, 0); c.jboot('J2', J2, 0);
    const L = {};
    c.at(4000, () => { L.one = jOk(c.tab('J1')); L.two = jOk(c.tab('J2')); });
    return { endMs: 6000, check: () => [
      ['a Start over only: allowed', L.one === true, String(L.one)],
      ['the settings read failed: not', L.two === false, String(L.two)] ] };
  });
  await scenario('S7', 'THE LIMIT (expected, documented): an open page writes its old copy back after a Start over and after a Delete', c => {
    seed(c.world, OLD);
    const A = c.dev('A'), B = c.dev('B');
    c.boot('A', A, 0);                                                                // open and visible across both clicks
    c.teacher(2000, 'over');
    c.boot('B', B, 3000);                                                              // applies it
    c.vis('B', 5000, true);
    c.act('A', 7000, `onCompleteChange(${JSON.stringify(NEW_TICK)}, true)`);         // A's old completed map goes out
    c.at(9000, () => { c.world.s7over = clone((c.world.docs.get('progress/' + USER.uid) || {}).data || null); });
    c.teacher(10000, 'del');
    c.act('A', 12000, `onCompleteChange('m6w1-b-sec0-3', true)`);
    return { endMs: 20000, check: (doc, w) => [
      ['after the Start over was applied, the open page put old lesson ticks back (the stated limit)', !!w.s7over && OLD_TICKS.every(k => (w.s7over.completed || {})[k]) && w.s7over.startOverApplied > 0, JSON.stringify(w.s7over && w.s7over.completed)],
      ['after the Delete, the open page re-created the record with its old copy (Manage: "Deleted <date> · has a record again")', !!doc && OLD_TICKS.every(k => (doc.completed || {})[k]), JSON.stringify(doc && doc.completed)] ] };
  });
  /* Review R2's Journey schedules (2026-11-14): tabs/journey.js is main's, byte for byte; a tick made offline, before a
     close, or on stalled Wi-Fi reaches the server. They RUN the page (makeJourneyTab). */
  await scenario('Z1', 'a Journey tick made OFFLINE, the connection returns, the page stays open', c => {
    seed(c.world, OLD);
    const J = c.dev('J', [{ phase: 'up', until: T0 + 3000 }, { phase: 'offline', until: T0 + 10000 }]);
    c.jboot('J', J, 0); c.jtick('J', 5000, 3);
    return { endMs: 40000, check: (doc, w, tabs) => [['the tick is on the server after the reconnect', jR(doc)[3] === true, JSON.stringify(doc && doc.songReady)], ['the page did not reload', !tabs[0].reloaded]] };
  });
  await scenario('Z1c', 'a Journey tick made OFFLINE, back online, the tab closed 10 s later', c => {
    seed(c.world, OLD);
    const J = c.dev('J', [{ phase: 'up', until: T0 + 3000 }, { phase: 'offline', until: T0 + 10000 }]);
    c.jboot('J', J, 0); c.jtick('J', 5000, 3); c.at(19999, () => { c.tab('J').dropUnload = true; }); c.jclose('J', 20000);
    return { endMs: 40000, check: doc => [['the tick is on the server', jR(doc)[3] === true, JSON.stringify(doc && doc.songReady)]] };
  });
  await scenario('Z3', 'slow Wi-Fi (3 s round trip): a Journey tick, the tab closed 2 s later', c => {
    seed(c.world, OLD);
    const J = c.dev('J', [{ phase: 'up', until: T0 + 3000 }, { phase: 'slow', lat: 3000, until: T0 + 30000 }]);
    c.jboot('J', J, 0); c.jtick('J', 5000, 3); c.jclose('J', 7000);
    return { endMs: 40000, check: doc => [['the tick is on the server', jR(doc)[3] === true, JSON.stringify(doc && doc.songReady)]] };
  });
  await scenario('Z5', 'STALLED Wi-Fi: a Journey tick, the page stays open', c => {
    seed(c.world, OLD);
    const J = c.dev('J', [{ phase: 'up', until: T0 + 3000 }, { phase: 'stall', until: T0 + 30000 }]);
    c.jboot('J', J, 0); c.jtick('J', 5000, 3);
    return { endMs: 60000, check: doc => [['the tick is on the server after the stall ends', jR(doc)[3] === true, JSON.stringify(doc && doc.songReady)]] };
  });
  return out;
}

/* ─────────────────────────── main ─────────────────────────── */
async function main(){
  if (opt('list', false)){
    console.log('families:'); for (const [k, v] of Object.entries(FAMILIES)) console.log(`  ${k.padEnd(14)} ${v}`);
    console.log('fake faults (--fake-fault):'); for (const [k, v] of Object.entries(FAKE_FAULTS)) console.log(`  ${k.padEnd(22)} ${v}`);
    return 0;
  }
  if (FAKE_FAULT && !FAKE_FAULTS[FAKE_FAULT]){ console.error('save-loop: no fake fault ' + JSON.stringify(FAKE_FAULT) + ' (--list)'); return 2; }
  const famFilter = opt('family', '') ? String(opt('family')).split(',') : [];
  for (const f of famFilter) if (!FAMILIES[f]){ console.error('save-loop: no family ' + JSON.stringify(f) + ' (--list)'); return 2; }
  if (!existsSync(join(ROOT, 'index.html'))){ console.error('save-loop: ' + ROOT + ' is not a site folder (no index.html)'); return 2; }
  const t0 = Date.now();
  const self = await fakeSelfTest();
  const selfBad = self.filter(x => !x.ok);
  console.log(`save-loop: fake Firestore self-test ${self.length - selfBad.length} of ${self.length} rules hold${FAKE_FAULT ? ` (fake fault planted: ${FAKE_FAULT})` : ''}`);
  for (const x of selfBad) console.log(`  ✗ FAKE ${x.name}${x.detail ? ' — ' + x.detail : ''}`);
  if (selfBad.length){ console.log('save-loop: ✗ the fake no longer behaves like Firestore; no case was run'); return 1; }
  {
    let bad = DATA.parseError || null;
    if (!bad) try { siteScripts(ROOT); } catch (e){ if (!e.siteFile) throw e; bad = e.message; }
    if (bad){ console.log(`✗ FAIL site: ${bad}`); console.log('save-loop: ✗ a site script does not parse; no case was run'); return 1; }
  }
  const single = opt('case', null);
  const N = Number(opt('cases', 200));
  const idxs = opt('reset', false) ? [] : single != null ? [Number(single)] : Array.from({ length: N }, (_, i) => i);
  /* A full default run: every family, the default number of cases or more. */
  /* The run each KNOWN entry is reached by (its `reach`): an entry that matches nothing in such a run is stale. */
  const runSpec = { single: single != null || !!opt('reset', false), seed: BASE_SEED, cases: N, fams: famFilter.join(',') };
  const knownHits = Object.fromEntries(KNOWN.map(k => [k.id, []]));
  const fams = {};
  const byTag = {};
  let failed = 0, leaves = 0, tabsN = 0, actsN = 0, owed = 0, notOwed = 0, issued = 0, landed = 0, rejected = 0, lost = 0, tx = 0, txRetry = 0, knownN = 0, knownCases = 0, failedReadTabs = 0, lateTabs = 0;
  const knownKinds = {};
  const json = [];
  for (const idx of idxs){
    beat(`case ${idx}`);
    const { sc, world, tabs, res } = await runCase(BASE_SEED, idx, famFilter);
    const f = fams[sc.fam] = fams[sc.fam] || { n: 0, fail: 0 };
    f.n++;
    tabsN += tabs.length; failedReadTabs += tabs.filter(t => !t.loadOk || t.lateLoadAt != null).length; lateTabs += tabs.filter(t => t.lateLoadAt != null).length; actsN += sc.actions.filter(a => a.done).length; owed += res.owedN; notOwed += res.notOwedN; leaves += res.leaves;
    issued += world.issued; landed += world.landed.filter(w => !w.tx).length; rejected += world.rejected; lost += world.lostOnClose; tx += world.txCommits; txRetry += world.txRetries;
    if (res.known.length){ knownCases++; knownN += res.known.length; for (const k of res.known) knownKinds[k.kind] = (knownKinds[k.kind] || 0) + 1; }
    lost += world.lostUnload;
    /* KNOWN site faults (still open): a wrong value that matches an entry exactly is reported, not failed. */
    const open = [];
    for (const x of res.fails){
      const k = KNOWN.find(e => e.match(x));
      if (k){ knownHits[k.id].push(idx); console.log(`~ known, listed ${k.listed}: case ${idx} (seed ${BASE_SEED}, ${sc.fam}): ${x.msg} [${k.id}]`); }
      else open.push(x);
    }
    res.fails = open;
    for (const x of open){ const tg = x.rule && TAGS[x.rule] ? x.rule : 'untagged'; byTag[tg] = (byTag[tg] || 0) + 1; }
    if (res.fails.length){
      failed++; f.fail++;
      console.log(`✗ FAIL case ${idx} (seed ${BASE_SEED}, ${sc.fam}): ${res.fails.length} wrong value${res.fails.length > 1 ? 's' : ''}`);
      const shownFails = VERBOSE ? res.fails : res.fails.slice(0, 6);
      for (const x of shownFails) console.log('    ' + x.msg);
      if (res.fails.length > shownFails.length) console.log(`    … ${res.fails.length - shownFails.length} more (all of them with --verbose)`);
      console.log(`    replay: node tools/save-loop.mjs --seed=${BASE_SEED} --case=${idx} --verbose${famFilter.length ? ' --family=' + famFilter.join(',') : ''}${opt('root', null) ? ' --root=' + ROOT : ''}`);
    }
    if (VERBOSE){
      console.log(`\n── case ${idx} (seed ${BASE_SEED}, family ${sc.fam}: ${FAMILIES[sc.fam]})`);
      for (const d of sc.devices) console.log(`  network ${d.name}: ` + d.phases.map(p => `${p.phase}${p.lat ? '(' + p.lat + ' ms)' : ''} until ${p.until === Infinity ? 'end' : rel(p.until)}`).join(', '));
      for (const s of sc.tabs) console.log(`  tab ${s.name} on ${s.dev.name}: opens ${rel(s.openAt)}, SDK ${s.sdkBlockedUntil ? 'blocked until ' + rel(s.sdkBlockedUntil) : 'loads in ' + s.sdkMs + ' ms'}${s.closeAt ? ', closes ' + rel(s.closeAt) : ''}`);
      console.log('  timeline:'); for (const l of world.trace) console.log('    ' + l);
      const d = world.docs.get('progress/' + USER.uid);
      console.log('  stored doc: ' + JSON.stringify(d ? d.data : null));
      for (const t of tabs) console.log(`  tab ${t.name}: load ${t.loadOk ? 'ok' : 'FAILED'}${t.unmarkedAtLoad ? ' (unmarked doc)' : ''}`);
      for (const a of sc.actions.filter(a => a.done).sort((x, y) => x.t - y.t)) console.log(`  ledger ${rel(a.t)} ${a.tab} ${describe(a)}`);
      for (const k of res.known) console.log(`  known ${k.kind}: ${k.leaf} stored ${k.stored}, expected ${k.accept.join(' or ')}${k.by ? ' (carried by tab ' + k.by + ')' : ''}`);
      console.log(`  ${res.leaves} stored values compared; ${res.owedN} owed effects, ${res.notOwedN} not owed; ${res.fails.length} wrong`);
    }
    { const sd = world.docs.get('progress/' + USER.uid);
      json.push({ idx, fam: sc.fam, fails: res.fails.map(x => x.msg), known: res.known, leaves: res.leaves,
        doc: sd ? sd.data : null, issued: world.issued, configReads: world.gets.filter(g => g.path === 'config/class').length }); }
  }
  let staleKnown = 0;
  for (const k of KNOWN){
    const hits = knownHits[k.id];
    console.log(`  KNOWN ${k.id} (listed ${k.listed}): ${k.what} — matched in ${hits.length} case${hits.length === 1 ? '' : 's'}${hits.length ? ' (' + hits.slice(0, 12).join(', ') + (hits.length > 12 ? ', …' : '') + ')' : ''}`);
    if (k.reach(runSpec) && !hits.length){ staleKnown++; console.log(`✗ FAIL KNOWN ${k.id} matched nothing in a full run: the fault is fixed or the tool stopped reaching it; take the entry out of KNOWN`); }
  }
  /* The directed checks (D1 the place, D2 a new student's first saves): on a run of every family, not one case. */
  let directedBad = 0;
  if (single == null && !famFilter.length){
    beat('directed checks');
    const d = await directedChecks();
    directedBad = d.fails.length;
    for (const m of d.fails) console.log(`✗ FAIL directed (seed ${BASE_SEED}): ${m}`);
    console.log(`  directed checks: ${d.checks - Math.min(d.checks, d.fails.length)} of ${d.checks} hold (D1 the place a student opened is the place stored; D2 a new student's doc is marked once, ${d.txRuns} transaction(s) for three saves, and a tick made offline waits for the reconnect; L1-L5, L7-L16 (L8: ${d.busyN} of ${d.busyAll} busy sources) the late load after a failed sign-in read; L6 the Wi-Fi back during the last save retry; L9u the usage counts; F1-F6 the Songs page's favorites, ${d.favN} checks)`);
  }
  /* The reset cases (Start over / Delete): with every full run, or alone with --reset. */
  let resetBad = 0, resetN = 0;
  if (((single == null && !famFilter.length) || opt('reset', false)) && !opt('no-reset', false)){
    const rs = await resetCases();
    resetN = rs.length; resetBad = rs.filter(x => x.bad.length).length;
    console.log(`save-loop: reset cases (Start over / Delete) ${resetN - resetBad} of ${resetN} hold`);
  }
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`save-loop: ${idxs.length} cases (seed ${BASE_SEED}) · ${tabsN} tabs · ${actsN} student actions (${owed} owed effects, ${notOwed} not owed) · ${issued} writes issued, ${landed} landed, ${rejected} rejected, ${lost} lost with a closed or unloading tab · ${tx} move commits (${txRetry} transaction re-runs) · ${leaves} stored values compared`);
  console.log(`  failed sign-in reads: ${failedReadTabs} tabs, ${lateTabs} of them loaded late by the retry (the rest acted first, or never got a good read)`);
  console.log('  by family: ' + Object.entries(fams).map(([k, v]) => `${k} ${v.n - v.fail}/${v.n}`).join(' · '));
  const tagLine = ['R16-wiped', 'R6-both-picks', 'R18-told', 'R10-online-retry'].map(k => `${k} ${byTag[k] || 0}`).concat([`untagged ${byTag.untagged || 0}`]).join(' · ');
  console.log(`  failing values by tag: ${tagLine}`);
  console.log(`  a record left as a mixture of two tabs' writes (M2, not failed): ${knownKinds["M2 a record left as a mixture of two tabs' writes"] || 0}`);
  console.log(`  known exposures, not failed: ${knownN} values in ${knownCases} cases` + (knownN ? ' (' + Object.entries(knownKinds).map(([k, v]) => `${k}: ${v}`).join(', ') + ')' : ''));
  console.log(failed || staleKnown || directedBad ? `save-loop: ✗ ${failed} of ${idxs.length} cases FAIL (failing values: ${tagLine})${staleKnown ? `, ${staleKnown} KNOWN entr${staleKnown === 1 ? 'y' : 'ies'} matched nothing` : ''}${directedBad ? `, ${directedBad} directed check${directedBad === 1 ? '' : 's'} FAIL` : ''}` : `save-loop: ✓ ${idxs.length} of ${idxs.length} cases pass`);
  if (opt('json', null)) writeFileSync(String(opt('json')), JSON.stringify(json, null, 1));
  /* The run time goes to stderr, so stdout is the same byte for byte for the same seed. */
  console.error(`save-loop: ${secs} s`);
  return failed || staleKnown || directedBad || resetBad ? 1 : 0;
}
/* Exact tags (R3-2): each names one wrong value a site fault this tool found leaves. A failing value with no tag is
   something new. */
const TAGS = {
  'R16-wiped': 'a tab whose sign-in read failed sent a history it built from nothing over the stored one',
  'R6-both-picks': 'a tab whose sign-in read failed picked a path and no un-tick of the stored pick landed',
  'R18-told': 'a PR entry typed after a failed sign-in read: the page must say it is not saved',
  'R10-online-retry': 'the Wi-Fi came back while the last automatic save retry was still loading the Firestore SDK'
};
/* KNOWN: site faults found by this tool and still open. Each matches one kind of wrong value EXACTLY; anything else
   fails, and a full default run in which an entry matches nothing fails too (so a fixed fault gets its entry removed). */
const KNOWN = [
  { id: 'K-exitcheck-mark-2026-11-12', listed: '2026-11-12',
    what: 'after a failed sign-in read, an exit check\'s done mark rides out with the next classActivities save while its score stays held back (activities-2.js:276-287 + save.js flushSave)',
    match: x => x.rule === 'R7-mark' && x.byFailed && x.scoreAsStarted && x.carrier,
    reach: r => !r.single && !r.fams && r.cases >= 180 }
];
const watchdog = setInterval(() => {
  if (Date.now() - BEAT.at > STALL_S * 1000){ console.log(`save-loop: ✗ HUNG — no progress for ${STALL_S} s. Stuck at "${BEAT.where}"`); process.exit(3); }
}, Math.max(20, Math.min(2000, STALL_S * 500)));
watchdog.unref();
main().then(code => process.exit(code), e => { console.error('save-loop: the tool crashed: ' + (e && e.stack || e)); process.exit(2); });
