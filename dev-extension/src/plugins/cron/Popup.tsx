import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import type { PluginPopupProps } from '@core/types';
import { Button } from '@components/ui/Button';
import { CopyButton } from '@components/ui/CopyButton';
import { DEFAULT_CRON_EXPRESSION, evaluateCronExpression } from './explain';

function initialSeed(
  match: PluginPopupProps['match'],
  seedValue: PluginPopupProps['seedValue'],
): string {
  const seed = match?.value ?? seedValue;
  return seed && seed.trim() !== '' ? seed.trim() : DEFAULT_CRON_EXPRESSION;
}

export function CronPopup({ match, seedValue }: PluginPopupProps): JSX.Element {
  const [expression, setExpression] = useState<string>(() => initialSeed(match, seedValue));

  const evaluation = useMemo(() => evaluateCronExpression(expression), [expression]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <input
          value={expression}
          onChange={(e) => setExpression(e.target.value)}
          placeholder={DEFAULT_CRON_EXPRESSION}
          spellCheck={false}
          className="h-8 min-w-0 flex-1 rounded-md border border-devlens-border bg-devlens-surface px-2 font-mono text-xs text-devlens-text focus:border-devlens-accent focus:outline-none"
        />
        <CopyButton
          value={expression}
          label="Copy expression"
          dataType="cron-expression"
          pluginId="cron"
        />
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setExpression(DEFAULT_CRON_EXPRESSION)}
        >
          Reset
        </Button>
      </div>

      {evaluation.ok ? (
        <>
          <p className="text-xs leading-relaxed text-devlens-text">
            {evaluation.value.explanation}
          </p>
          <div>
            <div className="mb-1 text-xs font-semibold text-devlens-muted">Next 5 runs</div>
            <ul className="flex flex-col gap-1">
              {evaluation.value.nextRuns.map((date) => (
                <li
                  key={date.getTime()}
                  className="rounded-md border border-devlens-border bg-black/20 px-2 py-1 font-mono text-xs text-devlens-text"
                >
                  {format(date, 'PPpp')}
                </li>
              ))}
            </ul>
          </div>
        </>
      ) : (
        <div className="rounded-md border border-devlens-danger/40 bg-devlens-danger/10 px-2 py-1.5 text-xs text-devlens-danger">
          Invalid cron expression: {evaluation.error}
        </div>
      )}
    </div>
  );
}
