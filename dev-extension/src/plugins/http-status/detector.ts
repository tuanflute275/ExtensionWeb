import type { DetectionInput, DetectionMatch, PluginDetector } from '@core/types';
import { findAllMatches } from '@utils/regexScan';
import { HTTP_STATUS_CODE_SET } from './codes';

const STATUS_CODE_RE = /\b[1-5]\d{2}\b/g;
const QUICK_STATUS_CODE_RE = /\b[1-5]\d{2}\b/;

export const httpStatusDetector: PluginDetector = {
  quickCheck(input: DetectionInput): boolean {
    return QUICK_STATUS_CODE_RE.test(input.text);
  },

  detect(input: DetectionInput): DetectionMatch[] {
    const matches: DetectionMatch[] = [];

    for (const m of findAllMatches(input.text, STATUS_CODE_RE)) {
      const code = Number(m.value);
      // Reject any 3-digit number that isn't an actual registered status code (e.g. "250", "999").
      if (!HTTP_STATUS_CODE_SET.has(code)) continue;

      matches.push({
        pluginId: 'http-status',
        dataType: 'http-status',
        value: m.value,
        start: m.start,
        end: m.end,
        // Intentionally conservative: a bare 3-digit number in arbitrary page text is highly
        // ambiguous (port numbers, quantities, truncated years, etc). Even after filtering to
        // known codes, we keep confidence low and rely mainly on the standalone "HTTP Status:
        // Lookup" command / search-and-browse popup for reliable lookups rather than hover
        // auto-detection.
        confidence: 0.25,
      });
    }

    return matches;
  },
};
