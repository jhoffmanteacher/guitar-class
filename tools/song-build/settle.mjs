/* tools/song-build/settle.mjs — THE FLAGS THE CODE SETTLES ITSELF (2026-12-21). On the first real run the first pass
   accepted 103 of Everlong's 104 flags, reading every one. A flag whose proposal is a standing rule, or that two
   independent measurements already agree on, now carries "settled": "<why>": it stays in FLAGS.json (the answers are
   bound to those bytes), decisions.json needs no answer for it, and FLAGS-OPEN.json lists only the others. The first
   pass may still answer a settled flag; its answer then wins. A flag of Jonathan's is never settled.
   Pure functions: nothing here reads or writes a file. */
import { parseChart } from '../song-chart.mjs';

/* an: analysis.json; chart: the chart's text. Returns the flags, the sure ones marked. */
export function settle(flags, { an, chart }) {
  const P = parseChart(chart);
  const chordsOnly = !P.rows.some(r => r.lyric && r.lyric.trim());
  const barsInDoubt = flags.some(f => ['meter', 'meter-sections', 'chart-lacks-bars', 'layout-disagrees', 'beat-level', 'tempo-change'].includes(f.kind));
  const notSung = new Map(flags.filter(f => f.kind === 'chart-not-sung').map(f => [f.evidence.line, f.id]));
  const why = {
    'language': f => f.evidence.whisper && f.evidence.whisper === f.proposed ? 'the singing was heard in the same language' : null,
    'title-artist': f => f.evidence.titleInChartHeader && f.evidence.artistInChartHeader ? 'both are in the chart\'s own header' : null,
    'audit-shift': () => 'a fixed step of apply: one shift, then the audit again',
    'chord-level': () => 'Jonathan\'s rule (2026-12-17), worked out from the chords',
    'cuss-masked': () => 'the console\'s own word list',
    'beat-map': f => (f.proposed === 'map' && f.evidence.maxGapMs >= 30) || (f.proposed === 'grid' && f.evidence.maxGapMs <= 8) ? 'the gap is far from the 15 ms line' : null,
    'section-start': f => barsInDoubt ? null : sectionSure(f, an),
    /* line and column of the word the chart already has the chord over: chart and record agree */
    'chord-word-unclear': f => f.evidence.chartHas ? 'the chart already has the chord over the word proposed' : null,
    'chord-word-missing': f => {
      const c = P.chords[f.evidence.chordIndex];
      return c && !(P.rows[c.row].lyric || '').trim() ? 'a chord line with no words: there is no lyric to add to' : null;
    },
    'sung-not-in-chart': () => chordsOnly ? 'a chords-only chart: the words are left out on purpose' : null,
    /* two matchers look for every chart line; the word-by-word one (chart-not-sung) keeps the question */
    'line-not-sung': f => f.evidence.line == null ? null : notSung.has(f.evidence.line) ? `${notSung.get(f.evidence.line)} asks about the same line` : 'the word-by-word match found the line sung',
  };
  return flags.map(f => {
    const w = f.owner === 'first-pass' && f.evidence && why[f.kind] ? why[f.kind](f) : null;
    return w ? { ...f, settled: w } : f;
  });
}

/* A section start is sure when its first chord lands on beat 1 of the bar with the bass on that chord, and something
   else marks the same bar: the bass changes there, or the section's singing starts within a bar of it. */
function sectionSure(f, an) {
  const bar = f.proposed, b = an.bars[bar - 1], before = an.bars[bar - 2];
  const m = /^first chord (\S+) at [\d.]+ s \(bar (\d+) beat 1\)/.exec(f.evidence.why || '');
  if (!b || !m || Number(m[2]) !== bar || !b.agree || !b.bassRoot || b.chart !== m[1]) return null;
  if (bar === 1) return null;   // where bar 1 lies is the whole song's place: always looked at
  const sung = /singing from [\d.]+ s \(bar (-?\d+) /.exec(f.evidence.why);
  if (sung && Math.abs(Number(sung[1]) - bar) <= 1) return 'the bass is on its first chord on beat 1, and its singing starts there';
  if (!sung && before && before.bassRoot && before.bassRoot !== b.bassRoot) return 'the bass moves to its first chord on beat 1 of that bar';
  return null;
}
export const openFlags = (flags) => flags.filter(f => !f.settled);
