type ExportControlsProps = {
  /** Stitch has run, so there is a rewritten score to save. */
  ready: boolean;
  /** The score came from MusicXML, so it can be saved as MusicXML too. */
  hasMusicXml: boolean;
  onMusicXml: () => void;
  onMidi: () => void;
  onPrint: () => void;
};

/** Save the stitched score. Nothing is uploaded: the file is made in the browser. */
export default function ExportControls({ ready, hasMusicXml, onMusicXml, onMidi, onPrint }: ExportControlsProps) {
  const why = ready ? undefined : 'Run Stitch first';
  return (
    <div className="export">
      <div className="export-buttons">
        <button
          type="button"
          className="button-secondary"
          aria-disabled={!ready || !hasMusicXml}
          title={!hasMusicXml ? 'A MIDI file can only be saved as MIDI' : why}
          onClick={() => ready && hasMusicXml && onMusicXml()}
        >
          Download MusicXML
        </button>
        <button type="button" className="button-secondary" aria-disabled={!ready} title={why} onClick={() => ready && onMidi()}>
          Download MIDI
        </button>
        <button type="button" className="button-secondary" onClick={onPrint}>
          Print
        </button>
      </div>
      <p className="hint">
        {ready
          ? 'The files are made here in your browser. MusicXML keeps the original layout and adds a short note above each change.'
          : 'Run Stitch first to save the rewritten score.'}
      </p>
    </div>
  );
}
