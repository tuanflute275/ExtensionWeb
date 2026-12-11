import { useEffect, useMemo, useState } from 'react';
import type { ApiCaptureEntry, PluginPopupProps } from '@core/types';
import { Button } from '@components/ui/Button';
import { CodeBlock } from '@components/ui/CodeBlock';
import { CopyButton } from '@components/ui/CopyButton';
import { SearchInput } from '@components/ui/SearchInput';
import { Tabs } from '@components/ui/Tabs';
import { useToast } from '@components/ui/Toast';
import { toAxiosSnippet, toFetchSnippet } from './codegen';
import { toCurl } from './curl';
import { prettyPrintIfJson } from './format';
import { downloadHar } from './harExport';
import { replay } from './replay';
import { clearApiCaptures, getApiCaptures, watchApiCaptures } from './store';

function statusTone(entry: ApiCaptureEntry): string {
  if (entry.error || entry.status === null) return 'text-devlens-danger';
  if (entry.status >= 400) return 'text-devlens-danger';
  if (entry.status >= 300) return 'text-devlens-warn';
  return 'text-devlens-success';
}

function headersText(headers: Record<string, string>): string {
  const lines = Object.entries(headers).map(([k, v]) => `${k}: ${v}`);
  return lines.length ? lines.join('\n') : '(none)';
}

function Detail({ entry, onBack }: { entry: ApiCaptureEntry; onBack: () => void }): JSX.Element {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function onReplay(): Promise<void> {
    setBusy(true);
    const result = await replay(entry);
    setBusy(false);
    toast.show(result.message, result.ok ? 'success' : 'danger');
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Button size="sm" variant="ghost" onClick={onBack}>
          ← Back
        </Button>
        <Button size="sm" onClick={() => void onReplay()} disabled={busy}>
          {busy ? 'Replaying…' : 'Replay'}
        </Button>
        <CopyButton value={toCurl(entry)} label="Copy as cURL" />
      </div>
      <div className="break-all font-mono text-xs text-devlens-text">
        <span className="font-semibold">{entry.method}</span> {entry.url}
      </div>
      {entry.error && <div className="text-xs text-devlens-danger">Error: {entry.error}</div>}
      <Tabs
        tabs={[
          {
            id: 'req',
            label: 'Request',
            content: (
              <div className="flex flex-col gap-2">
                <CodeBlock code={headersText(entry.requestHeaders)} maxHeight={120} />
                <CodeBlock
                  code={entry.requestBody ? prettyPrintIfJson(entry.requestBody) : '(no body)'}
                  maxHeight={160}
                />
              </div>
            ),
          },
          {
            id: 'res',
            label: 'Response',
            content: (
              <div className="flex flex-col gap-2">
                <CodeBlock code={headersText(entry.responseHeaders)} maxHeight={120} />
                <CodeBlock
                  code={entry.responseBody ? prettyPrintIfJson(entry.responseBody) : '(no body)'}
                  maxHeight={200}
                />
              </div>
            ),
          },
          { id: 'curl', label: 'cURL', content: <CodeBlock code={toCurl(entry)} /> },
          { id: 'fetch', label: 'fetch', content: <CodeBlock code={toFetchSnippet(entry)} /> },
          { id: 'axios', label: 'axios', content: <CodeBlock code={toAxiosSnippet(entry)} /> },
        ]}
      />
    </div>
  );
}

export function ApiInspectorPopup({ services }: PluginPopupProps): JSX.Element {
  const { storage } = services;
  const [entries, setEntries] = useState<ApiCaptureEntry[]>([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<ApiCaptureEntry | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getApiCaptures(storage).then((list) => {
      if (!cancelled) setEntries(list);
    });
    const unwatch = watchApiCaptures(storage, setEntries);
    return () => {
      cancelled = true;
      unwatch();
    };
  }, [storage]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter((e) =>
      `${e.method} ${e.url} ${e.status ?? ''}`.toLowerCase().includes(q),
    );
  }, [entries, query]);

  if (selected) return <Detail entry={selected} onBack={() => setSelected(null)} />;

  return (
    <div className="flex flex-col gap-2">
      <SearchInput
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Filter by URL, method, status…"
      />
      <div className="flex items-center gap-2">
        <span className="flex-1 text-xs text-devlens-muted">{filtered.length} request(s)</span>
        <Button
          size="sm"
          disabled={!entries.length}
          onClick={() => downloadHar(entries, 'devlens-capture.har')}
        >
          Export HAR
        </Button>
        <Button
          size="sm"
          variant="danger"
          disabled={!entries.length}
          onClick={() => void clearApiCaptures(storage)}
        >
          Clear
        </Button>
      </div>
      <div className="flex max-h-72 flex-col gap-0.5 overflow-auto">
        {filtered.length === 0 && (
          <div className="p-4 text-center text-xs text-devlens-muted">
            No requests captured yet. fetch/XHR calls made by pages are recorded here (reload the
            page after installing).
          </div>
        )}
        {filtered.map((entry) => (
          <button
            key={entry.id}
            onClick={() => setSelected(entry)}
            className="flex items-center gap-2 rounded-md px-2 py-1 text-left text-xs hover:bg-devlens-border/30"
          >
            <span className="w-10 shrink-0 font-semibold text-devlens-text">{entry.method}</span>
            <span className={`w-8 shrink-0 font-mono ${statusTone(entry)}`}>
              {entry.status ?? 'ERR'}
            </span>
            <span className="min-w-0 flex-1 truncate font-mono text-devlens-muted">
              {entry.url}
            </span>
            <span className="shrink-0 text-devlens-muted">
              {entry.durationMs !== null ? `${Math.round(entry.durationMs)}ms` : ''}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
