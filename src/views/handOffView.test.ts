// @vitest-environment jsdom
/**
 * Every hand-off in the five built-in samples, at 15.0, 18.0, 20.1 and 22.6 cm:
 * the hand panel shows the hand that takes the notes with them (and with the
 * notes it still holds), says so, and the hand that gave them away still shows
 * the notes it holds. Nothing says "no notes here" for a hand that holds a note.
 */

import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handOffCaption, noteName } from '../engine/describe.ts';
import { defaultHand, handAtMoment, handCaption, shownVersion } from '../engine/handView.ts';
import { resolveMoments } from '../engine/resolve.ts';
import { rewriteScore } from '../engine/rewriter.ts';
import { assessRewrite, assessScore, changedChords, withUndone } from '../engine/xray.ts';
import { computeHandReach } from '../reach/reachModel.ts';
import { parseMusicXml } from '../score/musicXmlParser.ts';

const SAMPLES_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../../public/samples');
const SPANS = [15.0, 18.0, 20.1, 22.6];
const files = readdirSync(SAMPLES_DIR).filter(f => f.endsWith('.xml'));

describe('hand-offs in the built-in samples', () => {
  for (const file of files) {
    const { moments, timing } = parseMusicXml(readFileSync(`${SAMPLES_DIR}/${file}`, 'utf8'));
    for (const span of SPANS) {
      it(`${file} at ${span.toFixed(1)} cm: the panel shows the notes handed over and the notes held`, () => {
        const r = computeHandReach(span, 'conventional');
        const reach = { right: r, left: r };
        const rewrite = rewriteScore(moments, r, r, 'conventional', timing);
        const version = shownVersion(resolveMoments(rewrite), rewrite, assessRewrite(rewrite, reach, 'conventional', timing), reach, 'conventional', timing);
        for (const change of changedChords(rewrite)) {
          const offs = change.chord.moves.flatMap(m => (m.kind === 'hand-off' ? [m] : []));
          const shown = handAtMoment(version, change.bar, change.beatOffset, defaultHand(version, change.bar, change.beatOffset, change.hand))!;
          if (offs.length === 0) {
            // No hand-off: the chord's own hand, as before.
            expect(shown.hand).toBe(change.hand);
            continue;
          }
          const where = `${change.id}`;
          const to = offs[0]!.toHand;
          const giver = handAtMoment(version, change.bar, change.beatOffset, change.hand)!;

          // The receiving hand is shown first, on the notes it was given and on what it still holds.
          expect(shown.hand, where).toBe(to);
          expect(shown.bar).toBe(change.bar);
          expect(shown.beatOffset).toBe(change.beatOffset);
          for (const o of offs) expect(shown.struck, where).toContain(o.pitch);
          for (const p of shown.held) expect(shown.pitches, where).toContain(p);
          const text = handCaption(shown, span, 'sharps', timing);
          expect(text, where).not.toMatch(/no notes here/);
          for (const o of offs) expect(text, where).toContain(noteName(o.pitch));
          expect(text, where).toMatch(/^(Right|Left) hand, bar \d+, beat [\d.]+: /);
          expect(text, where).toContain(handOffCaption(offs));

          // The giving hand is still shown on request, with what it holds, and says who takes the notes.
          expect(giver.hand).toBe(change.hand);
          const giverText = handCaption(giver, span, 'sharps', timing);
          expect(giverText, where).toMatch(new RegExp(`^${change.hand === 'right' ? 'Right' : 'Left'} hand, `));
          expect(giverText, where).toMatch(/takes/);
          for (const o of offs) {
            if (o.underHeld === undefined) continue;
            expect(giver.held, where).toContain(o.underHeld);
            expect(giver.pitches, where).toContain(o.underHeld);
            expect(giverText, where).not.toMatch(/no notes here/);
            expect(giverText, where).toContain(`keep holding ${noteName(o.underHeld)}`);
          }

          // Undoing the change shows the chord as written again, in its own hand.
          const undone = withUndone(rewrite, new Set([change.id]));
          const back = shownVersion(resolveMoments(undone), undone, assessRewrite(undone, reach, 'conventional', timing), reach, 'conventional', timing);
          expect(defaultHand(back, change.bar, change.beatOffset, change.hand)).toBe(change.hand);
        }
      });
    }
  }

  it('the Brahms Op. 118 intermezzo has hand-offs at every one of the four spans, so the loops above check something', () => {
    const { moments, timing } = parseMusicXml(readFileSync(`${SAMPLES_DIR}/brahms-op118-no2.xml`, 'utf8'));
    for (const span of SPANS) {
      const r = computeHandReach(span, 'conventional');
      const handOffs = changedChords(rewriteScore(moments, r, r, 'conventional', timing)).filter(c => c.chord.moves.some(m => m.kind === 'hand-off'));
      expect(handOffs.length, `${span} cm`).toBeGreaterThan(0);
    }
  });

  it('the original version never shows a hand-off', () => {
    for (const file of files) {
      const { moments, timing } = parseMusicXml(readFileSync(`${SAMPLES_DIR}/${file}`, 'utf8'));
      const r = computeHandReach(18, 'conventional');
      const reach = { right: r, left: r };
      const version = shownVersion(moments, null, assessScore(moments, reach, 'conventional', timing), reach, 'conventional', timing);
      for (const m of moments) {
        for (const hand of ['right', 'left'] as const) {
          const v = handAtMoment(version, m.bar, m.beatOffset, hand)!;
          expect(v.gives).toEqual([]);
          expect(v.takes).toEqual([]);
          expect(defaultHand(version, m.bar, m.beatOffset, hand)).toBe(hand);
        }
      }
    }
  });
});
