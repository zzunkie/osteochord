/**
 * Reads a MusicXML score (partwise) into Moments.
 *
 * The score is read straight from its XML so the exporter can find the very
 * same notes again when it patches the file (see musicXmlModel.ts). Rendering
 * the score is a separate job and belongs to ScoreViewer, which uses OSMD.
 *
 * Browser APIs: DOMParser (global in browsers; jsdom provides it in tests).
 */

import { buildMoments, readScoreModel, type VoiceHands } from './musicXmlModel.ts';
import type { ParseResult } from './parseResult.ts';
import { parseXml } from './xml.ts';

export { ParseError } from './parseError.ts';
export type { ParseResult } from './parseResult.ts';

/**
 * Two-staff scores: each note goes to the hand of its voice's home staff
 * (staff 1 right, staff 2 left), so a left-hand note printed on the upper
 * staff stays left hand (see musicXmlModel.ts). One-staff scores split at
 * middle C and set `singleStaffWarning`.
 *
 * A tied note counts once, at its first onset, with the length of the whole
 * tie. Grace notes are ignored. Throws ParseError when the text is not
 * well-formed XML or not a usable piano score.
 */
export function parseMusicXml(xml: string): ParseResult {
  const model = readScoreModel(parseXml(xml));
  return {
    moments: buildMoments(model.notes, model.timing.bars.map(b => b.bar)),
    singleStaffWarning: model.singleStaff,
    timing: model.timing,
    handsFrom: model.singleStaff ? 'pitch' : 'voice',
  };
}

/**
 * The hand of each voice in a MusicXML score, keyed by
 * `voiceHandKey(printed staff, voice)`. The score viewer uses it to colour
 * notes printed on the other hand's staff. Empty for a one-staff score.
 */
export function readVoiceHands(xml: string): VoiceHands {
  return readScoreModel(parseXml(xml)).voiceHands;
}
