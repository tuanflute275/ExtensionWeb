import type { DetectionInput, DetectionMatch, PluginDetector } from '@core/types';

/** A JS-style regex literal: `/body/flags`, body allows any escaped char, flags restricted to a-z. */
const REGEX_LITERAL_RE = /^\/(?:[^/\\\n]|\\.)+\/[a-z]*$/;
/** Only the six real JS regex flag letters — further validation beyond the loose `[a-z]*` above. */
const VALID_FLAGS_RE = /^[gimsuy]*$/;

export interface RegexPayload {
  /** The pattern body with the surrounding `/.../ ` slashes stripped off. */
  pattern: string;
  flags: string;
}

export const regexDetector: PluginDetector = {
  quickCheck(input: DetectionInput): boolean {
    const trimmed = input.text.trim();
    return trimmed.length >= 2 && trimmed.length <= 2000 && trimmed.startsWith('/');
  },

  detect(input: DetectionInput): DetectionMatch[] {
    const text = input.text;
    const leading = text.length - text.trimStart().length;
    const trimmed = text.trim();

    if (!REGEX_LITERAL_RE.test(trimmed)) return [];

    const lastSlash = trimmed.lastIndexOf('/');
    const flags = trimmed.slice(lastSlash + 1);
    if (!VALID_FLAGS_RE.test(flags)) return [];

    const pattern = trimmed.slice(1, lastSlash);
    if (pattern.length === 0) return [];

    return [
      {
        pluginId: 'regex',
        dataType: 'regex-pattern',
        value: trimmed,
        start: leading,
        end: leading + trimmed.length,
        confidence: 0.6,
        payload: { pattern, flags } satisfies RegexPayload,
      },
    ];
  },
};
