import { clsx } from 'clsx';
import type { ClassValue } from 'clsx';

/** Thin re-export so call sites do `import { cn } from '@utils/cn'` uniformly. */
export function cn(...inputs: ClassValue[]): string {
  return clsx(...inputs);
}
