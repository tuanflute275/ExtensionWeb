import { useEffect, useState } from 'react';
import type { DetectableDataType, PluginPopupProps } from '@core/types';
import { CopyButton } from '@components/ui/CopyButton';
import { computeAllHashes, hashMd5 } from './generate';

function HashRow({
  label,
  value,
  dataType,
}: {
  label: string;
  value: string;
  dataType: DetectableDataType;
}): JSX.Element {
  return (
    <div>
      <div className="mb-1 text-xs font-semibold text-devlens-muted">{label}</div>
      <div className="flex items-center gap-1.5 rounded-md border border-devlens-border bg-black/20 px-2 py-1.5">
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-devlens-text">
          {value || '—'}
        </span>
        <CopyButton value={value} dataType={dataType} pluginId="hash" />
      </div>
    </div>
  );
}

export function HashPopup({ match, seedValue }: PluginPopupProps): JSX.Element {
  const [input, setInput] = useState(match?.value ?? seedValue ?? '');
  const [sha1, setSha1] = useState('');
  const [sha256, setSha256] = useState('');

  const md5 = input ? hashMd5(input) : '';

  useEffect(() => {
    let cancelled = false;
    if (!input) {
      setSha1('');
      setSha256('');
      return;
    }
    void computeAllHashes(input).then((result) => {
      if (!cancelled) {
        setSha1(result.sha1);
        setSha256(result.sha256);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [input]);

  return (
    <div className="flex flex-col gap-3">
      {match && (
        <div className="rounded-md bg-devlens-accent/10 px-2 py-1 text-xs text-devlens-accent">
          Detected as: {match.dataType.toUpperCase()}
        </div>
      )}
      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Type or paste text to hash…"
        rows={3}
        spellCheck={false}
        className="w-full resize-none rounded-md border border-devlens-border bg-black/20 px-2 py-1.5 font-mono text-xs text-devlens-text outline-none focus:border-devlens-accent"
      />
      <div className="flex flex-col gap-2">
        <HashRow label="MD5" value={md5} dataType="md5" />
        <HashRow label="SHA-1" value={sha1} dataType="sha1" />
        <HashRow label="SHA-256" value={sha256} dataType="sha256" />
      </div>
    </div>
  );
}
