/* ══ LEAD MARKS — bends, vibrato, slides, hammer-ons and pull-offs on a TAB ══
   A lead part (a card's otherViews.lead, or any card note) may carry technique fields on a SINGLE note
   (docs/class-activities-schema.md, CARD, "Lead technique"; checks.mjs 1bf validates them through
   tools/lead-tech.mjs). `midi` and `fret` stay the FRETTED place; the fields only add to it:
     bend: 0.5 | 1 | 1.5 | 2   whole steps the string is pushed (½ = 1 fret higher, 1 "full" = 2 frets higher)
     release: true             the bend comes back down inside this note
     prebend: true             the string is bent before the note is picked (a held bend re-picked is one too)
     vibrato: true             the pitch wobbles
     into: 'h' | 'p' | 'slide' how this note is reached from the note before it on the same string: hammer-on,
                               pull-off, or slide; no new pick
     mute: true                a muted note (2026-12-30): the hand touches the string and does not press. The TAB
                               shows X where the fret number goes (renderTabSystem); it carries no other field
   renderTabSystem (app/tab.js) calls tabTechHtml() for a note that has any of them, so a TAB with none (every
   card before 2026-12-17) draws exactly as before. The marks sit in the note's own cell, absolutely placed
   (styles.css "LEAD MARKS"), so they never move a fret number off its beat. pcTabHtml (app/cards.js) adds one
   legend line under a TAB that uses any mark (pcLeadLegendHtml), naming only the marks it uses.
   The model: the reel Jonathan sent 2026-12-16 (/mnt/project-files/solo-animation-reference/). The ideas,
   in the site's own TAB style. Work order: /mnt/project-files/playalong-builder/WORK-ORDER-solos.md (S1). */

const TAB_TECH_FIELDS = ['bend', 'release', 'prebend', 'vibrato', 'into', 'mute'];

function tabHasTech(n){
  return !!n && !n.rest && !Array.isArray(n.frets) && TAB_TECH_FIELDS.some(k => n[k] !== undefined);
}

/* The amount over a bend arrow: "full" for one whole step (Spanish "1": no new word), else ½, 1½, 2. */
function tabBendLabel(b){
  if(b === 1) return t('tab.bendFull');
  if(b === 0.5) return '½';
  if(b === 1.5) return '1½';
  return String(b);
}

const TAB_ARROW_UP = '<svg class="tab-tech-svg" viewBox="0 0 12 18" aria-hidden="true"><path d="M1 17 C 6 16, 8 10, 8 3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 6 L8 1.5 L11 6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
const TAB_ARROW_STRAIGHT = '<svg class="tab-tech-svg" viewBox="0 0 12 18" aria-hidden="true"><path d="M6 17 L6 3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3 6 L6 1.5 L9 6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
const TAB_ARROW_DOWN = '<svg class="tab-tech-svg" viewBox="0 0 12 18" aria-hidden="true"><path d="M1 2 C 6 2, 8 8, 8 15" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 12 L8 16.5 L11 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
const TAB_WAVE = '<svg class="tab-tech-wave-svg" viewBox="0 0 120 6" width="120" height="6" aria-hidden="true"><path d="M0 3 q 2.5 -3 5 0 t 5 0 t 5 0 t 5 0 t 5 0 t 5 0 t 5 0 t 5 0 t 5 0 t 5 0 t 5 0 t 5 0 t 5 0 t 5 0 t 5 0 t 5 0 t 5 0 t 5 0 t 5 0 t 5 0 t 5 0 t 5 0 t 5 0 t 5 0" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';

/* The marks for one note's cell. prev = the note sounded before it (null at the start of a section),
   prevSpan = how many grid columns that note takes (1 unless the TAB is laid out in time),
   prevInRow = whether that note is in this row (an arc or a slide across a row break starts at the row's edge),
   next = the note after it, for a held bend. */
function tabTechHtml(n, prev, prevSpan, prevInRow, next){
  if(!tabHasTech(n)) return '';
  const out = [];
  let x = 14;   // px right of the cell's centre where the next mark after the fret number starts
  if(n.bend){
    out.push(`<span class="tab-tech tab-tech-bend" style="left:calc(50% + ${x}px)">${n.prebend ? TAB_ARROW_STRAIGHT : TAB_ARROW_UP}<span class="tab-tech-amt">${escHtml(tabBendLabel(n.bend))}</span></span>`);
    x += 11;
    if(n.release){
      out.push(`<span class="tab-tech tab-tech-release" style="left:calc(50% + ${x}px)">${TAB_ARROW_DOWN}</span>`);
      x += 12;
    } else if((n.beats || 1) >= 2 || (next && next.bend && next.prebend && next.string === n.string && next.fret === n.fret)){
      /* Held bent: a dashed line at the arrow's height to the end of the cell. */
      out.push(`<span class="tab-tech tab-tech-hold" style="left:calc(50% + ${x}px)"></span>`);
    }
  }
  if(n.vibrato){
    out.push(`<span class="tab-tech tab-tech-vib" style="left:calc(50% + ${x}px)">${TAB_WAVE}</span>`);
  }
  if(n.into && prev){
    const span = Math.max(1, prevSpan || 1);
    if(n.into === 'slide'){
      const up = n.fret > prev.fret;
      out.push(`<span class="tab-tech tab-tech-slide${up ? ' up' : ' down'}"><svg class="tab-tech-svg" viewBox="0 0 16 10" preserveAspectRatio="none" aria-hidden="true"><path d="${up ? 'M1 9 L15 1' : 'M1 1 L15 9'}" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></span>`);
    } else {
      const lab = n.into === 'h' ? 'h' : 'p';
      const pos = prevInRow ? `left:calc(50% - ${span * 100}% + 15px);width:calc(${span * 100}% - 30px)` : 'left:-4px;width:calc(50% - 15px)';
      out.push(`<span class="tab-tech tab-tech-arc${prevInRow ? '' : ' open'}" style="${pos}"><span class="tab-tech-arc-lab">${lab}</span></span>`);
    }
  }
  return out.join('');
}

/* Which marks a list of notes uses, for the legend. */
function tabTechUsed(notes){
  const u = { bend: new Set(), release: false, vibrato: false, h: false, p: false, slide: false, mute: false };
  (notes || []).forEach(n => {
    if(!tabHasTech(n)) return;
    if(n.bend) u.bend.add(n.bend);
    if(n.release) u.release = true;
    if(n.vibrato) u.vibrato = true;
    if(n.into === 'h') u.h = true;
    if(n.into === 'p') u.p = true;
    if(n.into === 'slide') u.slide = true;
    if(n.mute) u.mute = true;
  });
  return u;
}

/* One plain line under a lead TAB naming the marks it uses; '' when it uses none. */
function pcLeadLegendHtml(L){
  const notes = [];
  (L && L.sections || []).forEach(S => { if(!S.grid) (S.notes || []).forEach(n => notes.push(n)); });
  const u = tabTechUsed(notes);
  const parts = [];
  if(u.bend.size){
    const amts = [0.5, 1, 1.5, 2].filter(b => u.bend.has(b)).map(b => t(b === 0.5 ? 'tab.legendBendAmt1' : 'tab.legendBendAmt', { amt: tabBendLabel(b), n: b * 2 }));
    parts.push(t('tab.legendBend', { amts: amts.join(', ') }));
  }
  if(u.release) parts.push(t('tab.legendRelease'));
  if(u.vibrato) parts.push(t('tab.legendVibrato'));
  if(u.h) parts.push(t('tab.legendHammer'));
  if(u.p) parts.push(t('tab.legendPull'));
  if(u.slide) parts.push(t('tab.legendSlide'));
  if(u.mute) parts.push(t('tab.legendMute'));
  return parts.length ? `<p class="pc-tech-legend">${parts.map(p => `<span>${escHtml(p)}</span>`).join('')}</p>` : '';
}

/* What a tap on the note sounds (playNoteShaped, app/audio-ui.js): the note's technique and, for a slide, the
   pitch it slides from. */
function tabTechData(n, prev){
  const o = {};
  TAB_TECH_FIELDS.forEach(k => { if(n[k] !== undefined) o[k] = n[k]; });
  if(n.into && prev && !prev.rest && !Array.isArray(prev.frets) && Number.isFinite(Number(prev.midi))) o.from = Number(prev.midi);
  return o;
}
