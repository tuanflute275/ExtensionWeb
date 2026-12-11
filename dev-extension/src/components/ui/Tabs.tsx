import { useState } from 'react';
import type { ReactNode } from 'react';
import { cn } from '@utils/cn';

export interface TabDef {
  id: string;
  label: string;
  content: ReactNode;
}

export function Tabs({ tabs, initial }: { tabs: TabDef[]; initial?: string }): JSX.Element {
  const [active, setActive] = useState(initial ?? tabs[0]?.id);
  const activeTab = tabs.find((t) => t.id === active) ?? tabs[0];

  return (
    <div>
      <div role="tablist" className="flex gap-1 border-b border-devlens-border px-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={tab.id === active}
            onClick={() => setActive(tab.id)}
            className={cn(
              'relative px-2.5 py-1.5 text-xs font-medium text-devlens-muted transition-colors hover:text-devlens-text',
              tab.id === active && 'text-devlens-accent',
            )}
          >
            {tab.label}
            {tab.id === active && (
              <span className="absolute inset-x-1 -bottom-px h-0.5 rounded-full bg-devlens-accent" />
            )}
          </button>
        ))}
      </div>
      <div className="p-2">{activeTab?.content}</div>
    </div>
  );
}
