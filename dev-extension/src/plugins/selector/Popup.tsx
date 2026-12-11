import { useEffect, useMemo, useState } from 'react';
import type { PluginPopupProps, SelectorCandidate, SelectorExport } from '@core/types';
import { Button } from '@components/ui/Button';
import { CodeBlock } from '@components/ui/CodeBlock';
import { buildExports, generateCandidates } from './generate';
import { getLastContextMenuTarget, setLastContextMenuTarget } from './targetStore';

const EXPORT_LABELS: [keyof SelectorExport, string][] = [
  ['css', 'CSS'],
  ['xpath', 'XPath'],
  ['javascript', 'JavaScript'],
  ['playwright', 'Playwright'],
  ['cypress', 'Cypress'],
  ['puppeteer', 'Puppeteer'],
  ['seleniumJava', 'Selenium (Java)'],
  ['seleniumCSharp', 'Selenium (C#)'],
  ['robotFramework', 'Robot Framework'],
];

function scoreColor(score: number): string {
  if (score >= 80) return 'text-devlens-success';
  if (score >= 50) return 'text-devlens-warn';
  return 'text-devlens-danger';
}

export function SelectorPopup(_props: PluginPopupProps): JSX.Element {
  const [target, setTarget] = useState<Element | null>(() => getLastContextMenuTarget());
  const [picking, setPicking] = useState(false);
  const [selected, setSelected] = useState(0);

  useEffect(() => {
    if (!picking) return;
    const onClick = (event: MouseEvent): void => {
      event.preventDefault();
      event.stopPropagation();
      const el = event.target instanceof Element ? event.target : null;
      if (el) {
        setLastContextMenuTarget(el);
        setTarget(el);
        setSelected(0);
      }
      setPicking(false);
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setPicking(false);
    };
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [picking]);

  const candidates: SelectorCandidate[] = useMemo(
    () => (target ? generateCandidates(target) : []),
    [target],
  );
  const current = candidates[selected];
  const exports = useMemo(() => (current ? buildExports(current) : null), [current]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Button size="sm" variant="primary" onClick={() => setPicking(true)}>
          {picking ? 'Click an element… (Esc to cancel)' : 'Pick element'}
        </Button>
        {target && (
          <span className="truncate font-mono text-xs text-devlens-muted">
            &lt;{target.tagName.toLowerCase()}&gt;
          </span>
        )}
      </div>
      {!target && (
        <div className="text-xs text-devlens-muted">
          Alt + right-click an element, or press “Pick element”, to generate selectors.
        </div>
      )}
      {candidates.length > 0 && (
        <div className="flex flex-col gap-1">
          {candidates.map((c, i) => (
            <button
              key={`${c.strategy}-${i}`}
              onClick={() => setSelected(i)}
              className={`flex items-center gap-2 rounded-md border px-2 py-1 text-left text-xs ${
                i === selected
                  ? 'border-devlens-accent bg-devlens-accent/10'
                  : 'border-devlens-border'
              }`}
              title={c.warnings.join('\n')}
            >
              <span className={`w-7 shrink-0 font-semibold ${scoreColor(c.qualityScore)}`}>
                {c.qualityScore}
              </span>
              <span className="w-20 shrink-0 text-devlens-muted">{c.strategy}</span>
              <span className="min-w-0 flex-1 truncate font-mono text-devlens-text">
                {c.css ?? c.xpath}
              </span>
            </button>
          ))}
        </div>
      )}
      {current && current.warnings.length > 0 && (
        <ul className="list-disc pl-4 text-xs text-devlens-warn">
          {current.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}
      {exports &&
        EXPORT_LABELS.filter(([key]) => exports[key]).map(([key, label]) => (
          <div key={key}>
            <div className="mb-1 text-xs font-semibold text-devlens-muted">{label}</div>
            <CodeBlock code={exports[key]} maxHeight={80} wrap />
          </div>
        ))}
    </div>
  );
}
