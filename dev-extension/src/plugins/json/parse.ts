/**
 * Real parsing helpers for the JSON/XML/YAML plugin — no regex-guessing for JSON.
 * A bracket-depth scanner locates embedded JSON blobs inside larger, otherwise-invalid text
 * (e.g. a log line that has a JSON payload tacked on the end), and a small tag tokenizer
 * drives a genuine XML re-indenter.
 */

/** Pre-parsed JSON payload a detector match can carry so the popup doesn't need to re-parse. */
export interface JsonPayload {
  parsed: unknown;
}

/** True iff `text` parses as JSON (any JSON value — object, array, string, number, ...). */
export function isValidJson(text: string): boolean {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

const OPEN_TO_CLOSE: Record<string, string> = { '{': '}', '[': ']' };
const CLOSERS = new Set(['}', ']']);

/**
 * Given the index of an opening `{` or `[` in `text`, walks forward tracking bracket depth
 * (via a stack, so `{`/`[`/`}`/`]` must nest correctly) while skipping over the contents of
 * double-quoted string literals — including escaped characters and escaped quotes — so a
 * `}` or `"` inside a JSON string never miscounts as structural. Returns the index of the
 * matching closing bracket, or -1 if the brackets never balance (unterminated / malformed).
 */
export function findMatchingBracketEnd(text: string, openIndex: number): number {
  const openChar = text[openIndex];
  if (openChar !== '{' && openChar !== '[') return -1;

  const stack: string[] = [OPEN_TO_CLOSE[openChar] as string];
  let inString = false;

  for (let i = openIndex + 1; i < text.length; i += 1) {
    const ch = text[i];

    if (inString) {
      if (ch === '\\') {
        i += 1; // skip the escaped character (e.g. the `"` in `\"`, or the `\` in `\\`)
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      continue;
    }

    if (ch === '{' || ch === '[') {
      stack.push(OPEN_TO_CLOSE[ch] as string);
      continue;
    }

    if (ch !== undefined && CLOSERS.has(ch)) {
      const expected = stack.pop();
      if (expected !== ch) return -1; // mismatched nesting, not valid JSON structure
      if (stack.length === 0) return i;
    }
  }

  return -1; // never closed
}

export interface JsonSpan {
  start: number;
  end: number;
  text: string;
}

/**
 * Scans the entire input for balanced `{...}` / `[...]` spans using `findMatchingBracketEnd`.
 * Used when the whole candidate text isn't valid JSON on its own but may contain one or more
 * embedded JSON objects/arrays (e.g. surrounded by log prefixes or prose). Does not attempt to
 * `JSON.parse` the spans itself — callers decide what to do with a structurally-balanced span.
 */
export function findBalancedJsonSpans(text: string): JsonSpan[] {
  const spans: JsonSpan[] = [];
  let i = 0;

  while (i < text.length) {
    const ch = text[i];
    if (ch === '{' || ch === '[') {
      const end = findMatchingBracketEnd(text, i);
      if (end !== -1) {
        spans.push({ start: i, end: end + 1, text: text.slice(i, end + 1) });
        i = end + 1;
        continue;
      }
    }
    i += 1;
  }

  return spans;
}

// ---------------------------------------------------------------------------
// Minimal XML tokenizer + re-indenter
// ---------------------------------------------------------------------------

type XmlTokenType = 'open' | 'close' | 'self-close' | 'text' | 'decl' | 'comment';

interface XmlToken {
  type: XmlTokenType;
  raw: string;
  tagName?: string;
}

const TAG_OR_COMMENT_RE = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<[^>]+>/g;
const OPEN_TAG_NAME_RE = /^<\s*([a-zA-Z_][\w:.-]*)/;
const CLOSE_TAG_NAME_RE = /^<\/\s*([a-zA-Z_][\w:.-]*)/;

function tokenizeXml(xml: string): XmlToken[] {
  const tokens: XmlToken[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  TAG_OR_COMMENT_RE.lastIndex = 0;
  while ((match = TAG_OR_COMMENT_RE.exec(xml)) !== null) {
    if (match.index > lastIndex) {
      const text = xml.slice(lastIndex, match.index).trim();
      if (text) tokens.push({ type: 'text', raw: text });
    }

    const raw = match[0];
    if (raw.startsWith('<!--')) {
      tokens.push({ type: 'comment', raw });
    } else if (raw.startsWith('<?')) {
      tokens.push({ type: 'decl', raw });
    } else if (raw.startsWith('</')) {
      const name = CLOSE_TAG_NAME_RE.exec(raw)?.[1];
      tokens.push({ type: 'close', raw, tagName: name });
    } else if (raw.endsWith('/>')) {
      const name = OPEN_TAG_NAME_RE.exec(raw)?.[1];
      tokens.push({ type: 'self-close', raw, tagName: name });
    } else {
      const name = OPEN_TAG_NAME_RE.exec(raw)?.[1];
      tokens.push({ type: 'open', raw, tagName: name });
    }

    lastIndex = TAG_OR_COMMENT_RE.lastIndex;
  }

  if (lastIndex < xml.length) {
    const text = xml.slice(lastIndex).trim();
    if (text) tokens.push({ type: 'text', raw: text });
  }

  return tokens;
}

/**
 * A genuine minimal XML pretty-printer: tokenizes `<...>` tags (open/close/self-close/decl/
 * comment) plus the text runs between them, then reindents 2-spaces-per-depth-level as it
 * walks the token stream, incrementing depth on `open` and decrementing on `close`. A leaf
 * element whose only child is a single text node (e.g. `<a>hello</a>`) is collapsed onto one
 * line rather than split across three, which is what every real XML formatter does.
 */
export function beautifyXml(xml: string, indentSize = 2): string {
  const tokens = tokenizeXml(xml.trim());
  const lines: string[] = [];
  let depth = 0;
  const pad = (d: number): string => ' '.repeat(Math.max(d, 0) * indentSize);

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!token) continue;

    if (token.type === 'close') {
      depth = Math.max(depth - 1, 0);
      lines.push(`${pad(depth)}${token.raw}`);
      continue;
    }

    if (token.type === 'open') {
      const next = tokens[i + 1];
      const afterNext = tokens[i + 2];
      const isCollapsedLeaf =
        next?.type === 'text' && afterNext?.type === 'close' && afterNext.tagName === token.tagName;

      if (isCollapsedLeaf && next) {
        lines.push(`${pad(depth)}${token.raw}${next.raw}${afterNext.raw}`);
        i += 2;
        continue;
      }

      lines.push(`${pad(depth)}${token.raw}`);
      depth += 1;
      continue;
    }

    // self-close, decl, comment, stray text
    lines.push(`${pad(depth)}${token.raw}`);
  }

  return lines.join('\n');
}
