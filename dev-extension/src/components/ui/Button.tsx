import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@utils/cn';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md';

const VARIANT_CLASSES: Record<Variant, string> = {
  primary: 'bg-devlens-accent text-white hover:brightness-110',
  secondary:
    'bg-devlens-surface text-devlens-text border border-devlens-border hover:bg-devlens-border/40',
  ghost: 'bg-transparent text-devlens-text hover:bg-devlens-border/40',
  danger: 'bg-devlens-danger text-white hover:brightness-110',
};

const SIZE_CLASSES: Record<Size, string> = {
  sm: 'h-7 px-2 text-xs gap-1',
  md: 'h-8 px-3 text-sm gap-1.5',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  ...props
}: ButtonProps): JSX.Element {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center rounded-md font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      )}
      {...props}
    />
  );
}
