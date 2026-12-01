import { barName, moveLabel, moveReason, type Spelling } from '../engine/describe.ts';
import type { Hand, RewriteMove, ScoreTiming } from '../engine/types.ts';
import type { ChordBoxes } from './scoreLayout.ts';

/** One rewritten chord, as the screen shows it. */
export type StitchAnnotation = {
  /** `bar:beatOffset:hand` */
  id: string;
  bar: number;
  beatOffset: number;
  hand: Hand;
  moves: RewriteMove[];
  undone: boolean;
};

/** "roll, L.H. takes E4": the few words shown with a stitch. */
export function stitchLabel(annotation: StitchAnnotation, spelling: Spelling): string {
  return annotation.moves.map(m => moveLabel(m, spelling)).join(', ');
}

type StitchOverlayProps = {
  annotations: StitchAnnotation[];
  boxes: ChordBoxes;
  spelling: Spelling;
  /** Bar lengths, to tell which bar is the pickup. */
  timing?: ScoreTiming;
  selectedId: string | null;
  onSelect: (id: string) => void;
};

/** A cross-stitch drawn across the gap the rewrite closed. */
export function StitchGlyph() {
  return (
    <svg className="stitch-glyph" viewBox="0 0 24 16" aria-hidden="true" focusable="false">
      <path d="M2 8 C 6 2, 10 2, 12 8 S 18 14, 22 8" className="stitch-thread" />
      <path d="M6 3 L10 13 M14 3 L18 13" className="stitch-cross" />
    </svg>
  );
}

/**
 * Stitch marks above each rewritten chord on the score. Hovering a mark shows
 * the reasons; the change list next to the score has the same text and the
 * undo buttons. Undone changes have no mark.
 */
export default function StitchOverlay({ annotations, boxes, spelling, timing, selectedId, onSelect }: StitchOverlayProps) {
  return (
    <div className="stitch-layer">
      {annotations.map(a => {
        if (a.undone) return null;
        // OSMD draws a chord with a cross-staff note on one staff, so a chord that handed off a
        // note may be found under the other hand's id.
        const box = boxes.get(a.id) ?? boxes.get(`${a.bar}:${a.beatOffset}:${a.hand === 'right' ? 'left' : 'right'}`);
        if (!box) return null;
        const reasons = a.moves.map(m => moveReason(m, spelling));
        const label = `Stitched, ${barName(a.bar, timing)}, ${a.hand} hand: ${stitchLabel(a, spelling)}`;
        return (
          <span
            key={a.id}
            className={`stitch-mark${selectedId === a.id ? ' is-selected' : ''}`}
            style={{ left: box.x + box.width / 2, top: a.hand === 'right' ? box.y - 6 : box.y + box.height + 6 }}
            data-hand={a.hand}
            role="img"
            aria-label={label}
            onClick={e => {
              e.stopPropagation();
              onSelect(a.id);
            }}
          >
            <StitchGlyph />
            <span className="stitch-tip" role="presentation">
              <strong>{stitchLabel(a, spelling)}</strong>
              {reasons.map((r, i) => (
                <span key={i}>{r}</span>
              ))}
            </span>
          </span>
        );
      })}
    </div>
  );
}
