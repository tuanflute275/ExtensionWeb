import type { DetectionInput, DetectionMatch, PluginDetector } from '@core/types';
import { findAllMatches } from '@utils/regexScan';

// Lookaround-anchored (rather than \b) because '+' and '/' aren't \w chars — without this a
// match could start/end mid-token inside a longer base64-alphabet run.
const BASE64_RE = /(?<![A-Za-z0-9+/=])[A-Za-z0-9+/]{16,}={0,2}(?![A-Za-z0-9+/=])/g;
// Non-global twin for `quickCheck` — a global regex's `.test()` carries `lastIndex` state across
// calls, which would make repeated quickChecks flaky.
const BASE64_QUICK_RE = /[A-Za-z0-9+/]{16,}={0,2}/;

/**
 * Detects base64-looking tokens. Deliberately ambiguous (any long alnum-ish run qualifies), so
 * confidence is kept low — this is a "maybe" signal, not a strong one.
 */
export const base64Detector: PluginDetector = {
  quickCheck(input: DetectionInput): boolean {
    return input.text.length >= 16 && BASE64_QUICK_RE.test(input.text);
  },

  detect(input: DetectionInput): DetectionMatch[] {
    const matches: DetectionMatch[] = [];
    for (const m of findAllMatches(input.text, BASE64_RE)) {
      matches.push({
        pluginId: 'base64',
        dataType: 'base64',
        value: m.value,
        start: m.start,
        end: m.end,
        confidence: 0.4,
      });
    }
    return matches;
  },
};
