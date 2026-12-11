import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { sendRuntimeMessage } from '@core/Messaging';
import type { ToolbarPosition } from '@core/types';
import { useCoreServices, useEventBus, useSettings } from '@hooks/index';
import { cn } from '@utils/cn';
import { PluginIcon } from './icons/PluginIcon';
import { IconButton } from './ui/IconButton';

const OFFSET_KEY = 'devlens:toolbarOffset';

interface ToolbarProps {
  visible: boolean;
  onOpenPlugin: (pluginId: string) => void;
  onOpenCommandPalette: () => void;
}

const isVertical = (position: ToolbarPosition): boolean =>
  position === 'left' || position === 'right';

export function Toolbar({
  visible,
  onOpenPlugin,
  onOpenCommandPalette,
}: ToolbarProps): JSX.Element | null {
  const { pluginManager, storage } = useCoreServices();
  const { settings } = useSettings();
  const [offset, setOffset] = useState(80);
  const [hovered, setHovered] = useState(false);
  const dragState = useRef<{ startClientPos: number; startOffset: number } | null>(null);
  const [, forceRender] = useState(0);

  useEffect(() => {
    storage.get(OFFSET_KEY, 80).then(setOffset);
  }, [storage]);

  useEventBus('plugin:enabled-changed', () => forceRender((n) => n + 1));

  const vertical = isVertical(settings.toolbarPosition);

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      event.preventDefault();
      dragState.current = {
        startClientPos: vertical ? event.clientY : event.clientX,
        startOffset: offset,
      };
      const handleMove = (moveEvent: PointerEvent): void => {
        if (!dragState.current) return;
        const clientPos = vertical ? moveEvent.clientY : moveEvent.clientX;
        const delta = clientPos - dragState.current.startClientPos;
        const max = vertical ? window.innerHeight - 120 : window.innerWidth - 120;
        const next = Math.min(Math.max(dragState.current.startOffset + delta, 20), max);
        setOffset(next);
      };
      const handleUp = (): void => {
        dragState.current = null;
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', handleUp);
        setOffset((current) => {
          void storage.set(OFFSET_KEY, current);
          return current;
        });
      };
      window.addEventListener('pointermove', handleMove);
      window.addEventListener('pointerup', handleUp);
    },
    [offset, storage, vertical],
  );

  if (!visible) return null;

  const enabledPlugins = pluginManager.getEnabledPlugins();
  const autoHide = settings.toolbarAutoHide && !hovered;

  const positionStyle: CSSProperties = vertical
    ? { top: offset, [settings.toolbarPosition]: 0 }
    : { left: offset, [settings.toolbarPosition]: 0 };

  return (
    <div
      style={positionStyle}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={cn(
        'pointer-events-auto fixed z-[2147483000] flex animate-devlens-in select-none gap-1 rounded-lg border border-devlens-border bg-devlens-bg/95 p-1.5 shadow-devlens backdrop-blur transition-transform duration-200',
        vertical ? 'flex-col' : 'flex-row',
        autoHide &&
          (settings.toolbarPosition === 'left'
            ? '-translate-x-[calc(100%-6px)]'
            : settings.toolbarPosition === 'right'
              ? 'translate-x-[calc(100%-6px)]'
              : settings.toolbarPosition === 'top'
                ? '-translate-y-[calc(100%-6px)]'
                : 'translate-y-[calc(100%-6px)]'),
      )}
      data-testid="devlens-toolbar"
    >
      <div
        onPointerDown={handlePointerDown}
        title="Drag to reposition"
        className={cn(
          'flex shrink-0 cursor-grab items-center justify-center rounded-md text-devlens-muted hover:bg-devlens-border/40 active:cursor-grabbing',
          vertical ? 'h-3 w-full' : 'h-full w-3',
        )}
      >
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className={cn('h-3 w-3', !vertical && 'rotate-90')}
        >
          <circle cx="6" cy="12" r="1.5" />
          <circle cx="12" cy="12" r="1.5" />
          <circle cx="18" cy="12" r="1.5" />
        </svg>
      </div>

      <div
        className={cn(
          'flex gap-1 overflow-auto',
          vertical ? 'max-h-80 flex-col' : 'max-w-[70vw] flex-row',
        )}
      >
        {enabledPlugins.map((plugin) => (
          <IconButton
            key={plugin.metadata.id}
            label={plugin.metadata.name}
            onClick={() => onOpenPlugin(plugin.metadata.id)}
          >
            <PluginIcon name={plugin.metadata.icon} className="h-4 w-4" />
          </IconButton>
        ))}
      </div>

      <div
        className={cn(
          'flex shrink-0 gap-1 border-devlens-border',
          vertical ? 'flex-col border-t pt-1' : 'flex-row border-l pl-1',
        )}
      >
        <IconButton label="Command Palette (Ctrl+Shift+P)" onClick={onOpenCommandPalette}>
          <PluginIcon name="command" className="h-4 w-4" />
        </IconButton>
        <IconButton
          label="Settings"
          onClick={() => void sendRuntimeMessage({ type: 'devlens/settings/open' })}
        >
          <PluginIcon name="settings" className="h-4 w-4" />
        </IconButton>
      </div>
    </div>
  );
}
