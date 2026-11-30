import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { Hand, HandReach, KeyboardSize, MidiPitch, ReachStatus } from '../engine/types.ts';
import { isWhiteKey, keyCenterPositionCm, whiteKeyWidthCm } from '../reach/geometry.ts';
import {
  BLACK_KEY_LENGTH_CM,
  blendPose,
  computeHandPose,
  WHITE_KEY_LENGTH_CM,
  type HandPose,
  type Point,
} from './handPose.ts';

const LOWEST = 21; // A0
const HIGHEST = 108; // C8
/** Visible height of the drawing, in cm: the keys and the hand down to the wrist. */
const VIEW_TOP = 3.4;
const VIEW_HEIGHT = 22.8;
const ANIMATION_MS = 240;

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
  const [size, setSize] = useState({ width: 800, height: 280 });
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

const path = (pts: Point[]) => pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(3)} ${p.y.toFixed(3)}`).join(' ');

/** A bone between two joints, pulled in at both ends so the joint spaces show. */
function Bone({ p, q, width, className }: { p: Point; q: Point; width: number; className: string }) {
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.05) return null;
  const inset = Math.min(0.16, len * 0.12);
  const a = { x: p.x + (dx / len) * inset, y: p.y + (dy / len) * inset };
  const b = { x: q.x - (dx / len) * inset, y: q.y - (dy / len) * inset };
  return (
    <g className={className}>
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={width} className="bone-shaft" />
      <circle cx={a.x} cy={a.y} r={width * 0.62} className="bone-head" />
      <circle cx={b.x} cy={b.y} r={width * 0.56} className="bone-head" />
    </g>
  );
}

function Keyboard({ keyboard, marks, status }: { keyboard: KeyboardSize; marks: HandPose['keys']; status: ReachStatus }) {
  const wk = whiteKeyWidthCm(keyboard);
  const markOf = new Map(marks.map(m => [m.pitch, m.state]));
  const whites: MidiPitch[] = [];
  const blacks: MidiPitch[] = [];
  for (let p = LOWEST; p <= HIGHEST; p++) (isWhiteKey(p) ? whites : blacks).push(p);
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
      {[24, 36, 48, 60, 72, 84, 96].map(p => (
        <text key={p} x={keyCenterPositionCm(p, keyboard)} y={WHITE_KEY_LENGTH_CM - 0.8} className="key-name" textAnchor="middle">
          {`C${p / 12 - 1}`}
        </text>
      ))}
    </g>
  );
}

/**
 * The hero: a skeleton hand seen from above, its fingertips on the keys of the
 * chosen chord. As the stretch nears the hand's limit, the tendon between thumb
 * and little finger pulls taut. When the chord is out of reach the thumb stops
 * short, the bones by the widest gap crack, and the missing distance is shown.
 */
export default function SkeletonHand(props: SkeletonHandProps) {
  const { pitches, hand, reach, keyboard, status, rolled, shortfallCm, caption } = props;
  const reduced = props.reducedMotion ?? prefersReducedMotion();
  const [boxRef, size] = useSize<HTMLDivElement>();

  const target = useMemo(
    () => computeHandPose({ pitches: pitches ?? [], hand, reach, keyboard, status, rolled }),
    [pitches, hand, reach, keyboard, status, rolled],
  );
  const pose = useAnimatedPose(target, reduced);
  const arrived = pose === target;

  const pxPerCm = size.height / VIEW_HEIGHT;
  const viewWidth = Math.max(26, size.width / Math.max(1, pxPerCm));
  const lowEdge = keyCenterPositionCm(LOWEST, keyboard) - whiteKeyWidthCm(keyboard);
  const highEdge = keyCenterPositionCm(HIGHEST, keyboard) + whiteKeyWidthCm(keyboard);
  const viewX = Math.min(Math.max(pose.focusX - viewWidth / 2, lowEdge), highEdge - viewWidth);
  const labelSize = 15 / pxPerCm;

  const tense = status !== 'comfortable' && !rolled;
  const tone = rolled ? 'rolled' : status;
  const boneClass = (finger: number, bone: number) => {
    const cracked = pose.crackedBones.some(([f, b]) => f === finger && b === bone);
    const stretched = tense && (finger === 0 || finger === 4 || cracked);
    return `bone${stretched ? ` bone-${status}` : ''}${pose.fingers[finger]?.played === false ? ' bone-idle' : ''}`;
  };
  const s = Math.max(0.6, Math.min(1.5, reach.justReachableCm / 20));

  const web = pose.web;
  const mid = { x: (web.from.x + web.to.x) / 2, y: (web.from.y + web.to.y) / 2 + web.sag };

  return (
    <figure className={`skeleton-hand tone-${tone}`}>
      <div ref={boxRef} className="skeleton-canvas">
        <svg
          viewBox={`${viewX.toFixed(3)} ${VIEW_TOP} ${viewWidth.toFixed(3)} ${VIEW_HEIGHT}`}
          preserveAspectRatio="xMidYMin meet"
          role="img"
          aria-label={caption}
        >
          <defs>
            <filter id="bone-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="0.22" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <linearGradient id="forearm-fade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#dce8f8" stopOpacity="0.85" />
              <stop offset="1" stopColor="#dce8f8" stopOpacity="0" />
            </linearGradient>
          </defs>

          <Keyboard keyboard={keyboard} marks={arrived ? pose.keys : target.keys} status={status} />

          {pitches && (
            <g className="hand">
              {/* soft tissue */}
              <g className="flesh">
                <path d={`${path(pose.palm)} Z`} />
                {pose.fingers.map((f, i) => (
                  <path key={i} d={path(f.joints.slice(1))} strokeWidth={(i === 0 ? 2.4 : 2.1) * s} />
                ))}
              </g>

              {/* forearm */}
              {pose.forearm.map(([p, q], i) => (
                <line key={i} x1={p.x} y1={p.y} x2={q.x} y2={q.y} strokeWidth={(i === 0 ? 1.5 : 1.25) * s} className="forearm" stroke="url(#forearm-fade)" />
              ))}

              <g filter="url(#bone-glow)">
                {pose.carpals.map((c, i) => (
                  <ellipse key={i} cx={c.x} cy={c.y} rx={c.rx} ry={c.ry} className="carpal" />
                ))}
                {pose.fingers.map((f, fi) =>
                  f.joints.slice(0, -1).map((p, bi) => {
                    const widths = fi === 0 ? [0.9, 0.74, 0.62] : [0.78, 0.64, 0.54, 0.46];
                    return <Bone key={`${fi}-${bi}`} p={p} q={f.joints[bi + 1]!} width={widths[bi]! * s} className={boneClass(fi, bi)} />;
                  }),
                )}
              </g>

              {/* tendon between thumb and little finger */}
              <path
                className={`web web-${tone}`}
                d={`M${web.from.x} ${web.from.y} Q${mid.x} ${mid.y} ${web.to.x} ${web.to.y}`}
                fill="none"
              />

              {arrived && pose.cracks.map((c, i) => <path key={i} d={path(c)} className="crack" />)}

              {arrived && pose.gap && (
                <g className="gap">
                  <line x1={pose.gap.from.x} y1={pose.gap.from.y} x2={pose.gap.to.x} y2={pose.gap.to.y} />
                  <circle cx={pose.gap.to.x} cy={pose.gap.to.y} r={0.55} className="gap-target" />
                  <text
                    x={(pose.gap.from.x + pose.gap.to.x) / 2}
                    y={Math.min(pose.gap.from.y, pose.gap.to.y) - 1.2}
                    textAnchor="middle"
                    fontSize={labelSize}
                    className="gap-label"
                  >
                    {shortfallCm.toFixed(1)} cm short
                  </text>
                </g>
              )}

              {rolled && pitches.length > 1 && (
                <path
                  className="roll-sign"
                  d={(() => {
                    const xs = pitches.map(p => keyCenterPositionCm(p, keyboard));
                    const x = Math.min(...xs) - 1.4;
                    let d = `M${x} 3`;
                    for (let y = 3; y < 12.5; y += 1.2) d += ` q0.5 0.3 0 0.6 q-0.5 0.3 0 0.6`;
                    return d;
                  })()}
                />
              )}
            </g>
          )}
        </svg>
      </div>
      <figcaption className="skeleton-caption" aria-live="polite">
        {caption}
      </figcaption>
    </figure>
  );
}
