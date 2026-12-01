import { useRef } from 'react';
import { ACCEPTED_EXTENSIONS } from '../score/loadScore.ts';

type OpenFileButtonProps = {
  onOpenFile: (file: File) => void;
  className?: string;
};

/** "Open MusicXML or MIDI": a button that opens the file chooser and passes on the chosen file. */
export default function OpenFileButton({ onOpenFile, className = 'button-secondary' }: OpenFileButtonProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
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
      <button type="button" className={className} onClick={() => input.current?.click()}>
        Open MusicXML or MIDI
      </button>
    </>
  );
}
