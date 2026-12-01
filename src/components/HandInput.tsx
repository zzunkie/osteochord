import { useId, useState } from 'react';
import type { KeyboardSize, UserProfile } from '../engine/types.ts';
import { OCTAVE_WIDTH_CM } from '../reach/geometry.ts';
import { AVERAGE_SPAN_CM, formatCm, intervalSpansCm } from '../reach/reachModel.ts';

/** Accepted span range in cm (the paper's 16.3–27.4 cm, with a margin). */
export const MIN_SPAN_CM = 10;
export const MAX_SPAN_CM = 30;

/** Starts at the average span of the women in the study (Boyle, Boyle & Booker 2015). */
export const DEFAULT_PROFILE: UserProfile = { span15Cm: AVERAGE_SPAN_CM.woman, keyboard: 'conventional' };

/** One-press spans: the study's averages for adult pianists. */
export const SPAN_PRESETS: { label: string; value: number }[] = [
  { label: `Average woman, ${formatCm(AVERAGE_SPAN_CM.woman)} cm`, value: AVERAGE_SPAN_CM.woman },
  { label: `Average man, ${formatCm(AVERAGE_SPAN_CM.man)} cm`, value: AVERAGE_SPAN_CM.man },
];

const KEYBOARDS: { value: KeyboardSize; label: string; note: string }[] = [
  { value: 'conventional', label: 'Conventional (6.5 in)', note: 'A standard piano. One octave is 16.5 cm wide.' },
  { value: 'DS6.0', label: 'DS6.0 (6.0 in)', note: 'Keys about 15/16 as wide. One octave is 15.2 cm.' },
  { value: 'DS5.5', label: 'DS5.5 (5.5 in)', note: 'Keys about 7/8 as wide. One octave is 14.1 cm.' },
];

/** "conventional keyboard" or "DS6.0 keyboard": the keyboard in a few words, for the span line at the top. */
export function keyboardName(keyboard: KeyboardSize): string {
  return keyboard === 'conventional' ? 'conventional keyboard' : `${keyboard} keyboard`;
}

/**
 * Reads a span typed by the person. Returns the value in cm, or an error
 * message for the form. Pure, so the validation is testable on its own.
 */
export function validateSpan(text: string): { ok: true; value: number } | { ok: false; message: string } {
  const trimmed = text.trim().replace(',', '.');
  if (trimmed === '') return { ok: false, message: 'Enter your span in centimetres, for example 18.5.' };
  const value = Number(trimmed);
  if (!Number.isFinite(value)) return { ok: false, message: 'Enter a number, for example 18.5.' };
  if (value < MIN_SPAN_CM || value > MAX_SPAN_CM) {
    return { ok: false, message: `Enter a span between ${formatCm(MIN_SPAN_CM)} and ${formatCm(MAX_SPAN_CM)} cm.` };
  }
  return { ok: true, value: Math.round(value * 10) / 10 };
}

/** A flat hand with the 1-5 span marked from thumb tip to little-finger tip. */
function SpanDrawing() {
  return (
    <svg className="span-drawing" viewBox="0 0 120 84" role="img" aria-label="A hand spread flat, measured from the tip of the thumb to the tip of the little finger.">
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2">
        <path d="M44 80 C40 70 38 62 36 56 L14 40 C10 37 12 31 17 33 L40 45" />
        <path d="M40 45 L41 14 C41 9 48 9 48 14 L49 40" />
        <path d="M49 40 L54 8 C55 3 62 4 61 9 L58 40" />
        <path d="M58 40 L67 13 C69 8 75 10 74 15 L66 43" />
        <path d="M66 43 L84 25 C88 21 93 26 89 30 L70 52 C68 64 66 72 64 80" />
      </g>
      <g className="span-drawing-measure">
        <line x1="12" y1="36" x2="91" y2="27" strokeWidth="1.6" strokeDasharray="3 3" stroke="currentColor" />
        <circle cx="12" cy="36" r="3" fill="currentColor" />
        <circle cx="91" cy="27" r="3" fill="currentColor" />
      </g>
    </svg>
  );
}

type HandInputProps = {
  /** Called with every valid change, so the X-ray updates as the person types. */
  onChange: (profile: UserProfile) => void;
  initialProfile?: UserProfile;
};

export default function HandInput({ onChange, initialProfile = DEFAULT_PROFILE }: HandInputProps) {
  const id = useId();
  const [text, setText] = useState(formatCm(initialProfile.span15Cm));
  const [keyboard, setKeyboard] = useState<KeyboardSize>(initialProfile.keyboard);
  const [lastValid, setLastValid] = useState(initialProfile.span15Cm);
  const check = validateSpan(text);
  const spans = intervalSpansCm(keyboard);

  const changeText = (next: string) => {
    setText(next);
    const result = validateSpan(next);
    if (result.ok) {
      setLastValid(result.value);
      onChange({ span15Cm: result.value, keyboard });
    }
  };

  const changeKeyboard = (next: KeyboardSize) => {
    setKeyboard(next);
    onChange({ span15Cm: lastValid, keyboard: next });
  };

  return (
    <form className="hand-input" onSubmit={e => e.preventDefault()} noValidate>
      <div className="field">
        <label htmlFor={`${id}-span`} className="field-label">
          Your span, thumb to little finger
        </label>
        <div className="span-row">
          <input
            id={`${id}-span`}
            className="span-input"
            type="number"
            inputMode="decimal"
            step="0.1"
            min={MIN_SPAN_CM}
            max={MAX_SPAN_CM}
            value={text}
            onChange={e => changeText(e.target.value)}
            aria-invalid={!check.ok}
            aria-describedby={`${id}-how ${check.ok ? '' : `${id}-error`}`.trim()}
          />
          <span className="span-unit" aria-hidden="true">cm</span>
        </div>
        <div className="span-presets" role="group" aria-label="Average spans" aria-describedby={`${id}-presets-source`}>
          {SPAN_PRESETS.map(p => (
            <button
              key={p.label}
              type="button"
              className="button-small preset"
              aria-pressed={check.ok && check.value === p.value}
              onClick={() => changeText(formatCm(p.value))}
            >
              {p.label}
            </button>
          ))}
        </div>
        <p id={`${id}-presets-source`} className="preset-source">
          Averages of 473 adult pianists. <cite>Source: Boyle, Boyle &amp; Booker, 2015.</cite>
        </p>
        {!check.ok && (
          <p id={`${id}-error`} className="field-error" role="alert">
            {check.message}
          </p>
        )}
        <div className="how-to">
          <SpanDrawing />
          <p id={`${id}-how`}>
            Spread your hand flat on a table and measure from the tip of your thumb to the tip of your little finger.
          </p>
        </div>
      </div>

      <fieldset className="field keyboard-field">
        <legend className="field-label">Keyboard size</legend>
        {KEYBOARDS.map(k => (
          <label key={k.value} className="radio">
            <input
              type="radio"
              name={`${id}-keyboard`}
              value={k.value}
              checked={keyboard === k.value}
              onChange={() => changeKeyboard(k.value)}
            />
            <span>
              <span className="radio-label">{k.label}</span>
              <span className="radio-note">{k.note}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <p className="thresholds">
        On this keyboard ({formatCm(OCTAVE_WIDTH_CM[keyboard])} cm octave) an octave needs a span of about{' '}
        {formatCm(spans.octave)} cm, a ninth {formatCm(spans.ninth)} cm and a tenth {formatCm(spans.tenth)} cm,
        at full stretch. <cite>Source: Boyle, Boyle &amp; Booker, 2015.</cite>
      </p>
    </form>
  );
}
