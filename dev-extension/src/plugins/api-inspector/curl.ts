import type { ApiCaptureEntry } from '@core/types';

/**
 * Escapes a value for safe interpolation inside single-quoted POSIX shell arguments:
 * close the quote, emit an escaped literal quote, then reopen the quote. This is the
 * standard technique for embedding a `'` inside a `'...'` shell string.
 */
function shellEscape(value: string): string {
  return `'${value.split("'").join("'\\''")}'`;
}

/**
 * Builds a real, directly-pasteable multi-line `curl` command reproducing a captured
 * request: method (omitted for GET, since curl defaults to it), URL, every request header,
 * and the raw request body (if any) via `--data-raw`.
 */
export function toCurl(entry: ApiCaptureEntry): string {
  const method = entry.method.toUpperCase();
  const lines: string[] = [];

  lines.push(
    method === 'GET'
      ? `curl ${shellEscape(entry.url)}`
      : `curl -X ${method} ${shellEscape(entry.url)}`,
  );

  for (const [name, value] of Object.entries(entry.requestHeaders)) {
    lines.push(`-H ${shellEscape(`${name}: ${value}`)}`);
  }

  if (entry.requestBody) {
    lines.push(`--data-raw ${shellEscape(entry.requestBody)}`);
  }

  return lines.join(' \\\n  ');
}
