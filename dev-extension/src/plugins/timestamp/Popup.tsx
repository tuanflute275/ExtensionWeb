import { useMemo, useState } from 'react';
import type { PluginPopupProps } from '@core/types';
import { Button } from '@components/ui/Button';
import { Field } from '@components/ui/Field';
import { buildConversion, parseTimestampInput } from './convert';

function initialSeed(
  match: PluginPopupProps['match'],
  seedValue: PluginPopupProps['seedValue'],
): string {
  const seed = match?.value ?? seedValue;
  return seed && seed.trim() !== '' ? seed.trim() : String(Date.now());
}

export function TimestampPopup({ match, seedValue }: PluginPopupProps): JSX.Element {
  const [input, setInput] = useState<string>(() => initialSeed(match, seedValue));

  const conversion = useMemo(() => {
    const date = parseTimestampInput(input);
    return date ? buildConversion(date) : null;
  }, [input]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Unix seconds, unix ms, or ISO 8601"
          spellCheck={false}
          className="h-8 min-w-0 flex-1 rounded-md border border-devlens-border bg-devlens-surface px-2 font-mono text-xs text-devlens-text focus:border-devlens-accent focus:outline-none"
        />
        <Button size="sm" variant="secondary" onClick={() => setInput(String(Date.now()))}>
          Now
        </Button>
      </div>

      {conversion ? (
        <div className="flex flex-col divide-y divide-devlens-border">
          <Field label="Unix (seconds)" value={String(conversion.unixSeconds)} />
          <Field label="Unix (ms)" value={String(conversion.unixMs)} />
          <Field label="ISO 8601" value={conversion.iso} />
          <Field label="UTC string" value={conversion.utc} />
          <Field label="Local string" value={conversion.local} />
          <Field label="Relative" value={conversion.relative} mono={false} />
        </div>
      ) : (
        <div className="rounded-md border border-devlens-danger/40 bg-devlens-danger/10 px-2 py-1.5 text-xs text-devlens-danger">
          Invalid date/timestamp
        </div>
      )}
    </div>
  );
}
