import type { DetectionInput, DetectionMatch, PluginDetector } from '@core/types';
import { findAllMatches } from '@utils/regexScan';

const GUID_BRACED_RE = /\{[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\}/gi;
const UUID_RE = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const MONGO_ID_RE = /\b[0-9a-f]{24}\b/gi;
const NANOID_RE = /(?<![A-Za-z0-9_-])[A-Za-z0-9_-]{21}(?![A-Za-z0-9_-])/g;

export interface UuidPayload {
  /** The RFC4122 version nibble ('4', '7', ...), or null if the string isn't a versioned UUID. */
  version: string | null;
}

export const uuidDetector: PluginDetector = {
  quickCheck(input: DetectionInput): boolean {
    return input.text.length >= 21 && input.text.length <= 4000 && /[0-9a-f]{8}/i.test(input.text);
  },

  detect(input: DetectionInput): DetectionMatch[] {
    const matches: DetectionMatch[] = [];

    for (const m of findAllMatches(input.text, GUID_BRACED_RE)) {
      const version = m.value.replace(/[{}]/g, '').charAt(14) || null;
      matches.push({
        pluginId: 'uuid',
        dataType: 'guid',
        value: m.value,
        start: m.start,
        end: m.end,
        confidence: 0.95,
        payload: { version } satisfies UuidPayload,
      });
    }
    for (const m of findAllMatches(input.text, UUID_RE)) {
      const version = m.value.charAt(14) || null;
      matches.push({
        pluginId: 'uuid',
        dataType: 'uuid',
        value: m.value,
        start: m.start,
        end: m.end,
        confidence: 0.9,
        payload: { version } satisfies UuidPayload,
      });
    }
    for (const m of findAllMatches(input.text, MONGO_ID_RE)) {
      matches.push({
        pluginId: 'uuid',
        dataType: 'mongo-id',
        value: m.value,
        start: m.start,
        end: m.end,
        confidence: 0.55,
      });
    }
    for (const m of findAllMatches(input.text, NANOID_RE)) {
      matches.push({
        pluginId: 'uuid',
        dataType: 'nanoid',
        value: m.value,
        start: m.start,
        end: m.end,
        confidence: 0.3,
      });
    }

    return matches;
  },
};
