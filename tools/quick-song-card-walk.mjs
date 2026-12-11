/* quick-song-card-walk.mjs — the New song page's "Practice card" switch (teacher-quicksong-cardui.js, auto practice card
   stage B, 2026-12-11) walked in tools/quick-song-console-shots.mjs's headless Chrome on its stub store, at 1366x657.
   Made-up recordings only: tools/quick-song-card-sim.mjs's synthetic strummed songs (make()), made into mp3s by ffmpeg
   in the walk's temporary folder, levelled for real by the page (sbLevel, the lamejs Worker).

   What it checks (each line ✓/✗), with a screenshot of each state:
     the start screen: ONE "+ New song" button and the small "Build by hand (7 steps)" link; the list's one "+ New song";
     a new song with a recording and a chord chart: the switch shown, OFF, its line; on: the engine runs in a WORKER
     (tqcuW set, the page never fell back), the page answers while it works, ONE summary line; the preview is the
     practice card (the student's card renderer); Publish (the song, the list and songDrafts/{id} on the stub); the
     song reopened from the list: the switch on and the stored card reused (no new engine run); 'tap' (a 4/4 at 140):
     the TAP button, TAP pressed (the recording plays), the dots; 'meter' (the engine's answer forced in the page);
     'chart' (a chart that is not the song); a slowing end: "Check bars N–M by ear" and Listen there (the recording
     playing); no "does not fit / send to Claude" pins warning in any state. */
import { spawnSync } from 'node:child_process';
import { writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { make } from './quick-song-card-sim.mjs';
import { wavOf } from './quick-song-listen-sim.mjs';

const J = JSON.stringify;
const PROG16 = ['G', 'C', 'D', 'G', 'Em', 'C', 'D', 'G', 'C', 'D', 'G', 'Em', 'C', 'D', 'G', 'G'];
const CHART = '[Verse]\nG C D G\nEm C D G\n\n[Chorus]\nC D G Em\nC D G G';
const WRONG = '[Verse]\nBb Eb F Ab\nBb Eb F Ab\n\n[Chorus]\nAb Bb Eb F\nAb Bb Eb Eb';
const SONGS = {
  steady: { meter: '4/4', bpm: 100, bars: PROG16, seed: 21 },
  fast: { meter: '4/4', bpm: 140, bars: PROG16, seed: 22 },
  slowing: { meter: '4/4', bpm: 100, bars: PROG16, seed: 23, rit: { bars: 4, by: 0.6 } },
};
/* The songs as mp3s (44.1 kHz stereo, 192k) in `dir`: { steady, fast, slowing } paths, or null when ffmpeg fails. */
export function cardMp3s(dir){
  const out = {};
  for(const [k, o] of Object.entries(SONGS)){
    const s = make(o), wav = join(dir, `made-up-card-${k}.wav`), mp3 = join(dir, `made-up-card-${k}.mp3`);
    writeFileSync(wav, wavOf({ chans: [s.x], fs: 22050 }));
    const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', wav, '-ar', '44100', '-ac', '2', '-b:a', '192k', mp3], { encoding: 'utf8' });
    if(r.status !== 0 || !existsSync(mp3)) return null;
    out[k] = mp3;
  }
  return out;
}

export async function cardWalk(x){
  const { js, click, typeInto, setFile, waitFor, shot, ok, scrollTo, idle, files } = x;
  const noWarn = async () => !(await js(`/does not fit the builder|send to Claude|pins to stay on the beat/i.test(document.querySelector('[data-sb-root]').textContent)`));
  const line = () => js(`(document.querySelector('[data-tqc-line]') || {}).textContent || ''`);
  /* a new song: the start screen's button, its title, chart and recording (levelled) */
  const newSong = async (title, chart, mp3) => {
    await js(`tqsDrop(); sbSel = null; teacherSbPaint(); true`);
    await waitFor(`!!document.querySelector('.sb-empty [data-sb-act="quick-new"]')`, 8000);
    await click('.sb-empty [data-sb-act="quick-new"]');
    await waitFor(`!!document.querySelector('[data-tqs]')`, 8000);
    await typeInto('[data-tqs-field="title"]', title);
    await typeInto('[data-tqs-field="text"]', chart);
    await setFile('[data-tqs-mp3]', mp3);
    await waitFor(`sbBusy === 'level'`, 15000); await idle();
    return waitFor(`!!(tqs && tqs.rec) && !!document.querySelector('[data-tqc-box]')`, 20000);
  };
  const switchOn = async () => {
    await scrollTo('[data-tqc]');
    await click('[data-tqc-box]');
    return waitFor(`tqcuNow().state === 'done' || tqcuNow().state === 'fail'`, 120000);
  };

  /* the start screen and the list */
  await js(`if (typeof tqsDrop === 'function') tqsDrop(); sbSel = null; teacherSbPaint(); window.scrollTo(0, 0); true`);
  await waitFor(`!!document.querySelector('.sb-empty')`, 8000);
  const st = await js(`(() => { const s = document.querySelector('.sb-empty'), l = document.querySelector('.ta-list'); return {
    newBtns: s.querySelectorAll('[data-sb-act="quick-new"]').length, label: (s.querySelector('[data-sb-act="quick-new"]') || {}).textContent, link: (s.querySelector('[data-sb-act="new"]') || {}).textContent,
    listBtns: l ? [...l.querySelectorAll('[data-sb-act]')].filter(b => /New song|Quick song/.test(b.textContent)).map(b => b.textContent.trim()) : [] }; })()`);
  ok(st.newBtns === 1 && /New song/.test(st.label) && st.link === 'Build by hand (7 steps)' && J(st.listBtns) === J(['+ New song']),
    `the start screen: one "${st.label}" button and the small "${st.link}" link; the list's one ${J(st.listBtns)}`);
  await shot('c01-start-screen-one-button');

  /* a new song, the switch off */
  const lev = await newSong('Made-Up Card Song', CHART, files.steady);
  const off = await js(`(() => { const b = document.querySelector('[data-tqc-box]'); return { shown: !!b, on: b && b.checked, sub: (document.querySelector('.tqc-sub') || {}).textContent, mark: !!document.querySelector('[data-tqs-mark]') && !document.querySelector('[data-tqs-mark]').hidden }; })()`);
  ok(lev && off.shown && !off.on && /^For class songs: beat, bars, parts, Full and Power chords, a metronome and speeds\. Off: a chord sheet with the recording\.$/.test(off.sub),
    `a levelled recording and a chord chart: the Practice card switch shown, off, its line`);
  await scrollTo('[data-tqc]'); await shot('c02-switch-off');

  /* on: the Worker */
  await scrollTo('[data-tqc]');
  await click('[data-tqc-box]');
  const running = await waitFor(`tqcuNow().state === 'run'`, 15000);
  const busyLine = await line();
  /* the page answers while it works: a timer fires within 300 ms */
  const answers = await js(`new Promise(r => { const t0 = performance.now(); setTimeout(() => r(performance.now() - t0), 50); })`);
  await shot('c03a-switch-on-working');
  const done = await waitFor(`tqcuNow().state === 'done' || tqcuNow().state === 'fail'`, 120000);
  const sum = await line();
  const wk = await js(`({ worker: !!tqcuW, fell: tqcuNoWorker, state: tqcuNow().state, ask: tqcuNow().res && tqcuNow().res.ask })`);
  ok(running && done && wk.worker && !wk.fell && wk.state === 'done' && !wk.ask && answers < 300 && /^Practice card: 100 beats a minute, 4 beats a bar, 16 bars in 2 parts, Full and Power chords\.$/.test(sum) && await noWarn(),
    `the switch on: worked out in a Worker ("${busyLine.slice(0, 60)}…"; a 50 ms timer came after ${Math.round(answers)} ms), then ONE line: "${sum}"`);
  await scrollTo('[data-tqc]'); await shot('c03-switch-on-summary');
  await waitFor(`!!document.querySelector('.tqs-pv .tqs-pv-cardhint')`, 8000);
  const pv = await js(`({ hint: !!document.querySelector('.tqs-pv .tqs-pv-cardhint'), card: !!document.querySelector('.tqs-pv .ca-card, .tqs-pv [data-card], .tqs-pv .pc-card, .tqs-pv .ca-step'), sheet: !!document.querySelector('.tqs-pv .qs .qs-sheet') })`);
  ok(pv.hint && !pv.sheet, `the preview: the practice card as students get it (the card's renderer${pv.card ? '' : '; card element not found by class'}), not the sheet`);
  await scrollTo('.tqs-pvh'); await shot('c04-practice-card-preview');

  /* Publish */
  const w0 = await js(`__writes.length`);
  await scrollTo('.tqs-pubrow', 'end');
  await click('[data-tqs-pub]');
  await idle(); await sleep(400);
  const id = await js(`tqs.id`);
  const pub = await js(`({ w: __writes.slice(${w0}), draft: __store.get('songDrafts/' + tqs.id), song: __store.get('builtSongs/' + tqs.id), done: tqs.done })`);
  ok(pub.w.includes('set songDrafts/' + id) && pub.w.includes('set builtSongs/' + id) && pub.draft && pub.draft.auto && pub.song && !pub.song.song.kind && /as a practice card\./.test(pub.done),
    `Publish: the practice card, the list and its draft (with auto) on the stub (${pub.w.length} writes)`);
  await js(`window.scrollTo(0, 0); true`); await shot('c05-published-card');

  /* reopened from the list */
  const runs0 = await js(`tqs.cardGen`);
  await js(`tqsDrop(); sbSel = null; teacherSbPaint(); true`);
  await waitFor(`!!document.querySelector('.ta-list [data-sb-pick=${J(id)}]')`, 8000);
  await click(`.ta-list [data-sb-pick=${J(id)}]`);
  await waitFor(`!!(tqs && tqs.id === ${J(id)})`, 8000); await sleep(400);
  const re = await js(`({ on: tqs.cardOn, state: tqcuNow().state, kept: !!(tqcuNow().res && tqcuNow().res.kept), gen: tqs.cardGen, line: (document.querySelector('[data-tqc-line]') || {}).textContent || '' })`);
  ok(re.on && re.state === 'done' && re.kept && re.gen === 0 && /^Practice card: 100 beats a minute/.test(re.line), `reopened from the list: the page with the switch on, the stored card reused (no new run; ${runs0} before)`);
  await scrollTo('[data-tqc]'); await shot('c06-reopened-auto-song');

  /* 'tap' */
  await newSong('Made-Up Fast Song', CHART, files.fast);
  await switchOn();
  const tap = await js(`({ ask: tqcuNow().res && tqcuNow().res.ask, q: (document.querySelector('[data-tqc-ask="tap"] .tqc-q') || {}).textContent || '', btn: !!document.querySelector('[data-sb-act="tqc-tap"]') })`);
  ok(tap.ask === 'tap' && tap.btn && /^Tap along with the beat \(8 taps\)\./.test(tap.q) && await noWarn(), `'tap': "${tap.q.slice(0, 90)}…" and the TAP button`);
  await scrollTo('[data-tqc]'); await shot('c07-tap-ask');
  await click('[data-sb-act="tqc-tap"]');
  await waitFor(`!!(tqcuPlay && tqcuPlay.audio && tqcuPlay.audio.currentTime > 0.3)`, 8000);
  for(let i = 0; i < 3; i++){ await sleep(430); await click('[data-sb-act="tqc-tap"]'); }
  const tp = await js(`({ n: tqcuPlay ? tqcuPlay.taps.length : -1, playing: !!(tqcuPlay && !tqcuPlay.audio.paused), line: (document.querySelector('[data-tqc-tapline]') || {}).textContent })`);
  ok(tp.playing && tp.n === 3 && /3 of 8 taps/.test(tp.line), `TAP: the recording plays, three taps counted ("${tp.line}")`);
  await scrollTo('[data-tqc]'); await shot('c07b-tapping');
  await js(`tqcuStopSound(); true`);

  /* 'meter': the engine's answer forced in the page (the engine run in the page for this one) */
  await newSong('Made-Up Meter Song', CHART, files.steady);
  await js(`tqcuNoWorker = true; window.__td = window.__td || tqcDraft; tqcDraft = (a, o) => { const r = __td(a, o); if(!(o && o.meter)) r.ask = 'meter'; return r; }; true`);
  await switchOn();
  const me = await js(`({ ask: tqcuNow().res && tqcuNow().res.ask, n: document.querySelectorAll('[data-sb-act="tqc-meter"]').length })`);
  ok(me.ask === 'meter' && me.n === 3 && await noWarn(), `'meter': three buttons`);
  await scrollTo('[data-tqc]'); await shot('c08-meter-ask');
  await js(`tqcDraft = __td; tqcuNoWorker = false; true`);

  /* 'chart' */
  await newSong('Made-Up Wrong Chart', WRONG, files.steady);
  await switchOn();
  const ch = await js(`({ ask: tqcuNow().res && tqcuNow().res.ask, text: (document.querySelector('[data-tqc-ask="chart"]') || {}).textContent || '', pub: document.querySelector('[data-tqs-pub]').disabled })`);
  ok(ch.ask === 'chart' && /Publish it as a chord sheet/.test(ch.text) && ch.pub && await noWarn(), `'chart': "${ch.text.slice(0, 100)}…", Publish off`);
  await scrollTo('[data-tqc]'); await shot('c09-chart-ask');

  /* a slowing end */
  await newSong('Made-Up Slowing Song', CHART, files.slowing);
  await switchOn();
  const un = await js(`({ u: tqcuNow().res && tqcuNow().res.unsure, text: (document.querySelector('[data-tqc-unsure]') || {}).textContent || '' })`);
  ok(un.u && /^Check bars \d+–\d+ by ear\./.test(un.text) && await noWarn(), `a slowing end: "${un.text.slice(0, 80)}…"`);
  await scrollTo('[data-tqc]'); await shot('c10-check-bars-by-ear');
  await click('[data-sb-act="tqc-listen"]');
  const lis = await waitFor(`!!(tqcuPlay && tqcuPlay.mode === 'listen' && tqcuPlay.audio.currentTime > 1)`, 8000);
  const at = await js(`({ t: tqcuPlay ? tqcuPlay.audio.currentTime : -1, stop: !!document.querySelector('[data-sb-act="tqc-listen-stop"]') })`);
  ok(lis && at.stop, `Listen there: the recording plays from before the stretch (${at.t.toFixed(1)} s), a Stop button`);
  await scrollTo('[data-tqc]'); await shot('c10b-listening-there');
  await js(`tqcuStopSound(); tqsDrop(); sbSel = null; teacherSbPaint(); true`);
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
