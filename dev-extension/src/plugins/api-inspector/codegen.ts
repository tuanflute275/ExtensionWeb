import type { ApiCaptureEntry } from '@core/types';

const INDENT = '  ';

/** Renders `entry.requestHeaders` as a JS object-literal body, one `"key": "value"` per line. */
function renderHeaderLines(headers: Record<string, string>, indent: string): string | null {
  const entries = Object.entries(headers);
  if (entries.length === 0) return null;
  return entries
    .map(([name, value]) => `${indent}${JSON.stringify(name)}: ${JSON.stringify(value)}`)
    .join(',\n');
}

/**
 * Re-indents a `JSON.stringify(x, null, 2)` block (whose lines after the first start at
 * column 0) so it nests correctly under a `key: <value>` line written at `baseIndent`.
 */
function reindent(pretty: string, baseIndent: string): string {
  return pretty
    .split('\n')
    .map((line, i) => (i === 0 ? line : `${baseIndent}${line}`))
    .join('\n');
}

/** Formats a captured request body for use as an Axios `data:` value: a real object literal
 * when the body is valid JSON, otherwise a plain (safely escaped) string literal. */
function formatAxiosData(body: string, baseIndent: string): string {
  try {
    const parsed: unknown = JSON.parse(body);
    return reindent(JSON.stringify(parsed, null, 2), baseIndent);
  } catch {
    return JSON.stringify(body);
  }
}

/** Produces a valid, pasteable `fetch(...)` snippet reproducing a captured request. */
export function toFetchSnippet(entry: ApiCaptureEntry): string {
  const optionLines: string[] = [`${INDENT}method: ${JSON.stringify(entry.method.toUpperCase())}`];

  const headerLines = renderHeaderLines(entry.requestHeaders, `${INDENT}${INDENT}`);
  if (headerLines) {
    optionLines.push(`${INDENT}headers: {\n${headerLines}\n${INDENT}}`);
  }

  if (entry.requestBody) {
    optionLines.push(`${INDENT}body: ${JSON.stringify(entry.requestBody)}`);
  }

  return `fetch(${JSON.stringify(entry.url)}, {\n${optionLines.join(',\n')}\n});`;
}

/** Produces a valid, pasteable `axios({...})` snippet reproducing a captured request. */
export function toAxiosSnippet(entry: ApiCaptureEntry): string {
  const optionLines: string[] = [
    `${INDENT}method: ${JSON.stringify(entry.method.toLowerCase())}`,
    `${INDENT}url: ${JSON.stringify(entry.url)}`,
  ];

  const headerLines = renderHeaderLines(entry.requestHeaders, `${INDENT}${INDENT}`);
  if (headerLines) {
    optionLines.push(`${INDENT}headers: {\n${headerLines}\n${INDENT}}`);
  }

  if (entry.requestBody) {
    optionLines.push(`${INDENT}data: ${formatAxiosData(entry.requestBody, INDENT)}`);
  }

  return `axios({\n${optionLines.join(',\n')}\n});`;
}
