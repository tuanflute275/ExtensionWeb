import type { ReactNode } from 'react';
import type { PluginMetadata } from '@core/types';
import { PluginIcon } from './icons/PluginIcon';
import { IconButton } from './ui/IconButton';

interface PluginPopupShellProps {
  metadata: PluginMetadata;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}

/** The consistent header/body/footer chrome every plugin popup renders inside. */
export function PluginPopupShell({
  metadata,
  onClose,
  children,
  footer,
  width = 340,
}: PluginPopupShellProps): JSX.Element {
  return (
    <div
      style={{ width }}
      className="flex max-h-[80vh] animate-devlens-pop flex-col overflow-hidden rounded-lg border border-devlens-border bg-devlens-bg shadow-devlens"
    >
      <div className="flex items-center gap-2 border-b border-devlens-border px-3 py-2">
        <PluginIcon name={metadata.icon} className="h-4 w-4 text-devlens-accent" />
        <h2 className="flex-1 truncate text-sm font-semibold text-devlens-text">{metadata.name}</h2>
        <IconButton label="Close" onClick={onClose}>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            className="h-4 w-4"
          >
            <path strokeLinecap="round" d="M18 6L6 18M6 6l12 12" />
          </svg>
        </IconButton>
      </div>
      <div className="flex-1 overflow-auto px-3 py-2">{children}</div>
      {footer && <div className="border-t border-devlens-border px-3 py-2">{footer}</div>}
    </div>
  );
}
