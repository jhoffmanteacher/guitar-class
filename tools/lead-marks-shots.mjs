#!/usr/bin/env node
/* lead-marks-shots.mjs — the lead-technique marks on a practice card's TAB (LEAD MARKS, app/cards-lead.js;
   WORK-ORDER-solos.md S1). A made-up lick that lives ONLY here (never in class-activities.js): one bar per mark and a
   bar with all of them, plus a fast bar (sixteenths with pull-offs). The real card renderer (caCardBodyHtml, through
   tools/sim-app-page.mjs) draws it on a copy of ca-90 with its sections swapped for the lick; headless Chrome lays it
   out with the real styles.css at 1366x657 and measures every mark's box against every fret number's box.

     node tools/lead-marks-shots.mjs                 checks (about 10 s)
     node tools/lead-marks-shots.mjs --shots <dir>   also PNGs: English, Spanish, dark, the fast bar

   Checks (✓/✗): every mark kind drawn (bend, release, held bend, vibrato, hammer-on, pull-off, slide); no mark's box
   intersects a fret number's box ("0 of N"); the legend names exactly the marks used, in both languages; every other
   card's HTML has no mark and no legend. The wall: no request leaves 127.0.0.1. Exit 0 all pass, 1 a check failed,
   2 could not run. Not part of checks.mjs (Chrome). */
import { mkdtempSync, mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { appPage } from './sim-app-page.mjs';
import { WALL_FLAGS, wallPlaywright, browserSlot } from './chrome-wall.mjs';

const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const ROOT = resolve(opt('--root') || join(dirname(fileURLToPath(import.meta.url)), '..'));
const SHOTS = opt('--shots');
const OPEN = { E: 40, A: 45, D: 50, G: 55, B: 59, e: 64 };
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const N = (s, f, beats, x = {}) => ({ string: s, fret: f, note: NAMES[(OPEN[s] + f) % 12], midi: OPEN[s] + f, beats, ...x });
const R = beats => ({ rest: true, beats });

/* The lick, 4/4. Bars: bend; bend and release; held bend re-picked; vibrato; hammer-on and pull-off; slides; all of
   them; the fast bar. Amounts ½, full, 1½ all appear. */
const SECTIONS = [
  { label: 'Marks', notes: [
    N('G', 14, 2, { bend: 1 }), N('G', 12, 1), N('B', 15, 1, { bend: 0.5 }),
    N('B', 15, 2, { bend: 1, release: true }), N('G', 14, 1), N('G', 12, 1),
    N('B', 15, 1, { bend: 1 }), N('B', 15, 1, { bend: 1, prebend: true }), N('B', 15, 2, { bend: 1, prebend: true, release: true }),
    N('G', 14, 4, { vibrato: true }),
  ], rows: [3, 3, 3, 1] },
  { label: 'Legato', notes: [
    N('G', 12, 1), N('G', 14, 1, { into: 'h' }), N('G', 12, 1, { into: 'p' }), N('D', 14, 1),
    N('D', 12, 1), N('D', 14, 1, { into: 'slide' }), N('D', 12, 1, { into: 'slide' }), R(1),
    N('B', 15, 1, { bend: 1.5 }), N('G', 12, 1), N('G', 14, 1, { into: 'h' }), N('G', 12, 1, { into: 'p' }),
    N('G', 12, 1), N('G', 14, 1, { into: 'slide', bend: 1, release: true }), N('G', 14, 2, { vibrato: true, bend: 0.5 }),
  ], rows: [4, 4, 4, 3] },
  { label: 'Fast', notes: [
    N('B', 15, 0.25), N('B', 12, 0.25, { into: 'p' }), N('G', 14, 0.25), N('G', 12, 0.25, { into: 'p' }),
    N('B', 15, 0.25), N('B', 12, 0.25, { into: 'p' }), N('G', 14, 0.25), N('G', 12, 0.25, { into: 'p' }),
    N('D', 14, 0.25), N('D', 12, 0.25, { into: 'p' }), N('G', 12, 0.25), N('G', 14, 0.25, { into: 'h' }),
    N('B', 12, 0.25), N('B', 15, 0.25, { into: 'h' }), N('B', 15, 0.5, { bend: 1 }),
  ], rows: [12, 3] },
];

let failed = 0;
const say = (ok, m) => { console.log((ok ? '✓ ' : '✗ ') + m); if (!ok) failed++; };

function cardHtml(lang, sections){
  const page = appPage(ROOT, { local: lang === 'es' ? { 'gc-lang': 'es' } : {} });
  page.ctx.__secs = sections;
  return page.run(`(() => {
    const base = CLASS_ACTIVITIES.find(x => x.id === 'ca-90');
    const a = JSON.parse(JSON.stringify(base));
    a.id = 'ca-lead-fixture'; delete a.card.otherViews; delete a.recordingVersions; delete a.chordVersions; delete a.card.chordGrid;
    a.card.counts = false;
    let bar = 1;
    a.card.sections = __secs.map(s => { const beats = s.notes.reduce((x, n) => x + n.beats, 0); const S = { label: s.label, label_es: s.label, caption: s.label, caption_es: s.label, fromBar: bar, bars: Math.ceil(beats / 4), notes: s.notes, rows: s.rows }; bar += S.bars; return S; });
    return caCardBodyHtml(a);
  })()`);
}

async function main(){
  /* Every real card: no mark, no legend (nothing in class-activities.js carries a technique yet). */
  const p0 = appPage(ROOT);
  const others = p0.run(`CLASS_ACTIVITIES.filter(a => a.view === 'card').map(a => { let h = ''; try { h = caCardBodyHtml(a); } catch (e) { h = 'ERR ' + e.message; } return [a.id, /tab-tech|pc-tech-legend|has-tech/.test(h), /^ERR/.test(h)]; })`);
  say(others.length > 0 && others.every(x => !x[1] && !x[2]), `real cards with no mark and no legend: ${others.filter(x => !x[1] && !x[2]).length} of ${others.length}`);

  const html = { en: cardHtml('en', SECTIONS), es: cardHtml('es', SECTIONS), fastEn: cardHtml('en', [SECTIONS[2]]) };
  /* A real lead (solos S4): Maggot Brain's Lead part, its sections drawn as the card's own TAB. */
  const realLead = p0.run(`(() => { const a = JSON.parse(JSON.stringify(CLASS_ACTIVITIES.find(x => x.id === 'ca-93'))); const L = a.card.otherViews && a.card.otherViews.lead; if (!L) return ''; a.card.sections = L.sections; delete a.card.otherViews; return caCardBodyHtml(a); })()`);
  say(!!realLead, 'Maggot Brain (ca-93) has a Lead part to draw');
  if (realLead) html.mbLead = realLead;
  const legendOf = h => (h.match(/<p class="pc-tech-legend">([\s\S]*?)<\/p>/) || [])[1] || '';
  const enLeg = legendOf(html.en).match(/<span>/g) || [], esLeg = legendOf(html.es).match(/<span>/g) || [];
  say(enLeg.length === 6 && esLeg.length === 6, `legend lines: EN ${enLeg.length}, ES ${esLeg.length} (want 6: bend, release, vibrato, hammer-on, pull-off, slide)`);
  say(/½ = 1 fret higher, full = 2 frets higher, 1½ = 3 frets higher/.test(html.en) && /½ = 1 traste más agudo, 1 = 2 trastes más agudo/.test(html.es), 'legend names the amounts used, in order, both languages');
  say(!/>full</.test(html.es) && /tab-tech-amt">1</.test(html.es), 'Spanish amount reads "1", not "full"');
  const legHalf = cardHtml('en', [{ label: 'x', notes: [N('G', 14, 4, { vibrato: true })], rows: [1] }]);
  say(legendOf(legHalf).match(/<span>/g).length === 1 && /Vibrato/.test(legendOf(legHalf)), 'a part with only vibrato: legend names only vibrato');

  /* A muted note (mute: true, 2026-12-30): X where its fret number goes, one legend line, the X on its button's data. */
  const mutedCard = cardHtml('en', [{ label: 'Muted', notes: [N('D', 5, 1), N('D', 5, 1, { mute: true }), N('D', 5, 1, { mute: true }), N('D', 7, 1)], rows: [4] }]);
  const mutedEs = cardHtml('es', [{ label: 'Muted', notes: [N('D', 5, 1), N('D', 5, 1, { mute: true })], rows: [2] }]);
  const xs = (mutedCard.match(/<span class="tab-fret">X<\/span>/g) || []).length, fives = (mutedCard.match(/<span class="tab-fret">5<\/span>/g) || []).length;
  say(xs === 2 && fives === 1, `muted notes draw X where the fret number goes: ${xs} of 2 (and the fretted 5 still reads 5: ${fives} of 1)`);
  say((legendOf(mutedCard).match(/<span>/g) || []).length === 1 && /Muted note/.test(legendOf(mutedCard)) && /Nota apagada/.test(legendOf(mutedEs)), 'a part with only muted notes: the legend names only the muted note, in both languages');
  say((mutedCard.match(/data-tech="\{&quot;mute&quot;:true\}"/g) || []).length === 2, 'a tap on a muted note sounds it muted (its button carries mute)');
  html.muted = mutedCard;

  /* A tap on a lead note sounds its technique (LEAD SOUNDS, app/audio-ui.js): its button carries data-tech. */
  const techNotes = SECTIONS.reduce((x, S) => x + S.notes.filter(n => !n.rest && ['bend', 'release', 'prebend', 'vibrato', 'into'].some(k => k in n)).length, 0);
  const techAttrs = [...html.en.matchAll(/data-tech="([^"]*)"/g)].map(m => JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')));
  say(techAttrs.length === techNotes && techAttrs.filter(o => o.into).every(o => Number.isFinite(o.from)), `note buttons carrying their technique: ${techAttrs.length} of ${techNotes}; every hammer-on, pull-off and slide knows the note it comes from`);
  const out = mkdtempSync(join(tmpdir(), 'lead-marks-'));
  copyFileSync(join(ROOT, 'styles.css'), join(out, 'styles.css'));
  const doc = body => `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="styles.css"><style>body{margin:0;padding:16px;background:var(--bg)}</style></head><body><main class="main" style="max-width:1100px;margin:0 auto">${body}</main></body></html>`;
  for (const [k, h] of Object.entries(html)) writeFileSync(join(out, k + '.html'), doc(h));

  const require = createRequire(import.meta.url);
  let pw; try { pw = require('playwright'); } catch { console.log('✗ playwright not found'); process.exit(2); }
  const release = await browserSlot('lead-marks-shots');
  const browser = await pw.chromium.launch({ args: [...WALL_FLAGS, '--no-sandbox'], executablePath: process.env.CHROME || undefined });
  const { createServer } = await import('node:http');
  const { readFileSync } = await import('node:fs');
  const srv = createServer((q, r) => { const f = join(out, (q.url || '/').split('?')[0]); try { const b = readFileSync(f); r.writeHead(200, { 'content-type': f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  try {
    for (const [k, scheme] of [['en', 'light'], ['es', 'light'], ['en', 'dark'], ['fastEn', 'light'], ['muted', 'light'], ...(html.mbLead ? [['mbLead', 'light']] : [])]) {
      const ctx = await browser.newContext({ viewport: { width: 1366, height: 657 }, deviceScaleFactor: SHOTS ? 2 : 1, colorScheme: scheme });
      const wall = await wallPlaywright(ctx, 'lead-marks-shots');
      const page = await ctx.newPage();
      await page.goto(`http://127.0.0.1:${port}/${k}.html`);
      const m = await page.evaluate(() => {
        document.querySelectorAll('.tab-page[hidden]').forEach(p => p.hidden = false);
        const box = e => e.getBoundingClientRect();
        const hit = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
        const frets = [...document.querySelectorAll('.tab-fret')].map(box);
        const marks = [...document.querySelectorAll('.tab-tech, .tab-tech-amt, .tab-tech-arc-lab')];
        const kinds = {};
        marks.forEach(e => e.classList.forEach(c => { if (/^tab-tech-/.test(c)) kinds[c] = (kinds[c] || 0) + 1; }));
        let bad = 0;
        marks.forEach(e => { const b = box(e); if (b.width && frets.some(f => hit(b, f))) bad++; });
        const legend = document.querySelector('.pc-tech-legend');
        return { bad, marks: marks.length, frets: frets.length, kinds, legendH: legend ? Math.round(box(legend).height) : 0, wide: document.documentElement.scrollWidth <= document.documentElement.clientWidth };
      });
      const want = k === 'muted' ? [] : k === 'fastEn' ? ['tab-tech-bend', 'tab-tech-arc'] : k === 'mbLead' ? ['tab-tech-bend', 'tab-tech-release', 'tab-tech-vib', 'tab-tech-arc', 'tab-tech-slide'] : ['tab-tech-bend', 'tab-tech-release', 'tab-tech-hold', 'tab-tech-vib', 'tab-tech-arc', 'tab-tech-slide'];
      say(want.every(c => m.kinds[c] > 0) && (k !== 'muted' || m.marks === 0), `${k}/${scheme}: drawn ${k === 'muted' ? 'no mark beside an X' : ''}${want.map(c => c.replace('tab-tech-', '') + ' ' + (m.kinds[c] || 0)).join(', ')}`);
      say(m.bad === 0, `${k}/${scheme}: marks over a fret number: ${m.bad} of ${m.marks} marks (${m.frets} fret numbers)`);
      say(m.wide, `${k}/${scheme}: no sideways scroll`);
      if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, `lead-marks-${k}-${scheme}-1366.png`), fullPage: true }); }
      const w = await wall.finish(0);
      say(!wall.outside || !wall.outside.length, `${k}/${scheme}: the wall held (no request left 127.0.0.1)`);
      void w;
      await ctx.close();
    }
  } finally { srv.close(); await browser.close(); release(); }
  console.log(failed ? `✗ ${failed} failed` : '✓ all passed');
  process.exit(failed ? 1 : 0);
}
main().catch(e => { console.log('✗ could not run: ' + (e && e.stack || e)); process.exit(2); });
