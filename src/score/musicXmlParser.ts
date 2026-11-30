/**
 * Reads a MusicXML score (partwise) into Moments.
 *
 * The score is read straight from its XML so the exporter can find the very
 * same notes again when it patches the file (see musicXmlModel.ts). Rendering
 * the score is a separate job and belongs to ScoreViewer, which uses OSMD.
 *
 * Browser APIs: DOMParser (global in browsers; jsdom provides it in tests).
 */

import { buildMoments, readScoreModel } from './musicXmlModel.ts';
import type { ParseResult } from './parseResult.ts';
import { parseXml } from './xml.ts';

export { ParseError } from './parseError.ts';
export type { ParseResult } from './parseResult.ts';

/**
 * Two-staff scores: staff 1 is the right hand, staff 2 the left. One-staff
 * scores split at middle C and set `singleStaffWarning`.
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
  };
}
