import type { DetectionInput, DetectionMatch, PluginDetector } from '@core/types';

// A single cron field: digits, '*', commas, dashes, slashes, and letter abbreviations
// (JAN-DEC, MON-SUN) — \w covers both digits and letters.
const CRON_FIELD_RE = /^[\w*,-/]+$/;

// The whole trimmed candidate must be 5 or 6 whitespace-separated cron-shaped fields
// (5 = minute..dayOfWeek, 6 = with a leading/trailing seconds field, as cron-parser allows).
const CRON_WHOLE_RE = /^([\w*,-/]+\s+){4,5}[\w*,-/]+$/;

function splitFields(text: string): string[] {
  return text.trim().split(/\s+/);
}

export const cronDetector: PluginDetector = {
  quickCheck(input: DetectionInput): boolean {
    const trimmed = input.text.trim();
    if (!trimmed) return false;
    const tokens = splitFields(trimmed);
    // Cheap pre-filter: at least 4 whitespace-separated tokens, all made of cron-safe chars.
    return tokens.length >= 4 && tokens.every((t) => CRON_FIELD_RE.test(t));
  },

  detect(input: DetectionInput): DetectionMatch[] {
    const original = input.text;
    const trimmed = original.trim();
    if (!trimmed) return [];

    const tokens = splitFields(trimmed);
    if (tokens.length < 5 || tokens.length > 6) return [];
    if (!tokens.every((t) => CRON_FIELD_RE.test(t))) return [];
    if (!CRON_WHOLE_RE.test(trimmed)) return [];

    const start = original.indexOf(trimmed);
    if (start === -1) return [];

    return [
      {
        pluginId: 'cron',
        dataType: 'cron-expression',
        value: trimmed,
        start,
        end: start + trimmed.length,
        // Inherently ambiguous — arbitrary space-separated tokens (e.g. a short log line)
        // can look cron-field-shaped too, so this stays a low/medium confidence signal.
        confidence: 0.45,
      },
    ];
  },
};
