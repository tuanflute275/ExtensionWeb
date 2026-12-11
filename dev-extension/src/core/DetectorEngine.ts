import type { DetectionInput, DetectionMatch, IDetectorEngine, IPluginManager } from './types';

/**
 * Runs every enabled plugin's detector over a piece of text and resolves overlapping
 * matches (e.g. a JSON blob that also contains an email address) by preferring the
 * larger span first, then the higher confidence score.
 */
export class DetectorEngine implements IDetectorEngine {
  constructor(private readonly pluginManager: IPluginManager) {}

  scan(input: DetectionInput): DetectionMatch[] {
    if (!input.text || input.text.length === 0) return [];

    const raw: DetectionMatch[] = [];
    for (const plugin of this.pluginManager.getEnabledPlugins()) {
      const detector = plugin.detector;
      if (!detector) continue;
      try {
        if (!detector.quickCheck(input)) continue;
        raw.push(...detector.detect(input));
      } catch (error) {
        console.error(`[DevLens] Detector for plugin "${plugin.metadata.id}" threw:`, error);
      }
    }
    return DetectorEngine.resolveOverlaps(raw);
  }

  scanBest(input: DetectionInput): DetectionMatch | null {
    const matches = this.scan(input);
    return matches[0] ?? null;
  }

  /** Sorts by span length desc, then confidence desc, and drops matches nested inside a
   *  higher-ranked one so hovering a JWT doesn't also surface a "base64 segment" match. */
  private static resolveOverlaps(matches: DetectionMatch[]): DetectionMatch[] {
    const sorted = [...matches].sort((a, b) => {
      const lenDiff = b.end - b.start - (a.end - a.start);
      if (lenDiff !== 0) return lenDiff;
      return b.confidence - a.confidence;
    });

    const kept: DetectionMatch[] = [];
    for (const candidate of sorted) {
      const overlapsKept = kept.some((k) => candidate.start < k.end && candidate.end > k.start);
      if (!overlapsKept) kept.push(candidate);
    }
    return kept.sort((a, b) => b.confidence - a.confidence);
  }
}
