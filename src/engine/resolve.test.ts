import { describe, it, expect } from 'vitest';
import { resolveMoments } from './resolve.ts';
import { rewriteScore } from './rewriter.ts';
import { computeHandReach } from '../reach/reachModel.ts';
import type { Moment, RewriteResult } from './types.ts';

describe('resolveMoments', () => {
  it('returns the original notes when nothing was rewritten', () => {
    const moment: Moment = {
      bar: 2,
      beatOffset: 1,
      right: { hand: 'right', beatOffset: 1, notes: [{ pitch: 60, durationBeats: 1 }, { pitch: 64, durationBeats: 2 }] },
      left: null,
    };
    const reach = computeHandReach(25, 'conventional');
    const resolved = resolveMoments(rewriteScore([moment], reach, reach, 'conventional'));
    expect(resolved).toEqual([moment]);
  });

  it('puts a handed-off note into the receiving hand with its own duration', () => {
    // C3 to C#5 is far wider than a 17 cm span. The lowest right-hand note moves to the left hand.
    const moment: Moment = {
      bar: 1,
      beatOffset: 0,
      right: {
        hand: 'right',
        beatOffset: 0,
        notes: [{ pitch: 48, durationBeats: 4 }, { pitch: 64, durationBeats: 1 }, { pitch: 67, durationBeats: 1 }],
      },
      left: null,
    };
    const reach = computeHandReach(17, 'conventional');
    const result = rewriteScore([moment], reach, reach, 'conventional');
    expect(result.moments[0]!.right!.moves.map(m => m.kind)).toContain('hand-off');

    const [resolved] = resolveMoments(result);
    expect(resolved!.left!.notes).toEqual([{ pitch: 48, durationBeats: 4 }]);
    expect(resolved!.left!.hand).toBe('left');
    expect(resolved!.right!.notes.map(n => n.pitch)).not.toContain(48);
  });

  it('keeps an empty moment as two null chords so it lines up with the result', () => {
    const result: RewriteResult = { moments: [{ bar: 3, beatOffset: 0, right: null, left: null }] };
    expect(resolveMoments(result)).toEqual([{ bar: 3, beatOffset: 0, right: null, left: null }]);
  });
});
