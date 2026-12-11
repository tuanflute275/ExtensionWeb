import type { DetectionInput, DetectionMatch, PluginDetector } from '@core/types';
import { findAllMatches } from '@utils/regexScan';
import { UNIX_MS_MAX, UNIX_MS_MIN, UNIX_SECONDS_MAX, UNIX_SECONDS_MIN } from './convert';

// Exactly 10 digits (unix seconds) or exactly 13 digits (unix ms), word-bounded so we never
// grab a slice out of a longer digit run (e.g. a 16-digit card number).
const TEN_DIGIT_RE = /\b\d{10}\b/g;
const THIRTEEN_DIGIT_RE = /\b\d{13}\b/g;

// e.g. 2024-01-31T12:34:56, optionally with fractional seconds and a Z or +HH:MM offset.
const ISO_DATE_RE = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:?\d{2})?/g;

const QUICK_TEN_OR_THIRTEEN_RE = /\b\d{10}\b|\b\d{13}\b/;
const QUICK_ISO_RE = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;

export interface TimestampPayload {
  unit: 'seconds' | 'milliseconds' | 'iso';
}

export const timestampDetector: PluginDetector = {
  quickCheck(input: DetectionInput): boolean {
    // Bare numbers are ambiguous, so the cheap pre-filter still requires an actual 10/13-digit
    // run (unix timestamp) or an ISO-shaped date/time run before we bother scanning.
    return QUICK_TEN_OR_THIRTEEN_RE.test(input.text) || QUICK_ISO_RE.test(input.text);
  },

  detect(input: DetectionInput): DetectionMatch[] {
    const matches: DetectionMatch[] = [];

    for (const m of findAllMatches(input.text, TEN_DIGIT_RE)) {
      const n = Number(m.value);
      if (n >= UNIX_SECONDS_MIN && n <= UNIX_SECONDS_MAX) {
        matches.push({
          pluginId: 'timestamp',
          dataType: 'unix-timestamp',
          value: m.value,
          start: m.start,
          end: m.end,
          confidence: 0.4,
          payload: { unit: 'seconds' } satisfies TimestampPayload,
        });
      }
    }

    for (const m of findAllMatches(input.text, THIRTEEN_DIGIT_RE)) {
      const n = Number(m.value);
      if (n >= UNIX_MS_MIN && n <= UNIX_MS_MAX) {
        matches.push({
          pluginId: 'timestamp',
          dataType: 'unix-timestamp',
          value: m.value,
          start: m.start,
          end: m.end,
          confidence: 0.4,
          payload: { unit: 'milliseconds' } satisfies TimestampPayload,
        });
      }
    }

    for (const m of findAllMatches(input.text, ISO_DATE_RE)) {
      matches.push({
        pluginId: 'timestamp',
        dataType: 'iso-date',
        value: m.value,
        start: m.start,
        end: m.end,
        confidence: 0.8,
        payload: { unit: 'iso' } satisfies TimestampPayload,
      });
    }

    return matches;
  },
};
