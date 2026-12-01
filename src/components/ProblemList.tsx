import { useEffect, useId, useState } from 'react';
import { barNameCapital, heldNoteText, type Spelling } from '../engine/describe.ts';
import type { AssessedChord } from '../engine/xray.ts';
import type { Hand, MidiPitch, ScoreTiming } from '../engine/types.ts';
import { formatCm } from '../reach/reachModel.ts';

/** The chords of one bar and hand that share a status: too wide, or a stretch. */
export type ProblemBar = {
  bar: number;
  hand: Hand;
  status: 'strain' | 'unreachable';
  /** The chord to show when the item is chosen: the one that misses by most, else the first. */
  chordId: string;
  /** Chords in this bar and hand with this status. */
  chordCount: number;
  /** Largest shortfall in cm among the chords; at most 0.25 for a stretch. */
  shortfallCm: number;
  /** Notes the hand is still holding that widen the chosen chord; empty when held notes play no part. */
  held: MidiPitch[];
};

/**
 * Groups problem chords by bar, hand and status, in score order. A bar with
 * chords of both kinds gives one item of each. A chord the rewrite rolls is
 * not a problem: the hand moves across it.
 */
export function problemBars(chords: AssessedChord[]): ProblemBar[] {
  const out: ProblemBar[] = [];
  const index = new Map<string, ProblemBar>();
  for (const c of chords) {
    if (c.rolled || c.status === 'comfortable') continue;
    const key = `${c.bar}|${c.hand}|${c.status}`;
    const existing = index.get(key);
    if (!existing) {
      const item: ProblemBar = {
        bar: c.bar,
        hand: c.hand,
        status: c.status,
        chordId: c.id,
        chordCount: 1,
        shortfallCm: c.shortfallCm,
        held: c.held ?? [],
      };
      index.set(key, item);
      out.push(item);
      continue;
    }
    existing.chordCount += 1;
    if (c.shortfallCm > existing.shortfallCm) {
      existing.chordId = c.id;
      existing.shortfallCm = c.shortfallCm;
      existing.held = c.held ?? [];
    }
  }
  return out;
}

/**
 * "too wide, 1.4 cm short" or "a stretch": what the list says about a bar. A
 * problem that comes from a note the hand is still holding says which note.
 */
export function problemText(p: ProblemBar, spelling: Spelling = 'sharps'): string {
  const holding = p.held.length > 0 ? `, ${heldNoteText(p.held, spelling)}` : '';
  if (p.status === 'unreachable') return `too wide, ${formatCm(p.shortfallCm)} cm short${holding}`;
  return `a stretch, reachable with strain${holding}`;
}

const chordTotal = (items: ProblemBar[]) => items.reduce((sum, p) => sum + p.chordCount, 0);

type ProblemListProps = {
  problems: ProblemBar[];
  selectedId?: string | null;
  onSelect?: (chordId: string) => void;
  /** Text when there are no problems. */
  emptyText?: string;
  /** How black keys are spelled in the names of held notes. */
  spelling?: Spelling;
  /** Bar lengths, to tell which bar is the pickup. */
  timing?: ScoreTiming;
};

function Items({ problems, selectedId, onSelect, spelling, timing }: Required<Pick<ProblemListProps, 'problems'>> & Pick<ProblemListProps, 'selectedId' | 'onSelect' | 'spelling' | 'timing'>) {
  return (
    <ul className="problem-list">
      {problems.map(p => {
        const label = (
          <>
            <span className={`status-dot ${p.status}`} aria-hidden="true" />
            <span className="problem-where">
              {barNameCapital(p.bar, timing)}, {p.hand} hand
            </span>
            <span className="problem-what">
              {problemText(p, spelling)}
              {p.chordCount > 1 && `, ${p.chordCount} chords`}
            </span>
          </>
        );
        return (
          <li key={`${p.bar}|${p.hand}|${p.status}`} className={`problem ${p.status}`}>
            {onSelect ? (
              <button
                type="button"
                className={`problem-button${selectedId === p.chordId ? ' is-selected' : ''}`}
                aria-current={selectedId === p.chordId ? 'true' : undefined}
                onClick={() => onSelect(p.chordId)}
              >
                {label}
              </button>
            ) : (
              <span className="problem-button">{label}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The problem bars as real lists: the chords that are too wide first, under a
 * heading with their count, then the stretches in a section that starts
 * closed, so a long list of stretches does not bury the chords that are too
 * wide. Each item says its status in words.
 */
export default function ProblemList({
  problems,
  selectedId = null,
  onSelect,
  emptyText = 'No problem chords. This score fits your span.',
  spelling = 'sharps',
  timing,
}: ProblemListProps) {
  const tooWide = problems.filter(p => p.status === 'unreachable');
  const strain = problems.filter(p => p.status === 'strain');
  const selectedIsStrain = selectedId !== null && strain.some(p => p.chordId === selectedId);
  const [open, setOpen] = useState(false);
  const headingId = useId();

  // Choosing a stretch elsewhere (in the score) opens the section, so the chosen item can be seen.
  useEffect(() => {
    if (selectedIsStrain) setOpen(true);
  }, [selectedIsStrain, selectedId]);

  if (problems.length === 0) return <p className="empty">{emptyText}</p>;
  return (
    <div className="problems">
      {tooWide.length > 0 && (
        <section className="problem-group" aria-labelledby={headingId}>
          <h3 id={headingId} className="problem-heading unreachable">
            Too wide ({chordTotal(tooWide)})
          </h3>
          <Items problems={tooWide} selectedId={selectedId} onSelect={onSelect} spelling={spelling} timing={timing} />
        </section>
      )}
      {strain.length > 0 && (
        <details className="problem-group strain-group" open={open} onToggle={e => setOpen(e.currentTarget.open)}>
          <summary className="problem-heading strain">Reachable with strain ({chordTotal(strain)})</summary>
          <Items problems={strain} selectedId={selectedId} onSelect={onSelect} spelling={spelling} timing={timing} />
        </details>
      )}
    </div>
  );
}
