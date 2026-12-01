import OpenFileButton from './OpenFileButton.tsx';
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

/** The built-in excerpts and a button to open a file from this computer. */
export default function ScorePicker({ samples, currentSample, loading, error, onPickSample, onOpenFile }: ScorePickerProps) {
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
      <OpenFileButton className="button-secondary open-file" onOpenFile={onOpenFile} />
      <p className="hint">.xml, .musicxml, .mxl, .mid or .midi.</p>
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
