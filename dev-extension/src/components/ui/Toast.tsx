import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { cn } from '@utils/cn';

export type ToastTone = 'default' | 'success' | 'danger';

interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  show: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast() called outside <ToastProvider>.');
  return ctx;
}

const TONE_CLASSES: Record<ToastTone, string> = {
  default: 'bg-devlens-surface text-devlens-text border-devlens-border',
  success: 'bg-devlens-success/15 text-devlens-success border-devlens-success/30',
  danger: 'bg-devlens-danger/15 text-devlens-danger border-devlens-danger/30',
};

export function ToastProvider({ children }: { children: ReactNode }): JSX.Element {
  const [items, setItems] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const show = useCallback((message: string, tone: ToastTone = 'default') => {
    const id = `toast-${++counter.current}`;
    setItems((prev) => [...prev, { id, message, tone }]);
    window.setTimeout(() => {
      setItems((prev) => prev.filter((item) => item.id !== id));
    }, 2200);
  }, []);

  const value = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-3 right-3 z-[2147483647] flex flex-col gap-2">
        {items.map((item) => (
          <div
            key={item.id}
            role="status"
            className={cn(
              'pointer-events-auto animate-devlens-in rounded-md border px-3 py-1.5 text-xs font-medium shadow-devlens',
              TONE_CLASSES[item.tone],
            )}
          >
            {item.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
