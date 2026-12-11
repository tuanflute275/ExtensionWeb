import { useState } from 'react';
import type { PluginPopupProps } from '@core/types';
import { CodeBlock } from '@components/ui/CodeBlock';
import { CopyButton } from '@components/ui/CopyButton';
import { cn } from '@utils/cn';
import { findAllMatches } from '@utils/regexScan';
import type { RegexMatchSpan } from '@utils/regexScan';
import type { RegexPayload } from './detector';

const FLAG_LETTERS = ['g', 'i', 'm', 's', 'u', 'y'] as const;
type FlagLetter = (typeof FLAG_LETTERS)[number];

const FLAG_DESCRIPTIONS: Record<FlagLetter, string> = {
  g: 'Global — find all matches',
  i: 'Ignore case',
  m: 'Multiline — ^ and $ match line boundaries',
  s: 'Dot-all — . matches newlines',
  u: 'Unicode',
  y: 'Sticky — match only at lastIndex',
};

const TEXTAREA_CLASS =
  'h-28 w-full resize-y rounded-md border border-devlens-border bg-black/20 p-2 font-mono text-xs text-devlens-text placeholder:text-devlens-muted focus:border-devlens-accent focus:outline-none';

const INPUT_CLASS =
  'h-8 w-full rounded-md border border-devlens-border bg-devlens-surface px-2 font-mono text-xs text-devlens-text placeholder:text-devlens-muted focus:border-devlens-accent focus:outline-none';

function seedFromProps(
  match: PluginPopupProps['match'],
  seedValue: PluginPopupProps['seedValue'],
): {
  pattern: string;
  flags: Set<FlagLetter>;
} {
  if (match?.dataType === 'regex-pattern') {
    const payload = match.payload as RegexPayload | undefined;
    if (payload) {
      const flagSet = new Set<FlagLetter>();
      for (const ch of payload.flags) {
        if ((FLAG_LETTERS as readonly string[]).includes(ch)) flagSet.add(ch as FlagLetter);
      }
      return { pattern: payload.pattern, flags: flagSet };
    }
    // Defensive fallback if a match ever arrives without a payload: strip slashes manually.
    const body = match.value.replace(/^\//, '').replace(/\/[a-z]*$/, '');
    return { pattern: body, flags: new Set<FlagLetter>() };
  }
  return { pattern: seedValue ?? '', flags: new Set<FlagLetter>() };
}

function highlightSpans(text: string, spans: RegexMatchSpan[]): JSX.Element {
  if (spans.length === 0) return <>{text}</>;

  const nodes: JSX.Element[] = [];
  let cursor = 0;
  spans.forEach((m, idx) => {
    if (m.start > cursor) {
      nodes.push(<span key={`t-${idx}`}>{text.slice(cursor, m.start)}</span>);
    }
    nodes.push(
      <mark key={`m-${idx}`} className="rounded bg-devlens-accent/30 px-0.5">
        {text.slice(m.start, m.end) || '​'}
      </mark>,
    );
    cursor = m.end;
  });
  if (cursor < text.length) {
    nodes.push(<span key="t-last">{text.slice(cursor)}</span>);
  }
  return <>{nodes}</>;
}

function MatchRow({ index, match }: { index: number; match: RegexMatchSpan }): JSX.Element {
  const positionalGroups = match.groups.slice(1);
  const namedGroups = match.groups.groups;
  const namedEntries = namedGroups ? Object.entries(namedGroups) : [];

  return (
    <div className="flex flex-col gap-1 rounded-md border border-devlens-border bg-black/20 p-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-devlens-muted">Match #{index + 1}</span>
        <CopyButton value={match.value} label={`Copy match ${index + 1}`} />
      </div>
      <div className="truncate font-mono text-xs text-devlens-text">
        {match.value.length > 0 ? (
          match.value
        ) : (
          <span className="italic text-devlens-muted">(empty match)</span>
        )}
      </div>
      {positionalGroups.length > 0 && (
        <div className="flex flex-col gap-0.5 border-t border-devlens-border/60 pt-1">
          {positionalGroups.map((group, gi) => (
            <div key={gi} className="flex items-center justify-between gap-2">
              <span className="shrink-0 text-[11px] text-devlens-muted">Group {gi + 1}</span>
              <span className="truncate font-mono text-[11px] text-devlens-text">
                {group ?? '(no match)'}
              </span>
            </div>
          ))}
        </div>
      )}
      {namedEntries.length > 0 && (
        <div className="flex flex-col gap-0.5 border-t border-devlens-border/60 pt-1">
          {namedEntries.map(([key, value]) => (
            <div key={key} className="flex items-center justify-between gap-2">
              <span className="shrink-0 text-[11px] text-devlens-muted">{key}</span>
              <span className="truncate font-mono text-[11px] text-devlens-text">
                {value ?? '(no match)'}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function RegexPopup({ match, seedValue }: PluginPopupProps): JSX.Element {
  const seed = seedFromProps(match, seedValue);
  const [pattern, setPattern] = useState(seed.pattern);
  const [flags, setFlags] = useState<Set<FlagLetter>>(seed.flags);
  const [testString, setTestString] = useState('');
  const [replacement, setReplacement] = useState('');

  const flagsString = FLAG_LETTERS.filter((f) => flags.has(f)).join('');

  function toggleFlag(flag: FlagLetter): void {
    setFlags((prev) => {
      const next = new Set(prev);
      if (next.has(flag)) next.delete(flag);
      else next.add(flag);
      return next;
    });
  }

  let regex: RegExp | null = null;
  let regexError: string | null = null;
  if (pattern.length > 0) {
    try {
      regex = new RegExp(pattern, flagsString);
    } catch (err) {
      regexError =
        err instanceof Error ? err.message : 'Unknown error constructing regular expression';
    }
  }

  const matches = regex ? findAllMatches(testString, regex) : [];

  let replacePreview = '';
  let replaceError: string | null = null;
  if (pattern.length > 0 && testString.length > 0) {
    try {
      const forcedGlobalFlags = flagsString.includes('g') ? flagsString : `${flagsString}g`;
      const replaceRegex = new RegExp(pattern, forcedGlobalFlags);
      replacePreview = testString.replace(replaceRegex, replacement);
    } catch (err) {
      replaceError =
        err instanceof Error ? err.message : 'Unknown error constructing regular expression';
    }
  }

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-semibold text-devlens-muted">Pattern</label>
        <div className="flex items-center gap-1 font-mono text-xs text-devlens-muted">
          <span>/</span>
          <input
            className={INPUT_CLASS}
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            placeholder="[a-z]+\d*"
            spellCheck={false}
          />
          <span>/{flagsString}</span>
        </div>
        <div className="flex flex-wrap gap-1">
          {FLAG_LETTERS.map((flag) => (
            <button
              key={flag}
              type="button"
              title={FLAG_DESCRIPTIONS[flag]}
              onClick={() => toggleFlag(flag)}
              className={cn(
                'h-6 w-6 rounded-md border font-mono text-xs transition-colors',
                flags.has(flag)
                  ? 'border-devlens-accent bg-devlens-accent/20 text-devlens-accent'
                  : 'border-devlens-border text-devlens-muted hover:text-devlens-text',
              )}
            >
              {flag}
            </button>
          ))}
        </div>
        {regexError && (
          <p className="text-xs text-devlens-danger">Invalid regular expression: {regexError}</p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-semibold text-devlens-muted">Test string</label>
        <textarea
          className={TEXTAREA_CLASS}
          value={testString}
          onChange={(e) => setTestString(e.target.value)}
          placeholder="Paste text to test against your pattern..."
          spellCheck={false}
        />
      </div>

      {testString.length > 0 && !regexError && (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-devlens-muted">Highlighted</label>
            <span className="text-xs text-devlens-muted">
              {matches.length} match{matches.length === 1 ? '' : 'es'}
            </span>
          </div>
          <div className="whitespace-pre-wrap break-words rounded-md border border-devlens-border bg-black/20 p-2 font-mono text-xs text-devlens-text">
            {highlightSpans(testString, matches)}
          </div>
        </div>
      )}

      {matches.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-devlens-muted">Matches</label>
          <div className="flex max-h-48 flex-col gap-1.5 overflow-auto">
            {matches.map((m, i) => (
              <MatchRow key={i} index={i} match={m} />
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-1.5 border-t border-devlens-border pt-2">
        <label className="text-xs font-semibold text-devlens-muted">Replace</label>
        <input
          className={INPUT_CLASS}
          value={replacement}
          onChange={(e) => setReplacement(e.target.value)}
          placeholder="Replacement (use $1, $2, $<name> for groups)"
          spellCheck={false}
        />
        <p className="text-[11px] text-devlens-muted">
          Preview always runs with the <span className="font-mono">g</span> flag forced on,
          regardless of the flag toggles above, so every occurrence is replaced.
        </p>
        {replaceError ? (
          <p className="text-xs text-devlens-danger">Invalid regular expression: {replaceError}</p>
        ) : (
          <CodeBlock code={replacePreview} language="text" maxHeight={160} wrap />
        )}
      </div>
    </div>
  );
}
