import { useState } from 'react';
import type { PluginPopupProps } from '@core/types';
import { Button } from '@components/ui/Button';
import { CopyButton } from '@components/ui/CopyButton';
import { Field } from '@components/ui/Field';
import { Tabs } from '@components/ui/Tabs';
import type { UuidPayload } from './detector';
import {
  decodeMongoIdTimestamp,
  decodeUuidV7Timestamp,
  generateNanoId,
  generateUuidV4,
  generateUuidV7,
} from './generate';

function GeneratedRow({
  label,
  value,
  onRegenerate,
}: {
  label: string;
  value: string;
  onRegenerate: () => void;
}): JSX.Element {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-xs font-semibold text-devlens-muted">{label}</span>
        <Button size="sm" variant="ghost" onClick={onRegenerate}>
          Regenerate
        </Button>
      </div>
      <div className="flex items-center gap-1.5 rounded-md border border-devlens-border bg-black/20 px-2 py-1.5">
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-devlens-text">{value}</span>
        <CopyButton value={value} dataType="uuid" pluginId="uuid" />
      </div>
    </div>
  );
}

function GenerateTab(): JSX.Element {
  const [v4, setV4] = useState(generateUuidV4);
  const [v7, setV7] = useState(generateUuidV7);
  const [nano, setNano] = useState(() => generateNanoId());

  return (
    <div className="flex flex-col gap-3">
      <GeneratedRow
        label="UUID v4 (random)"
        value={v4}
        onRegenerate={() => setV4(generateUuidV4())}
      />
      <GeneratedRow
        label="UUID v7 (time-ordered)"
        value={v7}
        onRegenerate={() => setV7(generateUuidV7())}
      />
      <GeneratedRow
        label="NanoID (21 chars)"
        value={nano}
        onRegenerate={() => setNano(generateNanoId())}
      />
    </div>
  );
}

function DetectedTab({ match }: { match: NonNullable<PluginPopupProps['match']> }): JSX.Element {
  const payload = match.payload as UuidPayload | undefined;
  const v7Timestamp = payload?.version === '7' ? decodeUuidV7Timestamp(match.value) : null;
  const mongoTimestamp = match.dataType === 'mongo-id' ? decodeMongoIdTimestamp(match.value) : null;
  const timestamp = v7Timestamp ?? mongoTimestamp;

  return (
    <div className="flex flex-col divide-y divide-devlens-border">
      <Field label="Type" value={match.dataType.toUpperCase()} copyable={false} mono={false} />
      <Field label="Value" value={match.value} />
      {payload?.version && (
        <Field label="Version" value={payload.version} copyable={false} mono={false} />
      )}
      {timestamp && <Field label="Embedded time" value={timestamp.toISOString()} />}
      <Field
        label="Confidence"
        value={`${Math.round(match.confidence * 100)}%`}
        copyable={false}
        mono={false}
      />
    </div>
  );
}

export function UuidPopup({ match }: PluginPopupProps): JSX.Element {
  return (
    <Tabs
      initial={match ? 'detected' : 'generate'}
      tabs={[
        ...(match
          ? [{ id: 'detected', label: 'Detected', content: <DetectedTab match={match} /> }]
          : []),
        { id: 'generate', label: 'Generate', content: <GenerateTab /> },
      ]}
    />
  );
}
