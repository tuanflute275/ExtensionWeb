import type { DetectionInput, DetectionMatch, PluginDetector } from '@core/types';
import { findAllMatches } from '@utils/regexScan';

// Word-boundary anchored so a 64-char sha256 never also spuriously yields a nested 32/40 match —
// \b only fires at the edges of a contiguous hex/word run, never inside one.
const HEX_32_RE = /\b[0-9a-f]{32}\b/gi;
const HEX_40_RE = /\b[0-9a-f]{40}\b/gi;
const HEX_64_RE = /\b[0-9a-f]{64}\b/gi;

/**
 * Detects standalone hex strings that look like checksums, classified purely by length.
 * Ambiguous by nature (e.g. a 40-char hex string could equally be a git commit SHA — that's a
 * different plugin's concern), so confidence is kept modest across the board.
 */
export const hashDetector: PluginDetector = {
  quickCheck(input: DetectionInput): boolean {
    return input.text.length >= 32 && /[0-9a-f]{32}/i.test(input.text);
  },

  detect(input: DetectionInput): DetectionMatch[] {
    const matches: DetectionMatch[] = [];

    for (const m of findAllMatches(input.text, HEX_64_RE)) {
      matches.push({
        pluginId: 'hash',
        dataType: 'sha256',
        value: m.value,
        start: m.start,
        end: m.end,
        confidence: 0.6,
      });
    }
    for (const m of findAllMatches(input.text, HEX_40_RE)) {
      matches.push({
        pluginId: 'hash',
        dataType: 'sha1',
        value: m.value,
        start: m.start,
        end: m.end,
        confidence: 0.5,
      });
    }
    for (const m of findAllMatches(input.text, HEX_32_RE)) {
      matches.push({
        pluginId: 'hash',
        dataType: 'md5',
        value: m.value,
        start: m.start,
        end: m.end,
        confidence: 0.55,
      });
    }

    return matches;
  },
};
