/**
 * The MCP server: three tools over stdio. Never write to stdout except through
 * the transport; stdout carries the protocol.
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { compareMusicXmlToMidi, formatCompare } from './compareTool.ts';
import { checkMeasureTiming, formatTiming } from './timingTool.ts';
import { chordReach, formatReach, KEYBOARDS } from './reachTool.ts';

function respond<T extends object>(data: T, text: string): CallToolResult {
  return { content: [{ type: 'text', text }], structuredContent: data as Record<string, unknown> };
}

function failure(error: unknown): CallToolResult {
  return { isError: true, content: [{ type: 'text', text: error instanceof Error ? error.message : String(error) }] };
}

export function createServer(version = '1.0.0'): McpServer {
  const server = new McpServer({ name: 'musicxml-checks', version });

  server.registerTool(
    'compare_musicxml_to_midi',
    {
      title: 'Compare MusicXML to a reference MIDI',
      description:
        'Compares the notes of a single-part MusicXML file with a reference MIDI of the same piece, for measures up to number `bars`. ' +
        'Both sides reduce to (onset in quarter notes, MIDI pitch); tied continuations are not new onsets, doubled pitches collapse, ' +
        'grace notes must sound just before their main note, and tuplet onsets match within one MIDI tick. Returns the first differences and any timing problems.',
      inputSchema: {
        xmlPath: z.string().describe('Absolute path to the .xml or .musicxml file (single part).'),
        midiPath: z.string().describe('Absolute path to the reference .mid file.'),
        bars: z.number().int().min(0).describe('Last measure number to compare, as printed in the measure number attribute (a pickup numbered 0 is included).'),
        maxDifferences: z.number().int().min(1).optional().describe('How many differences to list. Default 10.'),
      },
    },
    async (args) => {
      try {
        const result = compareMusicXmlToMidi(args);
        return respond(result, formatCompare(result));
      } catch (e) {
        return failure(e);
      }
    },
  );

  server.registerTool(
    'check_measure_timing',
    {
      title: 'Check measure timing in a MusicXML file',
      description:
        'For every measure of every part, lists where each voice ends and the cursor position after each <backup> and <forward>. ' +
        'Flags negative positions, voices that do not fill the bar, bars that do not match the time signature, a first bar shorter than the bar that is not marked implicit="yes" (pickup), and unescaped "&".',
      inputSchema: {
        xmlPath: z.string().describe('Absolute path to the .xml or .musicxml file.'),
      },
    },
    async (args) => {
      try {
        const result = checkMeasureTiming(args);
        return respond(result, formatTiming(result));
      } catch (e) {
        return failure(e);
      }
    },
  );

  server.registerTool(
    'chord_reach',
    {
      title: 'Check whether one hand can reach a chord',
      description:
        'Reach status of simultaneous notes played by one hand, for a given thumb-to-little-finger (1-5) span: comfortable, strain (reachable only with strain) or unreachable, ' +
        'with the centimetres of span still missing. Thresholds are from Boyle, Boyle & Booker (2015). Single chords only; leaps and fast passages are not assessed.',
      inputSchema: {
        notes: z.array(z.union([z.number().int().min(0).max(127), z.string()])).min(1).describe('MIDI numbers (60 = middle C) or note names such as "C4", "F#3", "Bb2".'),
        spanCm: z.number().positive().max(40).describe('The hand\'s 1-5 span in centimetres.'),
        keyboard: z.enum(KEYBOARDS).optional().describe('Keyboard size. Default conventional.'),
      },
    },
    async (args) => {
      try {
        const result = chordReach(args);
        return respond(result, formatReach(result));
      } catch (e) {
        return failure(e);
      }
    },
  );

  return server;
}
