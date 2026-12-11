import type { ReactNode } from 'react';
import { CopyButton } from './CopyButton';

interface FieldProps {
  label: string;
  value: string;
  copyable?: boolean;
  mono?: boolean;
  children?: ReactNode;
}

/** Label/value row used across almost every plugin popup (JWT claims, URL parts, color spaces...). */
export function Field({
  label,
  value,
  copyable = true,
  mono = true,
  children,
}: FieldProps): JSX.Element {
  return (
    <div className="flex items-start justify-between gap-2 py-1">
      <span className="mt-0.5 shrink-0 text-xs text-devlens-muted">{label}</span>
      <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
        {children ?? (
          <span
            className={`truncate text-right text-xs text-devlens-text ${mono ? 'font-mono' : ''}`}
          >
            {value}
          </span>
        )}
        {copyable && <CopyButton value={value} label={`Copy ${label}`} />}
      </div>
    </div>
  );
}
