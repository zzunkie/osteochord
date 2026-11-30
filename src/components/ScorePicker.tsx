import { useId, useRef } from 'react';
import { ACCEPTED_EXTENSIONS } from '../score/loadScore.ts';
import type { Sample } from '../views/samples.ts';

type ScorePickerProps = {
  samples: readonly Sample[];
  /** File name of the sample on screen, if a sample is on screen. */
  currentSample: string | null;
  loading: string | null;
  error: string | null;
  onPickSample: (sample: Sample) => void;
  onOpenFile: (file: File) => void;
};

/** The three built-in excerpts and a button to open a file from this computer. */
export default function ScorePicker({ samples, currentSample, loading, error, onPickSample, onOpenFile }: ScorePickerProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="score-picker">
      <ul className="sample-list" aria-label="Built-in pieces">
        {samples.map(s => (
          <li key={s.file}>
            <button
              type="button"
              className={`sample${currentSample === s.file ? ' is-current' : ''}`}
              aria-pressed={currentSample === s.file}
              onClick={() => onPickSample(s)}
            >
              <span className="sample-title">{s.title}</span>
              <span className="sample-meta">
                {s.composer}, {s.bars}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <input
        ref={input}
        id={`${id}-file`}
        className="visually-hidden"
        type="file"
        accept={ACCEPTED_EXTENSIONS.join(',')}
        tabIndex={-1}
        aria-hidden="true"
        onChange={e => {
          const file = e.target.files?.[0];
          if (file) onOpenFile(file);
          e.target.value = '';
        }}
      />
      <button type="button" className="button-secondary open-file" onClick={() => input.current?.click()}>
        Open MusicXML or MIDI
      </button>
      <p className="hint">.xml, .musicxml, .mxl, .mid or .midi. The file stays on this computer.</p>
      {loading && (
        <p className="status" role="status">
          Opening {loading}…
        </p>
      )}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
