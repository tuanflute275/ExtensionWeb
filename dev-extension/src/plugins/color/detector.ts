import type { DetectionInput, DetectionMatch, PluginDetector } from '@core/types';
import { findAllMatches } from '@utils/regexScan';

// Lookaround-anchored so `#` colors never match as a nested substring of a longer hex/word run.
const HEX_COLOR_RE = /(?<![#\w])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![0-9a-z])/gi;
const RGB_COLOR_RE = /\brgba?\([\d.\s,%]+\)/gi;
const HSL_COLOR_RE = /\bhsla?\([\d.\s,%deg]+\)/gi;

const QUICK_RE = /#[0-9a-f]{3}|rgba?\(|hsla?\(/i;

/** Detects CSS hex/rgb()/hsl() color literals. Fairly unambiguous syntactically, so confidence is high. */
export const colorDetector: PluginDetector = {
  quickCheck(input: DetectionInput): boolean {
    return QUICK_RE.test(input.text);
  },

  detect(input: DetectionInput): DetectionMatch[] {
    const matches: DetectionMatch[] = [];

    for (const m of findAllMatches(input.text, HEX_COLOR_RE)) {
      matches.push({
        pluginId: 'color',
        dataType: 'hex-color',
        value: m.value,
        start: m.start,
        end: m.end,
        confidence: 0.7,
      });
    }
    for (const m of findAllMatches(input.text, RGB_COLOR_RE)) {
      matches.push({
        pluginId: 'color',
        dataType: 'rgb-color',
        value: m.value,
        start: m.start,
        end: m.end,
        confidence: 0.7,
      });
    }
    for (const m of findAllMatches(input.text, HSL_COLOR_RE)) {
      matches.push({
        pluginId: 'color',
        dataType: 'hsl-color',
        value: m.value,
        start: m.start,
        end: m.end,
        confidence: 0.7,
      });
    }

    return matches;
  },
};
