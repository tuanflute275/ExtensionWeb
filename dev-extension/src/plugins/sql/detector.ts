import type { DetectionInput, DetectionMatch, PluginDetector } from '@core/types';

/** Whole-word statement-starting keyword, allowing the multi-word forms as a single unit. */
const START_KEYWORDS_RE =
  /^(SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM|CREATE\s+TABLE|ALTER\s+TABLE|DROP\s+TABLE|WITH)\b/i;
/** At least one more SQL-ish keyword appearing somewhere else in the text. */
const SECONDARY_KEYWORDS_RE = /\b(FROM|WHERE|JOIN|VALUES|SET|GROUP\s+BY|ORDER\s+BY)\b/i;
/** Cheap pre-filter used by quickCheck — any statement-starting keyword anywhere in the text. */
const ANY_START_KEYWORD_RE = /\b(select|insert|update|delete|create|alter|drop|with)\b/i;

export const sqlDetector: PluginDetector = {
  quickCheck(input: DetectionInput): boolean {
    const text = input.text;
    return text.trim().length >= 10 && text.length <= 20000 && ANY_START_KEYWORD_RE.test(text);
  },

  detect(input: DetectionInput): DetectionMatch[] {
    const text = input.text;
    const leading = text.length - text.trimStart().length;
    const trimmed = text.trim();

    // Both conditions are required to reduce false positives on ordinary sentences that
    // happen to start with a word like "Select..." (e.g. "Select the best option below").
    if (!START_KEYWORDS_RE.test(trimmed)) return [];
    if (!SECONDARY_KEYWORDS_RE.test(trimmed)) return [];

    return [
      {
        pluginId: 'sql',
        dataType: 'sql',
        value: trimmed,
        start: leading,
        end: leading + trimmed.length,
        confidence: 0.55,
      },
    ];
  },
};
