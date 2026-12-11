import { useEffect, useMemo, useRef, useState } from 'react';
import type { CoreServices } from '@core/types';
import { PluginIcon } from '@components/icons/PluginIcon';
import { PluginPopupShell } from '@components/PluginPopupShell';
import { IconButton } from '@components/ui/IconButton';
import { SearchInput } from '@components/ui/SearchInput';
import { ToastProvider } from '@components/ui/Toast';
import { CoreServicesProvider, useCoreServices, useSettings } from '@hooks/index';
import { sendToActiveTab } from './activeTab';

function ThemeRoot({ rootRef }: { rootRef: React.RefObject<HTMLDivElement> }): null {
  const { settings } = useSettings();

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = (): void => {
      el.dataset.devlensTheme =
        settings.theme === 'system' ? (media.matches ? 'dark' : 'light') : settings.theme;
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [settings.theme, rootRef]);

  return null;
}

function Launcher({ onOpenPlugin }: { onOpenPlugin: (pluginId: string) => void }): JSX.Element {
  const { pluginManager } = useCoreServices();
  const [query, setQuery] = useState('');

  const plugins = useMemo(() => {
    const enabled = pluginManager.getEnabledPlugins();
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return enabled;
    return enabled.filter((p) => {
      const haystack = [p.metadata.name, p.metadata.description, ...(p.metadata.keywords ?? [])]
        .join(' ')
        .toLowerCase();
      return haystack.includes(trimmed);
    });
  }, [pluginManager, query]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-devlens-border px-3 py-2.5">
        <div className="flex h-6 w-6 items-center justify-center rounded-md bg-devlens-accent/15 text-devlens-accent">
          <PluginIcon name="search" className="h-3.5 w-3.5" />
        </div>
        <h1 className="flex-1 text-sm font-semibold text-devlens-text">DevLens</h1>
        <IconButton
          label="Open Command Palette on this page"
          onClick={() => void sendToActiveTab({ type: 'devlens/command-palette/toggle' })}
        >
          <PluginIcon name="command" className="h-4 w-4" />
        </IconButton>
        <IconButton
          label="Show / hide toolbar on this page"
          onClick={() => void sendToActiveTab({ type: 'devlens/toolbar/toggle' })}
        >
          <PluginIcon name="layers" className="h-4 w-4" />
        </IconButton>
        <IconButton label="Settings" onClick={() => chrome.runtime.openOptionsPage()}>
          <PluginIcon name="settings" className="h-4 w-4" />
        </IconButton>
      </div>

      <div className="border-b border-devlens-border p-2">
        <SearchInput
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search tools…"
          autoFocus
        />
      </div>

      <div className="max-h-[420px] flex-1 overflow-auto p-1.5">
        {plugins.length === 0 && (
          <div className="p-6 text-center text-sm text-devlens-muted">
            {query ? `No tools match “${query}”.` : 'No tools enabled — check Settings.'}
          </div>
        )}
        {plugins.map((plugin) => (
          <button
            key={plugin.metadata.id}
            onClick={() => onOpenPlugin(plugin.metadata.id)}
            className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left hover:bg-devlens-border/30"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-devlens-surface text-devlens-accent">
              <PluginIcon name={plugin.metadata.icon} className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium text-devlens-text">
                {plugin.metadata.name}
              </div>
              <div className="truncate text-xs text-devlens-muted">
                {plugin.metadata.description}
              </div>
            </div>
          </button>
        ))}
      </div>

      <div className="border-t border-devlens-border px-3 py-1.5 text-center text-[11px] text-devlens-muted">
        {plugins.length} tool{plugins.length === 1 ? '' : 's'} available · Ctrl+Shift+P opens the
        Command Palette on any page
      </div>
    </div>
  );
}

function PopupShell(): JSX.Element {
  const { pluginManager } = useCoreServices();
  const [activePluginId, setActivePluginId] = useState<string | null>(null);
  const activePlugin = activePluginId ? pluginManager.get(activePluginId) : undefined;
  const services = useCoreServices();

  if (activePlugin?.PopupComponent) {
    const PopupComponent = activePlugin.PopupComponent;
    return (
      <PluginPopupShell
        metadata={activePlugin.metadata}
        onClose={() => setActivePluginId(null)}
        width={380}
      >
        <PopupComponent onClose={() => setActivePluginId(null)} services={services} />
      </PluginPopupShell>
    );
  }

  return <Launcher onOpenPlugin={setActivePluginId} />;
}

export function PopupApp({ services }: { services: CoreServices }): JSX.Element {
  const rootRef = useRef<HTMLDivElement>(null);

  return (
    <CoreServicesProvider value={services}>
      <ToastProvider>
        <div
          id="devlens-root"
          ref={rootRef}
          className="min-h-[300px] w-[380px] bg-devlens-bg text-devlens-text"
        >
          <ThemeRoot rootRef={rootRef} />
          <PopupShell />
        </div>
      </ToastProvider>
    </CoreServicesProvider>
  );
}
