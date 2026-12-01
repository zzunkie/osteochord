import { barName, barNameCapital, moveReason, type Spelling } from '../engine/describe.ts';
import type { ScoreTiming } from '../engine/types.ts';
import { StitchGlyph, stitchLabel, type StitchAnnotation } from './StitchOverlay.tsx';

type ChangeListProps = {
  annotations: StitchAnnotation[];
  spelling: Spelling;
  /** Bar lengths, to tell which bar is the pickup. */
  timing?: ScoreTiming;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onUndo: (id: string) => void;
  onRedo: (id: string) => void;
};

const beatText = (beatOffset: number): string => `beat ${Math.round((beatOffset + 1) * 100) / 100}`;

/** Every change the stitch made, with its reasons and its own undo button. */
export default function ChangeList({ annotations, spelling, timing, selectedId, onSelect, onUndo, onRedo }: ChangeListProps) {
  if (annotations.length === 0) {
    return <p className="empty">No changes were needed.</p>;
  }
  return (
    <ul className="change-list">
      {annotations.map(a => (
        <li key={a.id} className={`change${a.undone ? ' is-undone' : ''}${selectedId === a.id ? ' is-selected' : ''}`}>
          <button
            type="button"
            className="change-main"
            aria-current={selectedId === a.id ? 'true' : undefined}
            onClick={() => onSelect(a.id)}
          >
            <span className="change-where">
              <StitchGlyph />
              {barNameCapital(a.bar, timing)}, {a.hand} hand, {beatText(a.beatOffset)}
              {a.undone && <span className="change-state">, undone</span>}
            </span>
            <span className="change-label">{stitchLabel(a, spelling)}</span>
            {a.moves.map((m, i) => (
              <span key={i} className="change-reason">
                {moveReason(m, spelling)}
              </span>
            ))}
          </button>
          {a.undone ? (
            <button
              type="button"
              className="button-small"
              aria-label={`Stitch ${barName(a.bar, timing)}, ${a.hand} hand again`}
              onClick={() => onRedo(a.id)}
            >
              Stitch again
            </button>
          ) : (
            <button
              type="button"
              className="button-small"
              aria-label={`Undo the change in ${barName(a.bar, timing)}, ${a.hand} hand`}
              onClick={() => onUndo(a.id)}
            >
              Undo
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
