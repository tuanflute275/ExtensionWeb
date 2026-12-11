/**
 * Shared body-formatting helpers for the API Inspector detail views and code generators.
 */

/**
 * Pretty-prints a request/response body when it looks like JSON (starts with `{` or `[`
 * once whitespace is trimmed). Falls back to the original raw text whenever the body isn't
 * valid JSON, so non-JSON payloads (HTML, plain text, form-encoded strings, ...) still render.
 */
export function prettyPrintIfJson(value: string): string {
  const trimmed = value.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      return JSON.stringify(JSON.parse(trimmed), null, 2);
    } catch {
      return value;
    }
  }
  return value;
}
