import { useCallback, useMemo, useRef, type Dispatch } from 'react';
import ChangeList from '../components/ChangeList.tsx';
import ExportControls from '../components/ExportControls.tsx';
import HandInput, { keyboardName } from '../components/HandInput.tsx';
import OpenFileButton from '../components/OpenFileButton.tsx';
import ProblemList, { problemBars } from '../components/ProblemList.tsx';
import ScorePicker from '../components/ScorePicker.tsx';
import ScoreViewer from '../components/ScoreViewer.tsx';
import SkeletonHand from '../components/SkeletonHand.tsx';
import SourcesDialog from '../components/SourcesDialog.tsx';
import { StitchGlyph, type StitchAnnotation } from '../components/StitchOverlay.tsx';
import { earlyNoteCaption, heldNoteText, noteName, releaseCaption } from '../engine/describe.ts';
import { resolveMoments } from '../engine/resolve.ts';
import { rewriteScore } from '../engine/rewriter.ts';
import type { Hand, Moment } from '../engine/types.ts';
import {
  assessRewrite,
  assessScore,
  changedChords,
  chordId,
  summarizeRewrite,
  withUndone,
  type AssessedChord,
  type HandsReach,
  type RewriteSummary,
} from '../engine/xray.ts';
import { computeHandReach, formatCm } from '../reach/reachModel.ts';
import { exportMidi, exportMusicXml } from '../score/exporter.ts';
import type { VoiceHands } from '../score/musicXmlModel.ts';
import { readVoiceHands } from '../score/musicXmlParser.ts';
import type { AppAction, AppState } from './appState.ts';
import { SAMPLES, type Sample } from './samples.ts';
import { usePlayback } from './usePlayback.ts';
import type { Version } from './version.ts';

const NO_MOMENTS: Moment[] = [];

type XrayViewProps = {
  state: AppState;
  dispatch: Dispatch<AppAction>;
  onPickSample: (sample: Sample) => void;
  onOpenFile: (file: File) => void;
};

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function summaryText(s: RewriteSummary, undone: number): string {
  const kept =
    s.melodyKept && s.bassKept ? 'melody and bass kept' : s.melodyKept ? 'melody kept, bass changed in places' : s.bassKept ? 'bass kept, melody changed in places' : 'melody and bass changed in places';
  const rewritten = `${plural(s.chordsChanged, 'chord', 'chords')} rewritten, ${kept}`;
  return undone > 0 ? `${rewritten}. ${plural(undone, 'change', 'changes')} undone.` : `${rewritten}.`;
}

function download(data: BlobPart, type: string, name: string): void {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The chord of `hand` at or nearest after the given moment. */
function nearestChord(chords: AssessedChord[], bar: number, beatOffset: number, hand: Hand): string | null {
  const exact = chords.find(c => c.hand === hand && c.bar === bar && c.beatOffset === beatOffset);
  if (exact) return exact.id;
  const at = chords.findIndex(c => c.bar === bar && c.beatOffset >= beatOffset);
  const after = chords.slice(Math.max(0, at)).find(c => c.hand === hand);
  return after?.id ?? [...chords].reverse().find(c => c.hand === hand)?.id ?? null;
}

function chordAtMoment(moments: Moment[], id: string | null): { moment: Moment; hand: Hand } | null {
  if (!id) return null;
  const [bar, beat, hand] = id.split(':');
  const moment = moments.find(m => m.bar === Number(bar) && m.beatOffset === Number(beat));
  return moment && (hand === 'right' || hand === 'left') ? { moment, hand } : null;
}

/**
 * The heading of the right panel's first section. Before Stitch it lists the
 * problem bars; after it, either what is still a stretch or, when nothing is,
 * says so.
 */
export function problemsHeading(showingStitched: boolean, problemCount: number): string {
  if (!showingStitched) return 'Problem bars';
  return problemCount > 0 ? 'Still a stretch' : 'Every chord fits';
}

const beatText = (beatOffset: number) => `beat ${Math.round((beatOffset + 1) * 100) / 100}`;

/**
 * The one screen: hand and score choice on the left, the score in the middle
 * with the skeleton hand below it, problems and changes on the right.
 */
export default function XrayView({ state, dispatch, onPickSample, onOpenFile }: XrayViewProps) {
  const { profile, score, stitched, undone, selectedId } = state;
  const keyboard = profile.keyboard;

  const reach: HandsReach = useMemo(() => {
    const r = computeHandReach(profile.span15Cm, keyboard);
    return { right: r, left: r };
  }, [profile.span15Cm, keyboard]);

  const moments = score?.parsed.moments ?? NO_MOMENTS;
  const timing = score?.parsed.timing;
  const spelling = score?.spelling ?? 'sharps';

  const original = useMemo(() => assessScore(moments, reach, keyboard, timing), [moments, reach, keyboard, timing]);
  const rewrite = useMemo(
    () => (stitched && moments.length > 0 ? rewriteScore(moments, reach.right, reach.left, keyboard, timing) : null),
    [stitched, moments, reach, keyboard, timing],
  );
  const effective = useMemo(() => (rewrite ? withUndone(rewrite, undone) : null), [rewrite, undone]);
  const played = useMemo(() => (effective ? resolveMoments(effective) : null), [effective]);
  const stitchedChords = useMemo(() => (effective ? assessRewrite(effective, reach, keyboard, timing) : null), [effective, reach, keyboard, timing]);
  const summary = useMemo(() => (effective ? summarizeRewrite(moments, effective, timing) : null), [effective, moments, timing]);

  const showing: Version = state.view === 'stitched' && effective ? 'stitched' : 'original';
  const shownMoments = showing === 'stitched' ? played! : moments;
  const shownChords = showing === 'stitched' ? stitchedChords! : original;

  const xml = score?.file.xmlString ?? null;
  const shown = useMemo((): { xml: string | null; error: string | null } => {
    if (xml === null) return { xml: null, error: null };
    if (showing !== 'stitched' || !effective) return { xml, error: null };
    try {
      return { xml: exportMusicXml(effective, xml, { directions: false }), error: null };
    } catch (err) {
      return { xml, error: `The stitched score could not be drawn, so the original is shown. ${err instanceof Error ? err.message : ''}` };
    }
  }, [xml, showing, effective]);
  // Which hand each voice of the drawn score belongs to, so notes printed on the other staff are coloured with their own hand.
  const voiceHands = useMemo((): VoiceHands => {
    if (shown.xml === null) return {};
    try {
      return readVoiceHands(shown.xml);
    } catch {
      return {};
    }
  }, [shown.xml]);

  const annotations: StitchAnnotation[] = useMemo(
    () =>
      rewrite
        ? changedChords(rewrite).map(c => ({ id: c.id, bar: c.bar, beatOffset: c.beatOffset, hand: c.hand, moves: c.chord.moves, undone: undone.has(c.id) }))
        : [],
    [rewrite, undone],
  );

  const unreachable = original.filter(c => c.status === 'unreachable').length;
  const strained = original.filter(c => c.status === 'strain').length;
  const problems = useMemo(() => problemBars(shownChords), [shownChords]);
  const chordIds = useMemo(() => new Set(shownChords.map(c => c.id)), [shownChords]);

  // --- selection and the hand ------------------------------------------------
  const selected = shownChords.find(c => c.id === selectedId) ?? null;
  const at = chordAtMoment(shownMoments, selectedId);
  const focusHand: Hand = at?.hand ?? selected?.hand ?? 'right';
  const struck = at ? (at.moment[at.hand]?.notes.map(n => n.pitch) ?? null) : null;
  // The hand is drawn on what it covers: the chord and the held note that widens it.
  const pitches = struck ? [...struck, ...(selected?.held ?? [])] : null;
  const sortedPitches = pitches ? [...new Set(pitches)].sort((a, b) => a - b) : null;

  const select = useCallback((id: string | null) => dispatch({ type: 'select', id }), [dispatch]);

  // On a phone or tablet the lists sit below the score, so choosing from a list brings the score back into sight;
  // the score viewer then scrolls the chord into view inside it.
  const scoreAreaRef = useRef<HTMLDivElement>(null);
  const showScore = useCallback(() => {
    const area = scoreAreaRef.current;
    if (!area || typeof area.scrollIntoView !== 'function') return;
    const r = area.getBoundingClientRect();
    if (r.top >= 0 && r.bottom <= window.innerHeight) return;
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    area.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
  }, []);
  const selectFromList = useCallback(
    (id: string) => {
      select(id);
      showScore();
    },
    [select, showScore],
  );

  // "Change" in the span line at the top goes to the hand settings and puts the cursor in the span field.
  const handRef = useRef<HTMLElement>(null);
  const changeHand = () => {
    const section = handRef.current;
    if (!section) return;
    section.scrollIntoView?.({ block: 'start' });
    section.querySelector<HTMLInputElement>('input.span-input')?.focus({ preventScroll: true });
  };

  const caption = (() => {
    if (!score) return 'Choose a piece to see the hand play it.';
    if (!at || !sortedPitches || sortedPitches.length === 0) {
      return at ? `${at.hand === 'right' ? 'Right' : 'Left'} hand, bar ${at.moment.bar}: no notes here in this version.` : 'Choose a chord in the score or in the list.';
    }
    const where = `${at.hand === 'right' ? 'Right' : 'Left'} hand, bar ${at.moment.bar}, ${beatText(at.moment.beatOffset)}`;
    const notes = sortedPitches.map(p => noteName(p, spelling)).join(', ');
    const span = `${formatCm(profile.span15Cm)} cm`;
    const holding = selected?.held?.length ? ` ${heldNoteText(selected.held, spelling)}` : '';
    let what: string;
    if (selected?.released?.length) what = releaseCaption(selected.released, spelling);
    else if (selected?.rolled && selected.earlyNote !== undefined) what = earlyNoteCaption(selected.earlyNote, spelling);
    else if (selected?.rolled) what = 'Rolled: play the notes from the bottom up, and the hand moves across without stretching.';
    else if (selected?.status === 'unreachable') what = `This chord is too wide${holding}. Your span of ${span} is ${formatCm(selected.shortfallCm)} cm short.`;
    else if (selected?.status === 'strain') what = `Reachable at full stretch with your ${span} span, but not comfortably${holding ? `,${holding}` : ''}.`;
    else what = `Fits your ${span} span comfortably.`;
    return `${where}: ${notes}. ${what}`;
  })();

  const switchHand = (hand: Hand) => {
    const base = selected ?? shownChords[0];
    if (!base) return;
    const id = nearestChord(shownChords, base.bar, base.beatOffset, hand);
    if (id) select(id);
  };

  // --- playback --------------------------------------------------------------
  const momentsFor = useCallback((v: Version) => (v === 'stitched' ? played : moments), [played, moments]);
  const rewriteFor = useCallback((v: Version) => (v === 'stitched' ? effective : null), [effective]);
  const playback = usePlayback({
    momentsFor,
    rewriteFor,
    timing,
    onVersion: v => dispatch({ type: 'view', view: v }),
    // The hand follows the music: it moves to the chord its own hand plays at each moment.
    onBeat: (_v, bar, beat) => {
      const id = chordId(bar, beat, focusHand);
      if (chordIds.has(id)) select(id);
    },
  });

  const position = playback.state?.position ?? null;
  const playingIds = useMemo(() => {
    if (!position) return new Set<string>();
    return new Set(
      (['right', 'left'] as const).map(h => chordId(position.bar, position.beat, h)).filter(id => chordIds.has(id)),
    );
  }, [position, chordIds]);

  // --- export ------------------------------------------------------------------
  const name = score?.file.name ?? 'score';
  const saveMusicXml = () => {
    if (!effective || !xml) return;
    download(exportMusicXml(effective, xml), 'application/xml', `${name}-stitched.musicxml`);
  };
  const saveMidi = () => {
    if (!effective) return;
    download(exportMidi(effective, timing), 'audio/midi', `${name}-stitched.mid`);
  };

  const span = `${formatCm(profile.span15Cm)} cm`;
  const statusLine = !score
    ? ''
    : stitched && summary
      ? summaryText(summary, undone.size)
      : unreachable > 0
        ? `${plural(unreachable, 'chord is', 'chords are')} too wide for your ${span} span${strained > 0 ? ` and ${plural(strained, 'is', 'are')} a stretch` : ''}.`
        : strained > 0
          ? `Every chord is within reach of your ${span} span. ${plural(strained, 'chord is', 'chords are')} a stretch.`
          : `Every chord fits your ${span} span.`;

  const currentSample = score?.file.source === 'builtin' ? SAMPLES.find(s => s.file.startsWith(score.file.name))?.file ?? null : null;
  const playingLabel = playback.state
    ? `Playing the ${playback.state.version === 'stitched' ? 'stitched' : 'original'} version${position ? `: bar ${position.bar}, ${beatText(position.beat)}` : '…'}`
    : '';

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
            <path d="M6 26 L13 6 M13 6 L19 26 M19 26 L26 6" />
            <path d="M9 17 h4 M17 15 h4" className="brand-stitch" />
          </svg>
          <h1>OsteoChord</h1>
        </div>
        <p className="tagline">See which chords are too wide for your hand, then stitch them into chords you can play.</p>
        <SourcesDialog />
      </header>

      <p className="span-line">
        <span>
          {span}, {keyboardName(keyboard)}
        </span>
        <span aria-hidden="true"> · </span>
        <button type="button" className="link-button" onClick={changeHand} aria-label={`Change your span (${span}) or keyboard`}>
          Change
        </button>
      </p>

      <main className="workspace">
        <aside className="panel panel-left" aria-label="Your hand and the score">
          <section className="panel-section" id="hand-settings" ref={handRef} aria-labelledby="hand-settings-heading">
            <h2 id="hand-settings-heading">Your hand</h2>
            <HandInput initialProfile={profile} onChange={p => dispatch({ type: 'profile', profile: p })} />
          </section>
          <section className="panel-section">
            <h2>Score</h2>
            <ScorePicker
              samples={SAMPLES}
              currentSample={currentSample}
              loading={state.loading}
              error={state.loadError}
              onPickSample={onPickSample}
              onOpenFile={onOpenFile}
            />
          </section>
        </aside>

        <section className="stage" aria-label="Score and skeleton hand">
          <div className="stage-head">
            <div className="score-title">
              <h2 title={score?.title}>{score?.title ?? 'No score open'}</h2>
              {score?.composer && <p className="composer">{score.composer}</p>}
              <OpenFileButton className="button-small open-own" onOpenFile={onOpenFile} />
            </div>
            <div className="stage-actions">
              {!stitched ? (
                <button type="button" className="button-primary stitch-button" disabled={!score || unreachable === 0} onClick={() => dispatch({ type: 'stitch' })}>
                  <StitchGlyph />
                  {score && unreachable === 0 ? 'No rewrites needed' : 'Stitch'}
                </button>
              ) : (
                <div className="segmented" role="group" aria-label="Version shown">
                  {(['original', 'stitched'] as const).map(v => (
                    <button key={v} type="button" aria-pressed={showing === v} onClick={() => dispatch({ type: 'view', view: v })}>
                      {v === 'original' ? 'Original' : 'Stitched'}
                    </button>
                  ))}
                </div>
              )}
              <div className="playback" role="group" aria-label="Playback">
                <button type="button" className="button-secondary" disabled={!score} onClick={() => playback.play('original')}>
                  Play original
                </button>
                <button type="button" className="button-secondary" disabled={!effective} onClick={() => playback.play('stitched')}>
                  Play stitched
                </button>
                <button type="button" className="button-secondary" disabled={!effective} onClick={playback.playBoth}>
                  Play both
                </button>
                <button type="button" className="button-secondary" disabled={!playback.state} onClick={playback.stop}>
                  Stop
                </button>
              </div>
              {effective && <ExportControls hasMusicXml={xml !== null} onMusicXml={saveMusicXml} onMidi={saveMidi} onPrint={() => window.print()} />}
            </div>
            <div className="stage-status">
              <p className="status-line" role="status">
                {statusLine}
              </p>
              <ul className="legend" aria-label="Key">
                <li>
                  <span className="swatch unreachable" aria-hidden="true" /> too wide
                </li>
                <li>
                  <span className="swatch strain" aria-hidden="true" /> a stretch
                </li>
                <li>
                  <StitchGlyph /> stitched
                </li>
              </ul>
            </div>
            {(playingLabel || playback.error) && (
              <p className={playback.error ? 'field-error' : 'playing-line'} role={playback.error ? 'alert' : undefined}>
                {playback.error ?? playingLabel}
              </p>
            )}
            {score?.parsed.singleStaffWarning && (
              <p className="notice">This score has one staff, so notes from middle C up go to the right hand and notes below it to the left.</p>
            )}
            {score?.parsed.handsFrom === 'track' && (
              <p className="notice">
                MIDI files don’t say which hand plays a note, so the first track is read as the right hand and the second as the left. A left-hand note
                on the first track counts as right hand here. Open the MusicXML version if you have it.
              </p>
            )}
            {shown.error && <p className="field-error">{shown.error}</p>}
          </div>

          <div className="score-area" ref={scoreAreaRef}>
            {state.renderError ? (
              <div className="score-error" role="alert">
                <p>Could not draw this score. {state.renderError}</p>
                <p>Choose another piece on the left, or open a different file.</p>
              </div>
            ) : score ? (
              <ScoreViewer
                xmlString={shown.xml}
                moments={shownMoments}
                timing={timing}
                barOrder={timing?.bars.map(b => b.bar) ?? []}
                singleStaff={score.parsed.singleStaffWarning}
                voiceHands={voiceHands}
                overlays={shownChords}
                selectedId={selectedId}
                playingIds={playingIds}
                stitches={showing === 'stitched' ? annotations : []}
                spelling={spelling}
                onSelect={select}
                onRenderError={err => dispatch({ type: 'render-failed', message: err.message })}
              />
            ) : (
              <p className="score-status">{state.loading ? `Opening ${state.loading}…` : 'Choose a piece on the left.'}</p>
            )}
          </div>

          <section className="hand-panel" aria-label="Skeleton hand">
            <SkeletonHand
              controls={
                <div className="segmented hand-toggle" role="group" aria-label="Hand shown">
                  {(['right', 'left'] as const).map(h => (
                    <button key={h} type="button" aria-pressed={focusHand === h} onClick={() => switchHand(h)} disabled={!score}>
                      {h === 'right' ? 'Right hand' : 'Left hand'}
                    </button>
                  ))}
                </div>
              }
              pitches={sortedPitches}
              hand={focusHand}
              reach={reach[focusHand]}
              keyboard={keyboard}
              status={selected?.status ?? 'comfortable'}
              rolled={selected?.rolled ?? false}
              shortfallCm={selected?.shortfallCm ?? 0}
              caption={caption}
            />
          </section>
        </section>

        <aside className="panel panel-right" aria-label="Problems and changes">
          <section className="panel-section">
            <h2>{score ? problemsHeading(showing === 'stitched', problems.length) : 'Problem bars'}</h2>
            <ProblemList
              problems={problems}
              spelling={spelling}
              selectedId={selectedId}
              onSelect={selectFromList}
              emptyText={
                !score
                  ? 'Open a score to check it.'
                  : showing === 'stitched'
                    ? `After stitching, every chord fits your ${span} span without a stretch.`
                    : 'No problem chords. This score fits your span.'
              }
            />
          </section>
          {stitched && (
            <section className="panel-section">
              <h2>Changes</h2>
              <ChangeList
                annotations={annotations}
                spelling={spelling}
                selectedId={selectedId}
                onSelect={id => {
                  dispatch({ type: 'view', view: 'stitched' });
                  selectFromList(id);
                }}
                onUndo={id => dispatch({ type: 'undo', id })}
                onRedo={id => dispatch({ type: 'redo', id })}
              />
            </section>
          )}
        </aside>
      </main>
    </div>
  );
}
