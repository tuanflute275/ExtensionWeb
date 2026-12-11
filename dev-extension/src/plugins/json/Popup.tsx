import { useState } from 'react';
import type { PluginPopupProps } from '@core/types';
import { Button } from '@components/ui/Button';
import { CodeBlock } from '@components/ui/CodeBlock';
import { CopyButton } from '@components/ui/CopyButton';
import { SearchInput } from '@components/ui/SearchInput';
import { Tabs } from '@components/ui/Tabs';
import { Toggle } from '@components/ui/Toggle';
import { Tree } from '@components/ui/Tree';
import type { JsonValue } from '@components/ui/Tree';
import { useDebouncedValue } from '@hooks/index';
import { downloadFile } from './download';
import { beautifyJson, beautifyXml, minifyJson } from './format';
import type { JsonPayload } from './parse';

const TEXTAREA_CLASS =
  'h-40 w-full resize-y rounded-md border border-devlens-border bg-black/20 p-2 font-mono text-xs text-devlens-text placeholder:text-devlens-muted focus:border-devlens-accent focus:outline-none';

/** Renders a Tree/Raw tabbed view for a value already known to be valid JSON text. */
function JsonViewer({ raw }: { raw: string }): JSX.Element {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 150);
  const [minified, setMinified] = useState(false);

  let parsed: JsonValue | undefined;
  let parseError: string | null = null;
  try {
    parsed = JSON.parse(raw) as JsonValue;
  } catch (err) {
    parseError = err instanceof Error ? err.message : 'Unknown parse error';
  }

  if (parseError || parsed === undefined) {
    return (
      <div className="rounded-md border border-devlens-danger/40 bg-devlens-danger/10 p-3 text-xs text-devlens-danger">
        Invalid JSON: {parseError}
      </div>
    );
  }

  let formatted: string;
  let formatError: string | null = null;
  try {
    formatted = minified ? minifyJson(raw) : beautifyJson(raw);
  } catch (err) {
    formatted = raw;
    formatError = err instanceof Error ? err.message : 'Unknown format error';
  }

  return (
    <div className="flex w-full flex-col gap-2">
      <Tabs
        tabs={[
          {
            id: 'tree',
            label: 'Tree',
            content: (
              <div className="flex flex-col gap-2">
                <SearchInput
                  placeholder="Filter keys / values..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <Tree data={parsed} searchTerm={debouncedSearch} />
              </div>
            ),
          },
          {
            id: 'raw',
            label: 'Raw',
            content: (
              <div className="flex flex-col gap-2">
                <Toggle
                  checked={minified}
                  onChange={setMinified}
                  label={minified ? 'Minified' : 'Beautified'}
                />
                {formatError && <span className="text-xs text-devlens-danger">{formatError}</span>}
                <CodeBlock code={formatted} language="json" maxHeight={260} />
              </div>
            ),
          },
        ]}
      />
      <div className="flex items-center justify-between gap-2 border-t border-devlens-border pt-2">
        <CopyButton value={formatted} label="Copy value" dataType="json" pluginId="json" />
        <Button
          size="sm"
          variant="secondary"
          onClick={() => downloadFile(formatted, 'devlens-export.json', 'application/json')}
        >
          Download
        </Button>
      </div>
    </div>
  );
}

/** Simpler read-only view for detected XML/YAML — pretty-print (XML only), copy, download. */
function MarkupViewer({ raw, kind }: { raw: string; kind: 'xml' | 'yaml' }): JSX.Element {
  let displayText = raw;
  if (kind === 'xml') {
    try {
      displayText = beautifyXml(raw);
    } catch {
      displayText = raw; // fall back to the untouched original if the tokenizer chokes on it
    }
  }

  const filename = kind === 'xml' ? 'devlens-export.xml' : 'devlens-export.yaml';
  const mimeType = kind === 'xml' ? 'application/xml' : 'application/x-yaml';

  return (
    <div className="flex w-full flex-col gap-2">
      <CodeBlock code={displayText} language={kind} maxHeight={280} wrap />
      <div className="flex items-center justify-between gap-2 border-t border-devlens-border pt-2">
        <CopyButton value={displayText} label="Copy value" dataType={kind} pluginId="json" />
        <Button
          size="sm"
          variant="secondary"
          onClick={() => downloadFile(displayText, filename, mimeType)}
        >
          Download
        </Button>
      </div>
    </div>
  );
}

/** No match and no seed at all — user pastes their own JSON, parsed live. */
function PasteModePopup(): JSX.Element {
  const [text, setText] = useState('');

  return (
    <div className="flex w-full flex-col gap-2">
      <textarea
        className={TEXTAREA_CLASS}
        placeholder="Paste JSON here to inspect it..."
        value={text}
        onChange={(e) => setText(e.target.value)}
        spellCheck={false}
      />
      {text.trim() ? (
        <JsonViewer raw={text} />
      ) : (
        <p className="text-xs text-devlens-muted">
          Paste a JSON object or array above to explore it as a tree.
        </p>
      )}
    </div>
  );
}

export function JsonPopup({ match, seedValue }: PluginPopupProps): JSX.Element {
  if (match?.dataType === 'xml') {
    return <MarkupViewer raw={match.value} kind="xml" />;
  }

  if (match?.dataType === 'yaml') {
    return <MarkupViewer raw={match.value} kind="yaml" />;
  }

  if (match?.dataType === 'json') {
    const payload = match.payload as JsonPayload | undefined;
    const raw =
      payload && payload.parsed !== undefined ? JSON.stringify(payload.parsed) : match.value;
    return <JsonViewer raw={raw} />;
  }

  if (seedValue && seedValue.trim().length > 0) {
    return <JsonViewer raw={seedValue} />;
  }

  return <PasteModePopup />;
}
