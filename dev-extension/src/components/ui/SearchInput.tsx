import { forwardRef } from 'react';
import type { InputHTMLAttributes } from 'react';
import { cn } from '@utils/cn';

export const SearchInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function SearchInput({ className, ...props }, ref) {
    return (
      <div className="relative">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-devlens-muted"
        >
          <circle cx="11" cy="11" r="7" />
          <path strokeLinecap="round" d="M21 21l-4.3-4.3" />
        </svg>
        <input
          ref={ref}
          type="text"
          className={cn(
            'h-9 w-full rounded-md border border-devlens-border bg-devlens-surface pl-8 pr-3 text-sm text-devlens-text placeholder:text-devlens-muted focus:border-devlens-accent focus:outline-none',
            className,
          )}
          {...props}
        />
      </div>
    );
  },
);
