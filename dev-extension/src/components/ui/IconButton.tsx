import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@utils/cn';

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  children: ReactNode;
  active?: boolean;
}

export function IconButton({
  label,
  children,
  active,
  className,
  ...props
}: IconButtonProps): JSX.Element {
  return (
    <button
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex h-7 w-7 items-center justify-center rounded-md text-devlens-muted transition-colors hover:bg-devlens-border/50 hover:text-devlens-text',
        active && 'bg-devlens-accent/15 text-devlens-accent',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
