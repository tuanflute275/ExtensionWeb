import { useCallback, useEffect, useState } from 'react';
import { onRuntimeMessage } from '@core/Messaging';
import type { ApiCaptureEntry, CoreServices, DetectionMatch } from '@core/types';
import { CommandPalette } from '@components/CommandPalette';
import { Toolbar } from '@components/Toolbar';
import { ToastProvider } from '@components/ui/Toast';
import { CoreServicesProvider, useCoreServices, useSettings } from '@hooks/index';
import { addApiCapture } from '@plugins/api-inspector/store';
import { setLastContextMenuTarget } from '@plugins/selector/targetStore';
import { PluginPopupHost } from './PluginPopupHost';
import type { ActivePopupState } from './PluginPopupHost';
import { UniversalInspector } from './UniversalInspector';

interface ContentAppProps {
  services: CoreServices;
  rootElement: HTMLElement;
}

function ThemeSync({ rootElement }: { rootElement: HTMLElement }): null {
  const { settings } = useSettings();

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = (): void => {
      const resolved =
        settings.theme === 'system' ? (media.matches ? 'dark' : 'light') : settings.theme;
      rootElement.dataset.devlensTheme = resolved;
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [settings.theme, rootElement]);

  return null;
}

function ContentShell({ rootElement }: { rootElement: HTMLElement }): JSX.Element {
  const services = useCoreServices();
  const [toolbarVisible, setToolbarVisible] = useState(true);
  const [paletteVisible, setPaletteVisible] = useState(false);
  const [activePopup, setActivePopup] = useState<ActivePopupState | null>(null);

  useEffect(() => {
    function handleApiCapture(event: Event): void {
      const entry = (event as CustomEvent<ApiCaptureEntry>).detail;
      void addApiCapture(services.storage, entry);
      services.eventBus.emit('api-inspector:request-captured', { entry });
    }
    window.addEventListener('devlens:api-capture', handleApiCapture);
    return () => window.removeEventListener('devlens:api-capture', handleApiCapture);
  }, [services]);

  const openPopup = useCallback(
    (pluginId: string, seedValue?: string, match?: DetectionMatch): void => {
      setActivePopup({ pluginId, seedValue, match });
    },
    [],
  );

  // Ctrl+Shift+P / Ctrl+Shift+L are registered as chrome.commands (see manifest.config.ts)
  // and relayed from the background service worker below — that keeps them
  // user-remappable from chrome://extensions/shortcuts instead of hardcoded twice.
  useEffect(() => {
    function handleContextMenu(event: MouseEvent): void {
      const target = event.target instanceof Element ? event.target : null;
      setLastContextMenuTarget(target);
      // Alt+Right-click is the documented shortcut for "generate a selector right here" —
      // handled fully in-page so it works with zero round-trip to the background worker.
      // The regular (non-Alt) right-click still shows the native menu, which also carries a
      // "DevLens: Generate Selector" entry wired up in background/index.ts for discoverability.
      if (event.altKey && target) {
        event.preventDefault();
        openPopup('selector');
      }
    }
    document.addEventListener('contextmenu', handleContextMenu, true);
    return () => document.removeEventListener('contextmenu', handleContextMenu, true);
  }, [openPopup]);

  useEffect(() => {
    return onRuntimeMessage((message) => {
      if (message.type === 'devlens/toolbar/toggle') setToolbarVisible((v) => !v);
      if (message.type === 'devlens/command-palette/toggle') setPaletteVisible((v) => !v);
      if (message.type === 'devlens/context-menu/generate-selector') {
        openPopup('selector');
      }
    });
  }, [openPopup]);

  return (
    <>
      <ThemeSync rootElement={rootElement} />
      <Toolbar
        visible={toolbarVisible}
        onOpenPlugin={(pluginId) => openPopup(pluginId)}
        onOpenCommandPalette={() => setPaletteVisible(true)}
      />
      <CommandPalette
        visible={paletteVisible}
        onClose={() => setPaletteVisible(false)}
        onOpenPlugin={(pluginId, seedValue) => openPopup(pluginId, seedValue)}
      />
      <UniversalInspector
        onOpenFull={(pluginId, match) => openPopup(pluginId, match.value, match)}
      />
      <PluginPopupHost active={activePopup} onClose={() => setActivePopup(null)} />
    </>
  );
}

export function ContentApp({ services, rootElement }: ContentAppProps): JSX.Element {
  return (
    <CoreServicesProvider value={services}>
      <ToastProvider>
        <ContentShell rootElement={rootElement} />
      </ToastProvider>
    </CoreServicesProvider>
  );
}
