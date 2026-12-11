import { useState } from 'react';
import type { DetectableDataType } from '@core/types';
import { useClipboard } from '@hooks/useClipboard';
import { cn } from '@utils/cn';
import { IconButton } from './IconButton';

interface CopyButtonProps {
  value: string;
  label?: string;
  dataType?: DetectableDataType;
  pluginId?: string;
  className?: string;
}

export function CopyButton({
  value,
  label = 'Copy',
  dataType,
  pluginId,
  className,
}: CopyButtonProps): JSX.Element {
  const { copy } = useClipboard();
  const [copied, setCopied] = useState(false);

  return (
    <IconButton
      label={label}
      className={cn(className)}
      onClick={() => {
        void copy(value, { dataType, pluginId });
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1200);
      }}
    >
      {copied ? (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          className="h-4 w-4"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      ) : (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          className="h-4 w-4"
        >
          <rect x="9" y="9" width="12" height="12" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      )}
    </IconButton>
  );
}
