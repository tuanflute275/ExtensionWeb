import { useState } from 'react';
import type { PluginPopupProps } from '@core/types';
import { Button } from '@components/ui/Button';
import { CodeBlock } from '@components/ui/CodeBlock';
import { Toggle } from '@components/ui/Toggle';
import { generateParagraphs, generateSentences, generateWords } from './generate';

type Unit = 'words' | 'sentences' | 'paragraphs';

const DEFAULT_COUNT = 3;
const MIN_COUNT = 1;
const MAX_COUNT = 50;

function isUnit(value: string | undefined): value is Unit {
  return value === 'words' || value === 'sentences' || value === 'paragraphs';
}

function generate(unit: Unit, count: number, startClassic: boolean): string {
  switch (unit) {
    case 'words':
      return generateWords(count, startClassic);
    case 'sentences':
      return generateSentences(count, startClassic);
    case 'paragraphs':
      return generateParagraphs(count, startClassic);
  }
}

function clampCount(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_COUNT;
  return Math.min(MAX_COUNT, Math.max(MIN_COUNT, Math.floor(value)));
}

export function LoremPopup({ seedValue }: PluginPopupProps): JSX.Element {
  const initialUnit: Unit = isUnit(seedValue) ? seedValue : 'paragraphs';
  const [unit, setUnit] = useState<Unit>(initialUnit);
  const [count, setCount] = useState<number>(DEFAULT_COUNT);
  const [startClassic, setStartClassic] = useState<boolean>(true);
  const [output, setOutput] = useState<string>(() => generate(initialUnit, DEFAULT_COUNT, true));

  const handleGenerate = (): void => {
    setOutput(generate(unit, count, startClassic));
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <select
          value={unit}
          onChange={(e) => setUnit(e.target.value as Unit)}
          className="rounded-md border border-devlens-border bg-devlens-surface px-2 py-1 text-sm text-devlens-text"
        >
          <option value="words">Words</option>
          <option value="sentences">Sentences</option>
          <option value="paragraphs">Paragraphs</option>
        </select>
        <input
          type="number"
          min={MIN_COUNT}
          max={MAX_COUNT}
          value={count}
          onChange={(e) => setCount(clampCount(Number(e.target.value)))}
          className="w-16 rounded-md border border-devlens-border bg-devlens-surface px-2 py-1 text-sm text-devlens-text"
        />
        <Button size="sm" variant="primary" onClick={handleGenerate} className="ml-auto">
          Generate
        </Button>
      </div>

      <Toggle
        checked={startClassic}
        onChange={setStartClassic}
        label="Start with classic opening"
      />

      <CodeBlock code={output} wrap language="text" />
    </div>
  );
}
