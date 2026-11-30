/**
 * Where chords sit on the rendered score, in CSS pixels relative to the score's
 * content box. Filled in by ScoreViewer after OSMD (or the piano roll) draws.
 */
export type Box = { x: number; y: number; width: number; height: number };

/** Chord id (`bar:beatOffset:hand`) → its box on screen. */
export type ChordBoxes = ReadonlyMap<string, Box>;

/** Distance from a point to a box, 0 when the point is inside. */
export function distanceToBox(px: number, py: number, box: Box): number {
  const dx = Math.max(box.x - px, 0, px - (box.x + box.width));
  const dy = Math.max(box.y - py, 0, py - (box.y + box.height));
  return Math.hypot(dx, dy);
}

/** The chord nearest to a point, if one is within `slop` pixels. */
export function chordAt(boxes: ChordBoxes, px: number, py: number, slop = 12): string | null {
  let best: string | null = null;
  let bestDistance = Infinity;
  for (const [id, box] of boxes) {
    const d = distanceToBox(px, py, box);
    if (d <= slop && d < bestDistance) {
      best = id;
      bestDistance = d;
    }
  }
  return best;
}

/** The smallest box around all the given boxes. */
export function unionBox(boxes: Box[]): Box | null {
  if (boxes.length === 0) return null;
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const b of boxes) {
    left = Math.min(left, b.x);
    top = Math.min(top, b.y);
    right = Math.max(right, b.x + b.width);
    bottom = Math.max(bottom, b.y + b.height);
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}
