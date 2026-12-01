type ExportControlsProps = {
  /** The score came from MusicXML, so it can be saved as MusicXML too. */
  hasMusicXml: boolean;
  onMusicXml: () => void;
  onMidi: () => void;
  onPrint: () => void;
};

/**
 * Save or print the stitched score. Shown in the score toolbar once the
 * stitched version exists, so the buttons are in sight as soon as it appears.
 */
export default function ExportControls({ hasMusicXml, onMusicXml, onMidi, onPrint }: ExportControlsProps) {
  return (
    <div className="export" role="group" aria-label="Save the stitched score">
      <button
        type="button"
        className="button-secondary"
        aria-disabled={!hasMusicXml}
        title={hasMusicXml ? 'Keeps the original layout and adds a short note above each change' : 'A MIDI file can only be saved as MIDI'}
        onClick={() => hasMusicXml && onMusicXml()}
      >
        Download MusicXML
      </button>
      <button type="button" className="button-secondary" onClick={onMidi}>
        Download MIDI
      </button>
      <button type="button" className="button-secondary" onClick={onPrint}>
        Print
      </button>
    </div>
  );
}
