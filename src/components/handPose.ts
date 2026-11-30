/**
 * Where the bones of the skeleton hand go for one chord, in cm on the
 * keyboard seen from above (x along the keys, y from the back of the keys
 * towards the player).
 *
 * Key positions come from src/reach/geometry.ts and the reach limits from
 * src/reach/reachModel.ts; this file only places bones. Pure, no DOM.
 *
 * The hand is laid out as a right hand (thumb towards low notes). A left hand
 * is the mirror image, so it is laid out with x negated and flipped back.
 * The little finger stays on its note (the melody in the right hand, the bass
 * in the left), so when a chord is too wide it is the thumb that falls short.
 */

import { isWhiteKey, keyCenterPositionCm } from '../reach/geometry.ts';
import { maxCenterToCenterCm } from '../reach/reachModel.ts';
import type { Hand, HandReach, KeyboardSize, MidiPitch, ReachStatus } from '../engine/types.ts';

export type Point = { x: number; y: number };

/** Lengths of a white and a black key, in cm. Key length does not change on reduced-width keyboards. */
export const WHITE_KEY_LENGTH_CM = 14.5;
export const BLACK_KEY_LENGTH_CM = 9.5;

/** Where a fingertip lands on a key, from the back of the keys. */
const TIP_Y = { white: 11.4, black: 7.0 };
/** The thumb is shorter and lands nearer the front of the key. */
const THUMB_TIP_Y = { white: 12.8, black: 8.4 };

export type FingerPose = {
  /** Thumb: CMC, MCP, IP, tip. Other fingers: base of metacarpal, MCP, PIP, DIP, tip. */
  joints: Point[];
  /** The finger presses a key. */
  played: boolean;
  /** The finger was meant for a key it cannot reach. */
  short: boolean;
};

export type KeyMark = { pitch: MidiPitch; state: 'pressed' | 'missed' | 'rolled' };

export type HandPose = {
  hand: Hand;
  /** Thumb first, little finger last. */
  fingers: FingerPose[];
  /** Centres and radii of the eight carpal bones: the distal row (trapezium to hamate), then the proximal row. */
  carpals: { x: number; y: number; rx: number; ry: number }[];
  /** The ends of the radius (thumb side) and the ulna, wrist end first. Only the last few cm show. */
  forearm: [Point, Point][];
  /** Soft-tissue outline of the palm. */
  palm: Point[];
  keys: KeyMark[];
  /** The tendon line between thumb tip and little-finger tip, and how slack it is (cm of sag). */
  web: { from: Point; to: Point; sag: number };
  /** When the chord is too wide: where the thumb ends and where its key is. */
  gap: { from: Point; to: Point } | null;
  /** Hairline cracks, each a polyline. */
  cracks: Point[][];
  /** Where the view should centre, in cm. */
  focusX: number;
  /** Bones that carry the cracks: [finger, bone index]. Bone 0 is the metacarpal. */
  crackedBones: [number, number][];
  /** How far the thumb-to-top-finger stretch is towards the hand's limit: 0 at rest, 1 at the limit. */
  stretch: number;
};

export type PoseInput = {
  pitches: MidiPitch[];
  hand: Hand;
  reach: HandReach;
  keyboard: KeyboardSize;
  status: ReachStatus;
  /** The rewrite rolls the chord: the hand plays its notes one after another. */
  rolled: boolean;
};

/** Rest positions of the fingertips relative to the hand centre, at a 20 cm span. */
const REST_TIP_X = [-6.4, -3.2, -1.0, 1.1, 3.1];
/** Knuckle (MCP) positions relative to the hand centre. */
const KNUCKLE_X = [0, -3.6, -1.2, 1.15, 3.4];
/** How far each knuckle sits behind the knuckle line (towards the wrist). */
const KNUCKLE_DROP = [0, 0.35, 0, 0.3, 1.0];
/** Bases of the metacarpals on the carpal block. */
const BASE_X = [0, -1.15, 0.05, 1.05, 1.85];
/** Finger length from knuckle to tip, at a 20 cm span. */
const FINGER_LEN = [0, 7.0, 7.8, 7.3, 5.9];
/** Where the joints divide a finger: MCP→PIP→DIP→tip. */
const PHALANX_SPLIT = [0.46, 0.76];
/** Where the joints divide the thumb: CMC→MCP→IP→tip. */
const THUMB_SPLIT = [0.42, 0.74];

/**
 * Chooses a finger (0 = thumb … 4 = little) for each note, low to high in the
 * hand's own direction. The thumb takes the first note and the top finger
 * depends on how wide the chord is, as a teacher would finger it.
 */
export function assignFingers(semitoneSpan: number, count: number): number[] {
  if (count <= 0) return [];
  if (count === 1) return [2];
  const n = Math.min(count, 5);
  let top = semitoneSpan >= 8 ? 4 : semitoneSpan >= 6 ? 3 : semitoneSpan >= 3 ? 2 : 1;
  top = Math.max(top, n - 1);
  const fingers = [0];
  for (let k = 1; k < n - 1; k++) {
    const ideal = Math.round((k / (n - 1)) * top);
    const min = fingers[k - 1]! + 1;
    const max = top - (n - 1 - k);
    fingers.push(Math.min(max, Math.max(min, ideal)));
  }
  fingers.push(top);
  return fingers;
}

/** Up to five notes the fingers play: the outer two and evenly spaced inner ones. */
function pickPlayed<T>(sorted: T[]): T[] {
  if (sorted.length <= 5) return sorted;
  const last = sorted.length - 1;
  return [0, 1, 2, 3, 4].map(i => sorted[Math.round((i / 4) * last)]!);
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpPoint = (a: Point, b: Point, t: number): Point => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });

/** A small zigzag across a bone, at fraction `at` of the way from p to q. */
function crackAcross(p: Point, q: Point, at: number, width: number, seed: number): Point[] {
  const c = lerpPoint(p, q, at);
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const pts: Point[] = [];
  const steps = 5;
  for (let i = 0; i <= steps; i++) {
    const across = (i / steps - 0.5) * width * 1.6;
    const jitter = ((((seed * 7 + i * 13) % 5) - 2) / 2) * 0.12 + (i % 2 === 0 ? -0.1 : 0.1);
    pts.push({ x: c.x + nx * across + ux * jitter, y: c.y + ny * across + uy * jitter });
  }
  return pts;
}

/** Lays out the hand for a chord. With no notes, the hand rests at middle C (right) or C3 (left). */
export function computeHandPose(input: PoseInput): HandPose {
  const { hand, reach, keyboard, status, rolled } = input;
  const sign = hand === 'right' ? 1 : -1;
  const s = Math.max(0.6, Math.min(1.5, reach.justReachableCm / 20));
  const unique = [...new Set(input.pitches)].sort((a, b) => a - b);
  // In the hand's own direction: thumb first.
  const ordered = hand === 'right' ? unique : [...unique].reverse();
  const localX = (p: MidiPitch) => sign * keyCenterPositionCm(p, keyboard);
  // With more than five notes, the fingers take five; the other keys are still marked.
  const played = pickPlayed(ordered);

  const tipX: (number | null)[] = [null, null, null, null, null];
  const tipY: number[] = [0, 0, 0, 0, 0];
  const target: (MidiPitch | null)[] = [null, null, null, null, null];
  const fingers = assignFingers(played.length > 1 ? Math.abs(played[played.length - 1]! - played[0]!) : 0, played.length);
  played.forEach((p, i) => {
    const f = fingers[i]!;
    target[f] = p;
    tipX[f] = localX(p);
    const white = isWhiteKey(p);
    tipY[f] = f === 0 ? (white ? THUMB_TIP_Y.white : THUMB_TIP_Y.black) : white ? TIP_Y.white : TIP_Y.black;
  });

  // The little finger (or top finger) keeps its note; the thumb side is limited by the reach.
  let gap: HandPose['gap'] = null;
  const keys: KeyMark[] = unique.map(pitch => ({ pitch, state: rolled ? 'rolled' : 'pressed' }));
  const short = [false, false, false, false, false];
  const topFinger = fingers[fingers.length - 1] ?? 2;
  if (played.length > 1 && (status === 'unreachable' || rolled)) {
    const anchor = tipX[topFinger]!;
    const limit = anchor - maxCenterToCenterCm(reach);
    for (let f = 0; f < topFinger; f++) {
      const x = tipX[f];
      if (x === null || x >= limit - 1e-9) continue;
      if (!rolled) {
        short[f] = true;
        if (f === 0) {
          gap = { from: { x: limit, y: tipY[0]! }, to: { x, y: tipY[0]! } };
        }
        const pitch = target[f]!;
        const mark = keys.find(k => k.pitch === pitch);
        if (mark) mark.state = 'missed';
      }
      tipX[f] = limit + f * 0.9 * s;
    }
  }

  // Hand centre: the best fit of the played tips to their rest positions.
  const fitted = [0, 1, 2, 3, 4].filter(f => tipX[f] !== null);
  let cx: number;
  if (fitted.length === 0) {
    cx = localX(hand === 'right' ? 60 : 48);
  } else {
    cx = fitted.reduce((sum, f) => sum + tipX[f]! - REST_TIP_X[f]! * s, 0) / fitted.length;
  }

  // Fingers without a note hover between their neighbours, lifted (shorter from above).
  const knuckleY = TIP_Y.white + 7.4 * s * 0.86;
  const spreadTips = tipX[4] !== null && tipX[1] !== null ? (tipX[4]! - tipX[1]!) / (6.3 * s) : 1;
  const spread = 1 + (Math.max(0.85, Math.min(1.6, spreadTips)) - 1) * 0.6;
  const knuckle = (f: number): Point => ({ x: cx + KNUCKLE_X[f]! * s * spread, y: knuckleY + KNUCKLE_DROP[f]! * s });

  for (let f = 0; f < 5; f++) {
    if (tipX[f] !== null) continue;
    const below = [...Array(f).keys()].reverse().find(g => tipX[g] !== null);
    const above = [f + 1, f + 2, f + 3, f + 4].find(g => g < 5 && tipX[g] !== null);
    let x: number;
    if (below !== undefined && above !== undefined) {
      x = lerp(tipX[below]!, tipX[above]!, (f - below) / (above - below));
    } else {
      x = cx + REST_TIP_X[f]! * s * spread;
      if (below !== undefined) x = Math.max(x, tipX[below]! + 1.6 * s * (f - below));
      if (above !== undefined) x = Math.min(x, tipX[above]! - 1.6 * s * (above - f));
    }
    tipX[f] = x;
    tipY[f] = f === 0 ? THUMB_TIP_Y.white + 1.6 * s : knuckle(f).y - FINGER_LEN[f]! * s * 0.62;
  }

  const fingerPoses: FingerPose[] = [];
  // Thumb
  {
    // The thumb's metacarpal starts at the trapezium, at the thumb-side corner of the carpal block.
    const cmc: Point = { x: cx - 2.45 * s, y: knuckleY + 6.05 * s };
    const tip: Point = { x: tipX[0]!, y: tipY[0]! };
    const bend = (q: Point, amount: number): Point => {
      const dx = tip.x - cmc.x;
      const dy = tip.y - cmc.y;
      const len = Math.hypot(dx, dy) || 1;
      // Bow the thumb outwards, away from the palm.
      return { x: q.x + (dy / len) * amount, y: q.y - (dx / len) * amount };
    };
    const mcp = bend(lerpPoint(cmc, tip, THUMB_SPLIT[0]!), 0.55 * s);
    const ip = bend(lerpPoint(cmc, tip, THUMB_SPLIT[1]!), 0.35 * s);
    fingerPoses.push({ joints: [cmc, mcp, ip, tip], played: target[0] !== null, short: short[0]! });
  }
  for (let f = 1; f < 5; f++) {
    const base: Point = { x: cx + BASE_X[f]! * s, y: knuckleY + 5.9 * s };
    let mcp = knuckle(f);
    const tip: Point = { x: tipX[f]!, y: tipY[f]! };
    // A finger is only so long: when its key is farther, the knuckle moves sideways towards it
    // (the palm spreads), by at most 1.6 cm; the metacarpals stay close to parallel.
    const reachLen = FINGER_LEN[f]! * s * 1.12;
    const dy = tip.y - mcp.y;
    const dx = tip.x - mcp.x;
    if (Math.hypot(dx, dy) > reachLen) {
      const want = Math.sqrt(Math.max(0, reachLen * reachLen - dy * dy));
      const shift = Math.min(Math.abs(dx) - want, 1.6 * s);
      mcp = { x: mcp.x + Math.sign(dx) * shift, y: mcp.y };
    }
    const pip = lerpPoint(mcp, tip, PHALANX_SPLIT[0]!);
    const dip = lerpPoint(mcp, tip, PHALANX_SPLIT[1]!);
    fingerPoses.push({ joints: [base, mcp, pip, dip, tip], played: target[f] !== null, short: short[f]! });
  }

  // Carpal bones: a compact block of two rows of four, just behind the metacarpal bases.
  // Distal row: trapezium (under the thumb), trapezoid, capitate, hamate.
  // Proximal row: scaphoid, lunate, triquetrum, pisiform.
  const distalY = knuckleY + 6.55 * s;
  const proximalY = distalY + 1.05 * s;
  const carpals = [
    { x: cx - 1.95 * s, y: distalY + 0.05 * s, rx: 0.62 * s, ry: 0.5 * s },
    { x: cx - 0.95 * s, y: distalY - 0.05 * s, rx: 0.45 * s, ry: 0.46 * s },
    { x: cx + 0.15 * s, y: distalY, rx: 0.62 * s, ry: 0.56 * s },
    { x: cx + 1.4 * s, y: distalY - 0.05 * s, rx: 0.6 * s, ry: 0.52 * s },
    { x: cx - 1.55 * s, y: proximalY, rx: 0.72 * s, ry: 0.46 * s },
    { x: cx - 0.2 * s, y: proximalY + 0.1 * s, rx: 0.6 * s, ry: 0.48 * s },
    { x: cx + 1.0 * s, y: proximalY, rx: 0.5 * s, ry: 0.44 * s },
    { x: cx + 1.75 * s, y: proximalY - 0.2 * s, rx: 0.32 * s, ry: 0.32 * s },
  ];
  // The distal ends of the radius (thumb side, wider) and ulna.
  const forearmTop = proximalY + 0.95 * s;
  const forearm: [Point, Point][] = [
    [{ x: cx - 1.05 * s, y: forearmTop }, { x: cx - 0.8 * s, y: forearmTop + 2.6 * s }],
    [{ x: cx + 1.55 * s, y: forearmTop + 0.15 * s }, { x: cx + 1.3 * s, y: forearmTop + 2.6 * s }],
  ];
  const wristY = distalY;

  const palm: Point[] = [
    fingerPoses[0]!.joints[1]!,
    fingerPoses[1]!.joints[1]!,
    fingerPoses[2]!.joints[1]!,
    fingerPoses[3]!.joints[1]!,
    fingerPoses[4]!.joints[1]!,
    { x: cx + 2.6 * s, y: wristY + 0.4 * s },
    { x: cx + 2.2 * s, y: wristY + 2.4 * s },
    { x: cx - 2.4 * s, y: wristY + 2.4 * s },
    { x: cx - 3.4 * s, y: wristY + 0.2 * s },
  ];

  // Tension between thumb and little finger: slack at rest, taut at the limit.
  const thumbTip = fingerPoses[0]!.joints[3]!;
  const littleTip = fingerPoses[4]!.joints[4]!;
  const stretch = played.length > 1 ? (tipX[topFinger]! - tipX[0]!) / Math.max(1, maxCenterToCenterCm(reach)) : 0;
  // The web hangs loose at rest and pulls straight as the stretch nears the limit.
  const sag = rolled ? 1.6 * s : Math.max(0, 1 - Math.min(1, stretch)) ** 1.5 * 2.4 * s;

  // Cracks: fine hairlines across the two metacarpals that carry the stretch,
  // the thumb's and the top finger's.
  const cracks: Point[][] = [];
  const crackedBones: [number, number][] = [];
  if (status === 'unreachable' && !rolled && played.length > 1) {
    const crackBone = (f: number, seeds: [number, number]) => {
      const j = fingerPoses[f]!.joints;
      cracks.push(crackAcross(j[0]!, j[1]!, 0.38, 0.42 * s, seeds[0]));
      cracks.push(crackAcross(j[0]!, j[1]!, 0.64, 0.34 * s, seeds[1]));
      crackedBones.push([f, 0]);
    };
    crackBone(0, [1, 2]);
    if (topFinger !== 0) crackBone(topFinger, [3, 4]);
  }

  // Back to keyboard coordinates.
  const flip = (p: Point): Point => ({ x: sign * p.x, y: p.y });
  const centre = unique.length > 0 ? (keyCenterPositionCm(unique[0]!, keyboard) + keyCenterPositionCm(unique[unique.length - 1]!, keyboard)) / 2 : sign * cx;
  return {
    hand,
    fingers: fingerPoses.map(f => ({ ...f, joints: f.joints.map(flip) })),
    carpals: carpals.map(c => ({ ...c, x: sign * c.x })),
    forearm: forearm.map(([p, q]) => [flip(p), flip(q)] as [Point, Point]),
    palm: palm.map(flip),
    keys,
    web: { from: flip(thumbTip), to: flip(littleTip), sag },
    gap: gap ? { from: flip(gap.from), to: flip(gap.to) } : null,
    cracks: cracks.map(c => c.map(flip)),
    crackedBones,
    focusX: (centre + sign * cx) / 2,
    stretch: Math.max(0, stretch),
  };
}

/** Blends two poses of the same hand; used to animate from chord to chord. */
export function blendPose(a: HandPose, b: HandPose, t: number): HandPose {
  if (a.hand !== b.hand || t >= 1) return b;
  const mix = (p: Point, q: Point) => lerpPoint(p, q, t);
  return {
    ...b,
    fingers: b.fingers.map((f, i) => ({ ...f, joints: f.joints.map((q, j) => mix(a.fingers[i]!.joints[j]!, q)) })),
    carpals: b.carpals.map((c, i) => ({ ...c, x: lerp(a.carpals[i]!.x, c.x, t), y: lerp(a.carpals[i]!.y, c.y, t) })),
    forearm: b.forearm.map(([p, q], i) => [mix(a.forearm[i]![0], p), mix(a.forearm[i]![1], q)] as [Point, Point]),
    palm: b.palm.map((q, i) => mix(a.palm[i] ?? q, q)),
    web: { from: mix(a.web.from, b.web.from), to: mix(a.web.to, b.web.to), sag: lerp(a.web.sag, b.web.sag, t) },
    focusX: lerp(a.focusX, b.focusX, t),
    stretch: lerp(a.stretch, b.stretch, t),
    // Cracks and the gap appear once the hand has arrived.
    cracks: [],
    crackedBones: [],
    gap: null,
  };
}

/** Top of the drawing, in cm from the back of the keys: the front half of the black keys shows. */
export const VIEW_TOP_CM = 4.5;
/** The keyboard shows at least this many white keys (two octaves) around the hand. */
export const MIN_VIEW_WHITE_KEYS = 14;

export type ViewRegion = { x: number; y: number; width: number; height: number };

/**
 * The part of the keyboard the drawing must show, in cm: every bone of the
 * hand, the key it cannot reach and the gap to it, and at least two octaves
 * of keys centred on them. Keys and bones share these units, so a centimetre
 * on the hand is a centimetre on the keys.
 */
export function viewRegion(pose: HandPose, keyboard: KeyboardSize, whiteKeyCm: number): ViewRegion {
  const pts: Point[] = [
    ...pose.fingers.flatMap(f => f.joints),
    ...pose.forearm.flat(),
    ...pose.palm,
    ...pose.carpals.flatMap(c => [
      { x: c.x - c.rx, y: c.y + c.ry },
      { x: c.x + c.rx, y: c.y + c.ry },
    ]),
  ];
  if (pose.gap) pts.push(pose.gap.from, pose.gap.to);
  for (const k of pose.keys) pts.push({ x: keyCenterPositionCm(k.pitch, keyboard), y: VIEW_TOP_CM });
  const xs = pts.map(p => p.x);
  const minX = Math.min(...xs) - 1.6;
  const maxX = Math.max(...xs) + 1.6;
  const bottom = Math.max(...pts.map(p => p.y)) + 0.8;
  const width = Math.max(maxX - minX, MIN_VIEW_WHITE_KEYS * whiteKeyCm);
  const centre = (minX + maxX) / 2;
  return { x: centre - width / 2, y: VIEW_TOP_CM, width, height: bottom - VIEW_TOP_CM };
}
