export interface RegexMatchSpan {
  value: string;
  start: number;
  end: number;
  groups: RegExpExecArray;
}

/**
 * Runs `pattern` against `text` globally and returns every non-overlapping match with its
 * offsets, regardless of whether the caller remembered to add the `g` flag. Nearly every
 * plugin detector is built on top of this — it's the one place that has to get the
 * zero-length-match infinite-loop guard right.
 */
export function findAllMatches(text: string, pattern: RegExp): RegexMatchSpan[] {
  const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
  const re = new RegExp(pattern.source, flags);
  const results: RegexMatchSpan[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    results.push({
      value: match[0],
      start: match.index,
      end: match.index + match[0].length,
      groups: match,
    });
    if (match[0].length === 0) re.lastIndex += 1;
  }
  return results;
}
