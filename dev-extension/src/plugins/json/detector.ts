import type { DetectionInput, DetectionMatch, PluginDetector } from '@core/types';
import type { JsonPayload } from './parse';
import { findBalancedJsonSpans, isValidJson } from './parse';

/** Opening tag + matching closing tag with the same tag name, spanning the whole trimmed text. */
const XML_TAG_RE = /^<([a-zA-Z][\w:-]*)[^>]*>[\s\S]*<\/\1>$/;
/** A simple `key: value` line, e.g. what you'd find in a YAML document (or a Docker Compose file). */
const YAML_LINE_RE = /^[ \t]*[\w-]+:\s?.+$/;

export const jsonDetector: PluginDetector = {
  quickCheck(input: DetectionInput): boolean {
    const text = input.text;
    return text.trim().length > 0 && text.length <= 20000;
  },

  detect(input: DetectionInput): DetectionMatch[] {
    const matches: DetectionMatch[] = [];
    const text = input.text;
    const leading = text.length - text.trimStart().length;
    const trimmed = text.trim();

    // --- JSON: attempt-parse first (whole trimmed candidate), fall back to a bracket-depth
    // scan for an embedded object/array when the whole text isn't valid JSON on its own. ---
    let wholeIsJsonContainer = false;

    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (parsed !== null && typeof parsed === 'object') {
          matches.push({
            pluginId: 'json',
            dataType: 'json',
            value: trimmed,
            start: leading,
            end: leading + trimmed.length,
            confidence: 0.9,
            payload: { parsed } satisfies JsonPayload,
          });
          wholeIsJsonContainer = true;
        }
        // A validly-parsed bare primitive (e.g. `JSON.parse('"hello"')`) is rejected — not
        // useful as a detected "JSON" match — and falls through to the embedded scan below.
      } catch {
        // Not valid JSON on its own; fall through to the embedded-JSON scan.
      }
    }

    if (!wholeIsJsonContainer) {
      for (const span of findBalancedJsonSpans(text)) {
        try {
          const parsed: unknown = JSON.parse(span.text);
          if (parsed !== null && typeof parsed === 'object') {
            matches.push({
              pluginId: 'json',
              dataType: 'json',
              value: span.text,
              start: span.start,
              end: span.end,
              confidence: 0.9,
              payload: { parsed } satisfies JsonPayload,
            });
          }
        } catch {
          // This bracket-balanced span isn't valid JSON (e.g. `{ not: json, here }` in prose).
        }
      }
    }

    // --- XML ---
    if (trimmed.startsWith('<?xml') || XML_TAG_RE.test(trimmed)) {
      matches.push({
        pluginId: 'json',
        dataType: 'xml',
        value: trimmed,
        start: leading,
        end: leading + trimmed.length,
        confidence: 0.7,
      });
    }

    // --- YAML (heuristic only — at least 2 "key: value" lines, and not itself valid JSON,
    // since valid JSON is technically also valid YAML and we don't want to double-classify). ---
    const keyValueLineCount = text.split(/\r?\n/).filter((line) => YAML_LINE_RE.test(line)).length;
    if (keyValueLineCount >= 2 && !isValidJson(trimmed)) {
      matches.push({
        pluginId: 'json',
        dataType: 'yaml',
        value: text,
        start: 0,
        end: text.length,
        confidence: 0.5,
      });
    }

    return matches;
  },
};
