import { useRef } from 'react';

/** Credits for the research, the scores and the piano sounds, in a dialog. */
export default function SourcesDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="button-quiet" onClick={() => dialog.current?.showModal()}>
        Sources
      </button>
      <dialog ref={dialog} className="sources" aria-labelledby="sources-title">
        <h2 id="sources-title">Sources</h2>
        <h3>Hand span</h3>
        <p>
          Every span threshold comes from R. Boyle, R. Boyle and E. Booker, “Pianist hand spans: gender and ethnic
          differences and implications for piano playing”, Proceedings of the 12th Australasian Piano Pedagogy
          Conference, Melbourne, 2015. A pianist can just reach an octave with a span of about 17.0 cm, a ninth with
          19.3 cm and a tenth with 21.6 cm on a conventional keyboard.{' '}
          <a href="https://paskpiano.org/wp-content/uploads/2023/10/Boyle-Boyle-Booker-_APPCA-2015_Dec-2015.pdf" target="_blank" rel="noreferrer">
            Read the paper (PDF)
          </a>
          .
        </p>
        <h3>Scores</h3>
        <p>The built-in excerpts are transcribed from LilyPond sources published by the Mutopia Project.</p>
        <ul>
          <li>
            Brahms, Waltz in A-flat major, Op. 39 No. 15. Edited by R. Joseffy, typeset by Brian D. Rude.{' '}
            <a href="https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=794" target="_blank" rel="noreferrer">
              Mutopia 794
            </a>
            , public domain.
          </li>
          <li>
            Chopin, Prelude in D-flat major, Op. 28 No. 15 (“Raindrop”). Edition Peters, typeset by Magnus Lewis-Smith.{' '}
            <a href="https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=471" target="_blank" rel="noreferrer">
              Mutopia 471
            </a>
            , public domain.
          </li>
          <li>
            Rachmaninoff, Prelude in C-sharp minor, Op. 3 No. 2. Bosworth &amp; Co. 1896; Universal Edition 1910.{' '}
            <a href="https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2033" target="_blank" rel="noreferrer">
              Mutopia 2033
            </a>
            , licensed{' '}
            <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">
              CC BY-SA 4.0
            </a>
            . The excerpt here is an adaptation and is shared under the same license.
          </li>
          <li>
            Chopin, Prelude in C minor, Op. 28 No. 20. Edition Peters.{' '}
            <a href="https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=472" target="_blank" rel="noreferrer">
              Mutopia 472
            </a>
            , public domain.
          </li>
          <li>
            Brahms, Intermezzo in A major, Op. 118 No. 2. N. Simrock, 1892.{' '}
            <a href="https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=535" target="_blank" rel="noreferrer">
              Mutopia 535
            </a>
            , public domain.
          </li>
        </ul>
        <h3>Sound</h3>
        <p>
          Piano sounds: Salamander Grand Piano by Alexander Holm,{' '}
          <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">
            CC BY 3.0
          </a>
          .
        </p>
        <h3>Your data</h3>
        <p>Your span and your scores stay in this browser. Nothing is uploaded.</p>
        <form method="dialog">
          <button type="submit" className="button-primary">
            Close
          </button>
        </form>
      </dialog>
    </>
  );
}
