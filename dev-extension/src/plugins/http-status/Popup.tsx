import { useState } from 'react';
import type { PluginPopupProps } from '@core/types';
import { Field } from '@components/ui/Field';
import { SearchInput } from '@components/ui/SearchInput';
import { cn } from '@utils/cn';
import type { HttpStatusCategory, HttpStatusInfo } from './codes';
import {
  HTTP_STATUS_CODES,
  HTTP_STATUS_CODE_SET,
  findStatusByCode,
  getStatusCategory,
} from './codes';

const CATEGORY_LABEL: Record<HttpStatusCategory, string> = {
  informational: 'Informational',
  success: 'Success',
  redirection: 'Redirection',
  'client-error': 'Client Error',
  'server-error': 'Server Error',
};

const CATEGORY_BADGE_CLASSES: Record<HttpStatusCategory, string> = {
  informational: 'bg-devlens-muted/15 text-devlens-muted',
  success: 'bg-devlens-success/15 text-devlens-success',
  redirection: 'bg-devlens-accent/15 text-devlens-accent',
  'client-error': 'bg-devlens-warn/15 text-devlens-warn',
  'server-error': 'bg-devlens-danger/15 text-devlens-danger',
};

function CategoryBadge({ category }: { category: HttpStatusCategory }): JSX.Element {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium',
        CATEGORY_BADGE_CLASSES[category],
      )}
    >
      {CATEGORY_LABEL[category]}
    </span>
  );
}

function StatusDetail({ info }: { info: HttpStatusInfo }): JSX.Element {
  const category = getStatusCategory(info.code);
  return (
    <div className="flex flex-col gap-2 rounded-md border border-devlens-border bg-black/20 p-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-lg font-semibold text-devlens-text">{info.code}</span>
        <CategoryBadge category={category} />
      </div>
      <Field label="Name" value={info.name} mono={false} />
      <div>
        <div className="mb-1 text-xs text-devlens-muted">Description</div>
        <p className="text-xs leading-relaxed text-devlens-text">{info.description}</p>
      </div>
    </div>
  );
}

/** Pulls a known HTTP status code out of a seed/match value, or null if none is present. */
function extractSeedCode(raw: string | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const directMatch = trimmed.match(/\b[1-5]\d{2}\b/);
  if (!directMatch) return null;

  const code = Number(directMatch[0]);
  return HTTP_STATUS_CODE_SET.has(code) ? code : null;
}

export function HttpStatusPopup({ match, seedValue }: PluginPopupProps): JSX.Element {
  const seedCode = extractSeedCode(match?.value ?? seedValue);
  const seedInfo = seedCode !== null ? findStatusByCode(seedCode) : undefined;

  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<HttpStatusInfo | undefined>(undefined);

  if (seedInfo) {
    return <StatusDetail info={seedInfo} />;
  }

  const q = query.trim().toLowerCase();
  const filtered = q
    ? HTTP_STATUS_CODES.filter(
        (info) => String(info.code).includes(q) || info.name.toLowerCase().includes(q),
      )
    : HTTP_STATUS_CODES;

  return (
    <div className="flex flex-col gap-2">
      <SearchInput
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search by code or name..."
      />

      <div className="flex max-h-48 flex-col overflow-y-auto rounded-md border border-devlens-border">
        {filtered.length === 0 && (
          <div className="px-2 py-3 text-center text-xs text-devlens-muted">
            No matching status codes.
          </div>
        )}
        {filtered.map((info) => (
          <button
            key={info.code}
            type="button"
            onClick={() => setSelected(info)}
            className={cn(
              'flex items-center justify-between gap-2 border-b border-devlens-border px-2 py-1.5 text-left text-xs last:border-b-0 hover:bg-devlens-border/30',
              selected?.code === info.code && 'bg-devlens-accent/10',
            )}
          >
            <span className="font-mono text-devlens-text">{info.code}</span>
            <span className="truncate text-devlens-muted">{info.name}</span>
          </button>
        ))}
      </div>

      {selected && <StatusDetail info={selected} />}
    </div>
  );
}
