/* tools/song-build/place.mjs — WHICH WAY TO PLACE THE CHORDS (2026-12-21). song-analyze.py can lay the chart's chords
   on the record two ways: pulled toward the sung words (--words), or by the record's bass and chords alone
   (--no-whisper). When sections share their words and one is misheard, the sung-line match can jump to a later repeat
   and drag every chord after it along (Island in the Sun and Everlong, 2026-12-17; closed-loop case repeat-misheard).
   prepare runs the words way first; if that run shows any TROUBLE it runs the record way too and keeps the better one.

   The two are compared only on evidence both runs have, so neither wins by being unable to ask:
     off  bars whose bass on beat 1 is not the chart's chord (analysis.json bars[].agree)
     fit  chords that change on their own chart word as it is sung (song-words.mjs, the same alignment for both)
   Never on the number of flags: the record way cannot raise line-not-sung or word-vs-change at all.
   The record way is taken only when it is clearly better: the meter is the same, `off` falls by MIN_BARS and by
   MIN_SHARE of the song's bars, and `fit` does not fall. Otherwise the words way stays (Just Like Heaven: 30 bars off
   by the words, 32 by the record). Pure functions: nothing here reads or writes a file. */
export const MIN_BARS = 3, MIN_SHARE = 0.05;
const TROUBLE = ['line-not-sung', 'word-vs-change', 'chord-vs-bass', 'chart-lacks-bars'];

export const hasTrouble = (an) => (an.flags || []).some(f => TROUBLE.includes(f.kind));
export const measureOf = (an, counts) => ({ off: an.bars.filter(b => !b.agree).length, bars: an.bars.length, fit: counts.kept + counts.moved, meter: an.meter.beatsPerBar });
export function recordIsBetter(words, record) {
  const gain = words.off - record.off;
  return words.meter === record.meter && gain >= MIN_BARS && gain >= MIN_SHARE * words.bars && record.fit >= words.fit;
}
/* The third run (song-analyze.py --near) looks for each sung line only near where the record placed it: the record alone
   cannot tell a drum count-in from bar 1. It replaces the record's only when it is no worse on both measures. */
export const nearIsGood = (record, near) => near.meter === record.meter && near.off <= record.off && near.fit >= record.fit;
/* The one first-pass flag a switch raises. A question for Jonathan that only the dropped run asked is named, never
   lost silently. */
export function placedFlag(words, record, anWords, anRecord, by) {
  const asks = (an) => (an.flags || []).filter(f => f.owner === 'jonathan').map(f => f.kind);
  const kept = asks(anRecord), dropped = asks(anWords).filter(k => !kept.includes(k));
  return { kind: 'placed-by', proposed: 'record', confidence: dropped.length ? 0.6 : 0.8, owner: 'first-pass',
    question: `The chords were placed by ${by}, not by every sung word: ${words.off} of ${words.bars} bars disagreed with the bass by the words, ${record.off} of ${record.bars} this way. Keep it?`
      + (dropped.length ? ` The run by the words also asked Jonathan about: ${dropped.join(', ')} (work/analysis-words/analysis.txt). Check that this came from the misplaced chords; if the record does play something the chart lacks, move this up to him.` : ''),
    evidence: { by, byWords: words, chosen: record, droppedQuestions: dropped } };
}
