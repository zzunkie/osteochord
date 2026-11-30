import type { AssessedChord } from '../engine/xray.ts';
import type { Hand } from '../engine/types.ts';

/** One bar and hand with at least one chord that is a stretch or too wide. */
export type ProblemBar = {
  bar: number;
  hand: Hand;
  worstStatus: 'strain' | 'unreachable';
  /** The chord to show when the item is chosen: the widest of the worst ones. */
  chordId: string;
  /** Chords in this bar and hand that are a stretch or too wide. */
  chordCount: number;
  /** Largest shortfall in cm among the chords that are too wide; 0 for a stretch. */
  shortfallCm: number;
};

/**
 * Groups problem chords by bar and hand, in score order. A chord the rewrite
 * rolls is not a problem: the hand moves across it.
 */
export function problemBars(chords: AssessedChord[]): ProblemBar[] {
  const out: ProblemBar[] = [];
  const index = new Map<string, ProblemBar>();
  for (const c of chords) {
    if (c.rolled || c.status === 'comfortable') continue;
    const key = `${c.bar}|${c.hand}`;
    const existing = index.get(key);
    if (!existing) {
      const item: ProblemBar = {
        bar: c.bar,
        hand: c.hand,
        worstStatus: c.status,
        chordId: c.id,
        chordCount: 1,
        shortfallCm: c.shortfallCm,
      };
      index.set(key, item);
      out.push(item);
      continue;
    }
    existing.chordCount += 1;
    const worse = c.status === 'unreachable' && existing.worstStatus === 'strain';
    if (worse || (c.status === existing.worstStatus && c.shortfallCm > existing.shortfallCm)) {
      existing.worstStatus = c.status;
      existing.chordId = c.id;
      existing.shortfallCm = c.shortfallCm;
    }
  }
  return out;
}

/** "too wide, 1.4 cm short" or "a stretch": what the list says about a bar. */
export function problemText(p: ProblemBar): string {
  if (p.worstStatus === 'unreachable') return `too wide, ${p.shortfallCm.toFixed(1)} cm short`;
  return 'a stretch, reachable with strain';
}

type ProblemListProps = {
  problems: ProblemBar[];
  selectedId?: string | null;
  onSelect?: (chordId: string) => void;
  /** Text when there are no problems. */
  emptyText?: string;
};

/** The problem bars as a real list. Each item says its status in words. */
export default function ProblemList({
  problems,
  selectedId = null,
  onSelect,
  emptyText = 'No problem chords. This score fits your span.',
}: ProblemListProps) {
  if (problems.length === 0) return <p className="empty">{emptyText}</p>;
  return (
    <ul className="problem-list">
      {problems.map(p => {
        const label = (
          <>
            <span className={`status-dot ${p.worstStatus}`} aria-hidden="true" />
            <span className="problem-where">
              Bar {p.bar}, {p.hand} hand
            </span>
            <span className="problem-what">
              {problemText(p)}
              {p.chordCount > 1 && `, ${p.chordCount} chords`}
            </span>
          </>
        );
        return (
          <li key={`${p.bar}|${p.hand}`} className={`problem ${p.worstStatus}`}>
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
