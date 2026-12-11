import { useState } from 'react';
import type { PluginPopupProps } from '@core/types';
import { Button } from '@components/ui/Button';
import { CodeBlock } from '@components/ui/CodeBlock';
import { beautifySql, minifySql, uppercaseSql } from './format';

const TEXTAREA_CLASS =
  'h-36 w-full resize-y rounded-md border border-devlens-border bg-black/20 p-2 font-mono text-xs text-devlens-text placeholder:text-devlens-muted focus:border-devlens-accent focus:outline-none';

type ActionKind = 'beautify' | 'uppercase' | 'minify';

const ACTION_LABEL: Record<ActionKind, string> = {
  beautify: 'Beautify',
  uppercase: 'Uppercase Keywords',
  minify: 'Minify',
};

export function SqlPopup({ match, seedValue }: PluginPopupProps): JSX.Element {
  const [sql, setSql] = useState(match?.value ?? seedValue ?? '');
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastAction, setLastAction] = useState<ActionKind | null>(null);

  function runAction(kind: ActionKind): void {
    try {
      const output =
        kind === 'beautify'
          ? beautifySql(sql)
          : kind === 'uppercase'
            ? uppercaseSql(sql)
            : minifySql(sql);
      setResult(output);
      setError(null);
      setLastAction(kind);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error formatting SQL');
      setResult(null);
      setLastAction(kind);
    }
  }

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-semibold text-devlens-muted">SQL</label>
        <textarea
          className={TEXTAREA_CLASS}
          value={sql}
          onChange={(e) => setSql(e.target.value)}
          placeholder="SELECT * FROM users WHERE id = 1;"
          spellCheck={false}
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Button size="sm" variant="secondary" onClick={() => runAction('beautify')}>
          Beautify
        </Button>
        <Button size="sm" variant="secondary" onClick={() => runAction('uppercase')}>
          Uppercase Keywords
        </Button>
        <Button size="sm" variant="secondary" onClick={() => runAction('minify')}>
          Minify
        </Button>
      </div>

      {error && (
        <p className="rounded-md border border-devlens-danger/40 bg-devlens-danger/10 p-2 text-xs text-devlens-danger">
          Could not format SQL: {error}
        </p>
      )}

      {result !== null && !error && (
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-devlens-muted">
            Result{lastAction ? ` — ${ACTION_LABEL[lastAction]}` : ''}
          </label>
          <CodeBlock code={result} language="sql" maxHeight={260} />
        </div>
      )}
    </div>
  );
}
