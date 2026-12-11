import { useEffect, useMemo, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import type { ClipboardHistoryEntry, DetectableDataType, PluginPopupProps } from '@core/types';
import { Button } from '@components/ui/Button';
import { CopyButton } from '@components/ui/CopyButton';
import { IconButton } from '@components/ui/IconButton';
import { SearchInput } from '@components/ui/SearchInput';
import { useDebouncedValue } from '@hooks/index';
import {
  clearClipboardHistory,
  getClipboardHistory,
  inferDataTypeLabel,
  removeClipboardHistoryEntry,
  watchClipboardHistory,
} from '@utils/clipboardHistory';

const SEARCH_DEBOUNCE_MS = 250;

/** ClipboardHistoryEntry.dataType is `DetectableDataType | 'text'` — CopyButton only accepts DetectableDataType. */
function toDetectableDataType(
  dataType: ClipboardHistoryEntry['dataType'],
): DetectableDataType | undefined {
  return dataType === 'text' ? undefined : dataType;
}

function EntryRow({
  entry,
  onRemove,
}: {
  entry: ClipboardHistoryEntry;
  onRemove: (id: string) => void;
}): JSX.Element {
  return (
    <div className="flex items-start gap-2 border-b border-devlens-border py-2 last:border-b-0">
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-2">
          <span className="rounded bg-devlens-border/40 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-devlens-muted">
            {inferDataTypeLabel(entry.dataType)}
          </span>
          <span className="text-[10px] text-devlens-muted">
            {formatDistanceToNow(new Date(entry.createdAt), { addSuffix: true })}
          </span>
        </div>
        <p className="truncate font-mono text-xs text-devlens-text" title={entry.value}>
          {entry.value}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <CopyButton
          value={entry.value}
          dataType={toDetectableDataType(entry.dataType)}
          pluginId="clipboard-history"
        />
        <IconButton label="Delete entry" onClick={() => onRemove(entry.id)}>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            className="h-4 w-4"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
          </svg>
        </IconButton>
      </div>
    </div>
  );
}

export function ClipboardHistoryPopup({ services }: PluginPopupProps): JSX.Element {
  const { storage } = services;
  const [entries, setEntries] = useState<ClipboardHistoryEntry[]>([]);
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, SEARCH_DEBOUNCE_MS);

  useEffect(() => {
    let cancelled = false;

    // `watch` only fires on subsequent changes, so seed the initial list explicitly.
    void getClipboardHistory(storage).then((initial) => {
      if (!cancelled) setEntries(initial);
    });

    const unsubscribe = watchClipboardHistory(storage, (next) => {
      if (!cancelled) setEntries(next);
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [storage]);

  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter((entry) => entry.value.toLowerCase().includes(q));
  }, [entries, debouncedQuery]);

  const handleRemove = (id: string): void => {
    void removeClipboardHistoryEntry(storage, id);
  };

  const handleClearAll = (): void => {
    if (window.confirm('Clear all clipboard history?')) {
      void clearClipboardHistory(storage);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <SearchInput
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search clipboard history…"
      />

      <div className="max-h-80 min-h-[80px] overflow-y-auto">
        {filtered.length === 0 ? (
          <p className="px-1 py-6 text-center text-xs text-devlens-muted">
            {entries.length === 0
              ? 'No clipboard history yet — copy a value from any DevLens tool to see it here.'
              : 'No entries match your search.'}
          </p>
        ) : (
          filtered.map((entry) => <EntryRow key={entry.id} entry={entry} onRemove={handleRemove} />)
        )}
      </div>

      <Button variant="danger" size="sm" onClick={handleClearAll} disabled={entries.length === 0}>
        Clear all
      </Button>
    </div>
  );
}
