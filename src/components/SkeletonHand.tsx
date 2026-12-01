import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import type { Hand, HandReach, KeyboardSize, MidiPitch, ReachStatus } from '../engine/types.ts';
import { isWhiteKey, keyCenterPositionCm, whiteKeyWidthCm } from '../reach/geometry.ts';
import { formatCm } from '../reach/reachModel.ts';
import {
  BLACK_KEY_LENGTH_CM,
  blendPose,
  computeHandPose,
  viewRegion,
  WHITE_KEY_LENGTH_CM,
  type HandPose,
  type Point,
  type ViewRegion,
} from './handPose.ts';

const LOWEST = 21; // A0
const HIGHEST = 108; // C8
const ANIMATION_MS = 240;
/** Length of the scale bar, in cm. */
const SCALE_BAR_CM = 5;

type SkeletonHandProps = {
  /** Pitches of the chord to play, or null when no chord is chosen. */
  pitches: MidiPitch[] | null;
  hand: Hand;
  reach: HandReach;
  keyboard: KeyboardSize;
  status: ReachStatus;
  rolled: boolean;
  /** cm of span missing when the chord is too wide. */
  shortfallCm: number;
  /** Text equivalent of the drawing. */
  caption: string;
  /** Controls shown beside the drawing, above the caption (the hand toggle). */
  controls?: ReactNode;
  reducedMotion?: boolean;
};

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}

/** Follows a target pose, animating unless motion is reduced. */
function useAnimatedPose(target: HandPose, reduced: boolean): HandPose {
  const [shown, setShown] = useState(target);
  const shownRef = useRef(target);
  useEffect(() => {
    if (reduced || typeof requestAnimationFrame !== 'function') {
      shownRef.current = target;
      setShown(target);
      return;
    }
    const from = shownRef.current;
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / ANIMATION_MS);
      const eased = 1 - (1 - t) ** 3;
      const pose = blendPose(from, target, eased);
      shownRef.current = pose;
      setShown(pose);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, reduced]);
  return shown;
}

/** Container size in px, for an aspect-correct view box and readable labels. */
function useSize<T extends Element>(): [RefObject<T | null>, { width: number; height: number }] {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 480, height: 280 });
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(entries => {
      const r = entries[0]?.contentRect;
      if (r && r.width > 0 && r.height > 0) setSize({ width: r.width, height: r.height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, size];
}

/**
 * Fits the region into the box at one scale for both axes, centred. The
 * extra room on the wider axis shows more keys, never a stretched hand.
 */
export function fitView(region: ViewRegion, box: { width: number; height: number }): ViewRegion & { pxPerCm: number } {
  const pxPerCm = Math.min(box.width / region.width, box.height / region.height);
  const width = box.width / pxPerCm;
  const height = box.height / pxPerCm;
  return {
    x: region.x - (width - region.width) / 2,
    y: region.y - (height - region.height) / 2,
    width,
    height,
    pxPerCm,
  };
}

const f3 = (n: number) => n.toFixed(3);
const path = (pts: Point[]) => pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${f3(p.x)} ${f3(p.y)}`).join(' ');

/**
 * Outline of a long bone from above: a rounded head at each end and a shaft
 * that narrows between them. The ends are pulled in so the joint spaces show.
 */
function boneOutline(p: Point, q: Point, head: [number, number], waist: number, inset: number): string | null {
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.1) return null;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const cut = Math.min(inset, len * 0.15);
  const a = { x: p.x + ux * (cut + head[0]), y: p.y + uy * (cut + head[0]) };
  const b = { x: q.x - ux * (cut + head[1]), y: q.y - uy * (cut + head[1]) };
  const at = (c: Point, along: number, side: number) => `${f3(c.x + ux * along + nx * side)} ${f3(c.y + uy * along + ny * side)}`;
  const l = Math.hypot(b.x - a.x, b.y - a.y);
  return [
    `M${at(a, 0, head[0])}`,
    `C${at(a, l * 0.35, waist)} ${at(b, -l * 0.35, waist)} ${at(b, 0, head[1])}`,
    `A${f3(head[1])} ${f3(head[1])} 0 0 0 ${at(b, 0, -head[1])}`,
    `C${at(b, -l * 0.35, -waist)} ${at(a, l * 0.35, -waist)} ${at(a, 0, -head[0])}`,
    `A${f3(head[0])} ${f3(head[0])} 0 0 0 ${at(a, 0, head[0])}`,
    'Z',
  ].join(' ');
}

/** Widths of the bones at s = 1, in cm: [head at the near end, head at the far end, waist]. */
const THUMB_BONES: [number, number, number][] = [
  [0.42, 0.38, 0.24],
  [0.34, 0.3, 0.2],
  [0.27, 0.2, 0.17],
];
const FINGER_BONES: [number, number, number][] = [
  [0.34, 0.36, 0.2],
  [0.31, 0.27, 0.18],
  [0.25, 0.21, 0.15],
  [0.2, 0.16, 0.13],
];

function Keyboard({ keyboard, marks, status, from, to, labelCm }: { keyboard: KeyboardSize; marks: HandPose['keys']; status: ReachStatus; from: number; to: number; labelCm: number }) {
  const wk = whiteKeyWidthCm(keyboard);
  const markOf = new Map(marks.map(m => [m.pitch, m.state]));
  const whites: MidiPitch[] = [];
  const blacks: MidiPitch[] = [];
  for (let p = LOWEST; p <= HIGHEST; p++) {
    const x = keyCenterPositionCm(p, keyboard);
    if (x + wk < from || x - wk > to) continue;
    (isWhiteKey(p) ? whites : blacks).push(p);
  }
  const cls = (p: MidiPitch) => {
    const m = markOf.get(p);
    if (!m) return '';
    if (m === 'missed') return ' key-missed';
    if (m === 'rolled') return ' key-rolled';
    return status === 'comfortable' ? ' key-pressed' : ` key-pressed key-${status}`;
  };
  return (
    <g className="keys">
      {whites.map(p => (
        <rect
          key={p}
          x={keyCenterPositionCm(p, keyboard) - wk / 2}
          y={0}
          width={wk}
          height={WHITE_KEY_LENGTH_CM}
          rx={0.18}
          className={`key-white${cls(p)}`}
        />
      ))}
      {blacks.map(p => (
        <rect
          key={p}
          x={keyCenterPositionCm(p, keyboard) - (wk * 0.58) / 2}
          y={0}
          width={wk * 0.58}
          height={BLACK_KEY_LENGTH_CM}
          rx={0.14}
          className={`key-black${cls(p)}`}
        />
      ))}
      {whites
        .filter(p => p % 12 === 0)
        .map(p => (
          <text key={p} x={keyCenterPositionCm(p, keyboard)} y={WHITE_KEY_LENGTH_CM - 0.6} className="key-name" fontSize={labelCm} textAnchor="middle">
            {`C${p / 12 - 1}`}
          </text>
        ))}
    </g>
  );
}

/**
 * The hero: a skeleton hand seen from above, drawn at the same scale as the
 * keys under it, with its fingertips on the keys of the chosen chord. Under
 * strain the bones turn amber and the web between thumb and little finger
 * pulls tight. When the chord is out of reach the reaching finger stops at
 * the hand's limit, a red dashed line runs on to the key it cannot reach with
 * the missing distance, and fine cracks show on the stretched metacarpals.
 */
export default function SkeletonHand(props: SkeletonHandProps) {
  const { pitches, hand, reach, keyboard, status, rolled, shortfallCm, caption, controls } = props;
  const reduced = props.reducedMotion ?? prefersReducedMotion();
  const [boxRef, size] = useSize<HTMLDivElement>();

  const target = useMemo(
    () => computeHandPose({ pitches: pitches ?? [], hand, reach, keyboard, status, rolled }),
    [pitches, hand, reach, keyboard, status, rolled],
  );
  const pose = useAnimatedPose(target, reduced);
  const arrived = pose === target;

  const wk = whiteKeyWidthCm(keyboard);
  const view = fitView(viewRegion(pose, keyboard, wk), size);
  const px = (n: number) => n / view.pxPerCm; // a size in screen px, in cm
  const s = Math.max(0.6, Math.min(1.5, reach.justReachableCm / 20));

  const tense = status !== 'comfortable' && !rolled;
  const tone = rolled ? 'rolled' : status;
  const boneClass = (finger: number, bone: number) => {
    const cracked = pose.crackedBones.some(([f, b]) => f === finger && b === bone);
    const tint = !tense ? '' : cracked || (status === 'unreachable' && bone === 0 && (finger === 0 || finger === 4)) ? ' bone-unreachable' : ' bone-strain';
    return `bone${tint}${pose.fingers[finger]?.played === false ? ' bone-idle' : ''}`;
  };

  const web = pose.web;
  const mid = { x: (web.from.x + web.to.x) / 2, y: (web.from.y + web.to.y) / 2 + web.sag };
  const joints = pose.fingers.flatMap((f, fi) => f.joints.slice(1).map((p, ji) => ({ p, key: `${fi}-${ji}`, tip: ji === f.joints.length - 2 })));
  const scaleX = view.x + px(14);
  const scaleY = view.y + view.height - px(12);

  return (
    <figure className={`skeleton-hand tone-${tone}`}>
      <div ref={boxRef} className="skeleton-canvas">
        <svg
          viewBox={`${f3(view.x)} ${f3(view.y)} ${f3(view.width)} ${f3(view.height)}`}
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={caption}
        >
          <defs>
            <filter id="bone-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur in="SourceAlpha" stdDeviation="0.2" result="blur" />
              <feFlood floodColor="#9fd0ff" floodOpacity="0.75" />
              <feComposite in2="blur" operator="in" result="glow" />
              <feMerge>
                <feMergeNode in="glow" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <linearGradient id="forearm-fade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity="1" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            <mask id="forearm-mask" maskContentUnits="userSpaceOnUse">
              <rect
                x={view.x}
                y={pose.forearm[0]![0].y - 0.4}
                width={view.width}
                height={Math.max(0.1, pose.forearm[0]![1].y - pose.forearm[0]![0].y + 0.6)}
                fill="url(#forearm-fade)"
              />
            </mask>
          </defs>

          <Keyboard keyboard={keyboard} marks={arrived ? pose.keys : target.keys} status={status} from={view.x} to={view.x + view.width} labelCm={px(14)} />

          {pitches && (
            <g className={`hand${tense ? ` hand-${status}` : ''}`}>
              {/* soft tissue */}
              <g className="flesh">
                <path d={`${path(pose.palm)} Z`} />
                {pose.fingers.map((f, i) => (
                  <path key={i} d={path(f.joints.slice(1))} strokeWidth={(i === 0 ? 1.9 : 1.6) * s} />
                ))}
              </g>

              <g filter="url(#bone-glow)">
                {/* the ends of the radius and ulna */}
                <g className="forearm" mask="url(#forearm-mask)">
                  {pose.forearm.map(([p, q], i) => {
                    const d = boneOutline(q, p, i === 0 ? [0.5 * s, 0.85 * s] : [0.4 * s, 0.5 * s], (i === 0 ? 0.55 : 0.4) * s, 0);
                    return d ? <path key={i} d={d} className={`bone-shape ${i === 0 ? 'radius' : 'ulna'}`} /> : null;
                  })}
                </g>
                <g className={`carpals${tense ? ` bone-${status === 'unreachable' ? 'strain' : status}` : ''}`}>
                  {pose.carpals.map((c, i) => (
                    <ellipse key={i} cx={c.x} cy={c.y} rx={c.rx} ry={c.ry} className="carpal" />
                  ))}
                </g>
                {pose.fingers.map((f, fi) =>
                  f.joints.slice(0, -1).map((p, bi) => {
                    const [h0, h1, waist] = (fi === 0 ? THUMB_BONES : FINGER_BONES)[bi]!;
                    const d = boneOutline(p, f.joints[bi + 1]!, [h0 * s, h1 * s], waist * s, 0.06 * s);
                    return (
                      <g key={`${fi}-${bi}`} className={boneClass(fi, bi)}>
                        {d && <path d={d} className="bone-shape" />}
                      </g>
                    );
                  }),
                )}
              </g>

              {/* joints */}
              <g className="joints">
                {joints.map(j => (
                  <circle key={j.key} cx={j.p.x} cy={j.p.y} r={(j.tip ? 0.16 : 0.12) * s} className={j.tip ? 'joint joint-tip' : 'joint'} />
                ))}
              </g>

              {/* the web between thumb and little finger */}
              <path
                className={`web web-${tone}`}
                d={`M${f3(web.from.x)} ${f3(web.from.y)} Q${f3(mid.x)} ${f3(mid.y)} ${f3(web.to.x)} ${f3(web.to.y)}`}
                fill="none"
              />

              {arrived && pose.cracks.map((c, i) => <path key={i} d={path(c)} className="crack" />)}

              {arrived && pose.gap && (
                <g className="gap">
                  <line x1={pose.gap.from.x} y1={pose.gap.from.y} x2={pose.gap.to.x} y2={pose.gap.to.y} />
                  <circle cx={pose.gap.from.x} cy={pose.gap.from.y} r={0.22} className="gap-from" />
                  <circle cx={pose.gap.to.x} cy={pose.gap.to.y} r={0.5} className="gap-target" />
                  <text
                    x={(pose.gap.from.x + pose.gap.to.x) / 2}
                    y={Math.min(pose.gap.from.y, pose.gap.to.y) - px(10)}
                    textAnchor="middle"
                    fontSize={px(15)}
                    strokeWidth={px(4)}
                    className="gap-label"
                  >
                    {formatCm(shortfallCm)} cm short
                  </text>
                </g>
              )}

              {rolled && pitches.length > 1 && (
                <path
                  className="roll-sign"
                  d={(() => {
                    const xs = pitches.map(p => keyCenterPositionCm(p, keyboard));
                    const x = Math.min(...xs) - 1.4;
                    let d = `M${x} 5`;
                    for (let y = 5; y < 12.5; y += 1.2) d += ` q0.5 0.3 0 0.6 q-0.5 0.3 0 0.6`;
                    return d;
                  })()}
                />
              )}
            </g>
          )}

          {/* a scale bar: the hand and the keys share it */}
          <g className="scale-bar" aria-hidden="true">
            <line x1={scaleX} y1={scaleY} x2={scaleX + SCALE_BAR_CM} y2={scaleY} strokeWidth={px(2)} />
            <line x1={scaleX} y1={scaleY - px(4)} x2={scaleX} y2={scaleY + px(4)} strokeWidth={px(2)} />
            <line x1={scaleX + SCALE_BAR_CM} y1={scaleY - px(4)} x2={scaleX + SCALE_BAR_CM} y2={scaleY + px(4)} strokeWidth={px(2)} />
            <text x={scaleX + SCALE_BAR_CM + px(6)} y={scaleY + px(4)} fontSize={px(14)}>
              {SCALE_BAR_CM} cm
            </text>
          </g>
        </svg>
      </div>
      <div className="skeleton-side">
        {controls}
        <figcaption className="skeleton-caption" aria-live="polite">
          {caption}
        </figcaption>
        <p className="skeleton-note">Hand and keys are drawn to the same scale.</p>
      </div>
    </figure>
  );
}
