import type { DetectionInput, DetectionMatch, PluginDetector } from '@core/types';
import { findAllMatches } from '@utils/regexScan';
import { decodeJwt } from './decode';

/**
 * Structural JWT shape: three base64url segments separated by dots (the signature segment
 * may legitimately be empty for an unsigned "alg":"none" token). This alone is a cheap,
 * over-eager filter — three arbitrary dot-separated alnum/`-`/`_` chunks match it too (e.g.
 * "com.example.pkg"). It only decides what's worth *attempting* to decode; every candidate
 * is then actually base64url-decoded and JSON-parsed, and only reported as a match if the
 * decoded header is a real JSON object with a string `alg` property.
 */
const JWT_SHAPE_RE = /[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/;

function hasStringAlg(header: unknown): boolean {
  return (
    typeof header === 'object' &&
    header !== null &&
    !Array.isArray(header) &&
    typeof (header as Record<string, unknown>).alg === 'string'
  );
}

export const jwtDetector: PluginDetector = {
  quickCheck(input: DetectionInput): boolean {
    return input.text.length >= 16 && input.text.length <= 8000 && JWT_SHAPE_RE.test(input.text);
  },

  detect(input: DetectionInput): DetectionMatch[] {
    const matches: DetectionMatch[] = [];

    for (const m of findAllMatches(input.text, JWT_SHAPE_RE)) {
      const decoded = decodeJwt(m.value);
      if (!decoded || !hasStringAlg(decoded.header)) continue;

      matches.push({
        pluginId: 'jwt',
        dataType: 'jwt',
        value: m.value,
        start: m.start,
        end: m.end,
        confidence: 0.9,
        payload: decoded,
      });
    }

    return matches;
  },
};
