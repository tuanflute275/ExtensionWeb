import { useEffect, useMemo, useRef, useState } from 'react';
import type { ClipboardHistoryEntry, ResolvedCommand } from '@core/types';
import { useClipboard, useCoreServices } from '@hooks/index';
import { getClipboardHistory } from '@utils/clipboardHistory';
import { cn } from '@utils/cn';
import { PluginIcon } from './icons/PluginIcon';
import { Kbd } from './ui/Kbd';
import { SearchInput } from './ui/SearchInput';

type PaletteItem =
  | { kind: 'command'; id: string; command: ResolvedCommand }
  | { kind: 'clipboard'; id: string; entry: ClipboardHistoryEntry };

interface CommandPaletteProps {
  visible: boolean;
  onClose: () => void;
  onOpenPlugin: (pluginId: string, seedValue?: string) => void;
}

export function CommandPalette({
  visible,
  onClose,
  onOpenPlugin,
}: CommandPaletteProps): JSX.Element | null {
  const services = useCoreServices();
  const { commandRegistry, storage } = services;
  const { copy } = useClipboard();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [history, setHistory] = useState<ClipboardHistoryEntry[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!visible) return;
    setQuery('');
    setActiveIndex(0);
    void getClipboardHistory(storage).then(setHistory);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 10);
    return () => window.clearTimeout(timer);
  }, [visible, storage]);

  const items = useMemo<PaletteItem[]>(() => {
    const commandItems: PaletteItem[] = commandRegistry
      .search(query)
      .map((command) => ({
        kind: 'command' as const,
        id: `cmd-${command.pluginId}-${command.id}`,
        command,
      }));

    const trimmed = query.trim().toLowerCase();
    const clipboardItems: PaletteItem[] = (
      trimmed.length === 0
        ? history.slice(0, 5)
        : history.filter((entry) => entry.value.toLowerCase().includes(trimmed)).slice(0, 8)
    ).map((entry) => ({ kind: 'clipboard' as const, id: `clip-${entry.id}`, entry }));

    return [...commandItems, ...clipboardItems];
  }, [commandRegistry, query, history]);

  const runItem = (item: PaletteItem): void => {
    if (item.kind === 'command') {
      onOpenPlugin(item.command.pluginId);
      void commandRegistry.runById(item.command.id, {
        selectionText: window.getSelection()?.toString() ?? null,
        targetElement: null,
        pageUrl: window.location.href,
        services,
        openPopup: (pluginId, seed) => onOpenPlugin(pluginId, seed?.value),
      });
    } else {
      void copy(item.entry.value, {
        dataType: item.entry.dataType === 'text' ? undefined : item.entry.dataType,
      });
    }
    onClose();
  };

  useEffect(() => {
    if (!visible) return;
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActiveIndex((i) => Math.min(i + 1, items.length - 1));
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveIndex((i) => Math.max(i - 1, 0));
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const item = items[activeIndex];
        if (item) runItem(item);
      }
    }
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, items, activeIndex]);

  if (!visible) return null;

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-[2147483647] flex animate-devlens-in items-start justify-center bg-black/40 pt-[12vh]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[70vh] w-[560px] max-w-[92vw] animate-devlens-pop flex-col overflow-hidden rounded-xl border border-devlens-border bg-devlens-bg shadow-devlens"
      >
        <div className="border-b border-devlens-border p-2">
          <SearchInput
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Search tools, commands, plugins, clipboard history…"
          />
        </div>
        <div className="flex-1 overflow-auto p-1">
          {items.length === 0 && (
            <div className="p-6 text-center text-sm text-devlens-muted">
              No matches for “{query}”.
            </div>
          )}
          {items.map((item, index) => (
            <button
              key={item.id}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => runItem(item)}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left',
                index === activeIndex ? 'bg-devlens-accent/15' : 'hover:bg-devlens-border/30',
              )}
            >
              {item.kind === 'command' ? (
                <>
                  <PluginIcon
                    name={item.command.icon ?? 'box'}
                    className="h-4 w-4 shrink-0 text-devlens-accent"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm text-devlens-text">{item.command.title}</div>
                    <div className="truncate text-xs text-devlens-muted">
                      {item.command.pluginName}
                    </div>
                  </div>
                  {item.command.shortcut && <Kbd combo={item.command.shortcut} />}
                </>
              ) : (
                <>
                  <PluginIcon
                    name="clipboard-list"
                    className="h-4 w-4 shrink-0 text-devlens-muted"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-mono text-sm text-devlens-text">
                      {item.entry.value}
                    </div>
                    <div className="truncate text-xs text-devlens-muted">Clipboard history</div>
                  </div>
                </>
              )}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 border-t border-devlens-border px-3 py-1.5 text-xs text-devlens-muted">
          <span className="flex items-center gap-1">
            <Kbd combo="up" /> <Kbd combo="down" /> Navigate
          </span>
          <span className="flex items-center gap-1">
            <Kbd combo="enter" /> Select
          </span>
          <span className="flex items-center gap-1">
            <Kbd combo="escape" /> Close
          </span>
        </div>
      </div>
    </div>
  );
}
