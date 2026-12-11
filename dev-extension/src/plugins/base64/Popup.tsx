import { useMemo, useState } from 'react';
import type { PluginPopupProps } from '@core/types';
import { CodeBlock } from '@components/ui/CodeBlock';
import { Tabs } from '@components/ui/Tabs';
import { decodeBase64, encodeBase64, looksLikeBase64 } from './codec';

const TEXTAREA_CLASSES =
  'w-full resize-none rounded-md border border-devlens-border bg-black/20 px-2 py-1.5 font-mono text-xs text-devlens-text outline-none focus:border-devlens-accent';

function DecodeTab({ initialValue }: { initialValue: string }): JSX.Element {
  const [input, setInput] = useState(initialValue);
  const result = useMemo(() => decodeBase64(input), [input]);
  const trimmed = input.trim();

  return (
    <div className="flex flex-col gap-2">
      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Paste Base64 to decode…"
        rows={3}
        spellCheck={false}
        className={TEXTAREA_CLASSES}
      />
      {trimmed &&
        (result.ok ? (
          result.image ? (
            <div className="flex flex-col gap-2">
              <img
                src={result.image.dataUrl}
                alt="Decoded preview"
                className="max-w-full rounded"
              />
              <span className="text-xs text-devlens-muted">{result.image.mimeType}</span>
            </div>
          ) : (
            <CodeBlock code={result.text} wrap maxHeight={220} />
          )
        ) : (
          <div className="rounded-md border border-devlens-danger/40 bg-devlens-danger/10 px-2 py-1.5 text-xs text-devlens-danger">
            {result.error ?? 'Invalid Base64'}
          </div>
        ))}
    </div>
  );
}

function EncodeTab(): JSX.Element {
  const [input, setInput] = useState('');
  const encoded = useMemo(() => (input ? encodeBase64(input) : ''), [input]);

  return (
    <div className="flex flex-col gap-2">
      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Type text to encode…"
        rows={3}
        spellCheck={false}
        className={TEXTAREA_CLASSES}
      />
      {encoded && <CodeBlock code={encoded} wrap maxHeight={220} />}
    </div>
  );
}

export function Base64Popup({ match, seedValue }: PluginPopupProps): JSX.Element {
  const seed = match?.value ?? seedValue ?? '';
  const initialTab = seed && looksLikeBase64(seed) ? 'decode' : 'encode';

  return (
    <Tabs
      initial={initialTab}
      tabs={[
        { id: 'decode', label: 'Decode', content: <DecodeTab initialValue={seed} /> },
        { id: 'encode', label: 'Encode', content: <EncodeTab /> },
      ]}
    />
  );
}
