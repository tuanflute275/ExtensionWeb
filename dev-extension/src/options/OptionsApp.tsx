import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { CoreServices, ThemeMode, ToolbarPosition } from '@core/types';
import { DEFAULT_SETTINGS } from '@core/types';
import { PluginIcon } from '@components/icons/PluginIcon';
import { Button } from '@components/ui/Button';
import { Toggle } from '@components/ui/Toggle';
import { ToastProvider, useToast } from '@components/ui/Toast';
import { CoreServicesProvider, useCoreServices, useSettings } from '@hooks/index';
import { clearClipboardHistory } from '@utils/clipboardHistory';
import { clearApiCaptures } from '@plugins/api-inspector/store';

const SELECT_CLASS =
  'h-8 rounded-md border border-devlens-border bg-devlens-surface px-2 text-sm text-devlens-text outline-none focus:border-devlens-accent';

function Section({ title, children }: { title: string; children: ReactNode }): JSX.Element {
  return (
    <section className="rounded-lg border border-devlens-border bg-devlens-surface/40 p-4">
      <h2 className="mb-3 text-sm font-semibold text-devlens-text">{title}</h2>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}

function Row({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}): JSX.Element {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <div className="text-sm text-devlens-text">{label}</div>
        {hint && <div className="text-xs text-devlens-muted">{hint}</div>}
      </div>
      {children}
    </div>
  );
}

function NumberInput({
  value,
  min,
  max,
  onCommit,
}: {
  value: number;
  min: number;
  max: number;
  onCommit: (value: number) => void;
}): JSX.Element {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  return (
    <input
      type="number"
      min={min}
      max={max}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        const n = Number(draft);
        const clamped = Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : value;
        setDraft(String(clamped));
        if (clamped !== value) onCommit(clamped);
      }}
      className={`${SELECT_CLASS} w-24`}
    />
  );
}

function SettingsPage(): JSX.Element {
  const { pluginManager, storage } = useCoreServices();
  const { settings, update } = useSettings();
  const toast = useToast();
  const [, force] = useState(0);

  const plugins = pluginManager.getAll();

  async function togglePlugin(id: string, enabled: boolean): Promise<void> {
    await pluginManager.setEnabled(id, enabled);
    force((n) => n + 1);
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 p-6">
      <header className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-devlens-accent/15 text-devlens-accent">
          <PluginIcon name="search" className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-lg font-semibold text-devlens-text">DevLens Settings</h1>
          <p className="text-xs text-devlens-muted">
            Everything is stored locally in your browser.
          </p>
        </div>
      </header>

      <Section title="Appearance">
        <Row label="Theme">
          <select
            className={SELECT_CLASS}
            value={settings.theme}
            onChange={(e) => void update({ theme: e.target.value as ThemeMode })}
          >
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </Row>
        <Row label="Toolbar position">
          <select
            className={SELECT_CLASS}
            value={settings.toolbarPosition}
            onChange={(e) => void update({ toolbarPosition: e.target.value as ToolbarPosition })}
          >
            <option value="right">Right</option>
            <option value="left">Left</option>
            <option value="top">Top</option>
            <option value="bottom">Bottom</option>
          </select>
        </Row>
        <Row label="Auto-hide toolbar" hint="Slides to the screen edge until hovered.">
          <Toggle
            checked={settings.toolbarAutoHide}
            onChange={(v) => void update({ toolbarAutoHide: v })}
          />
        </Row>
      </Section>

      <Section title="Tools">
        {plugins.map((plugin) => (
          <Row
            key={plugin.metadata.id}
            label={plugin.metadata.name}
            hint={plugin.metadata.description}
          >
            <Toggle
              checked={pluginManager.isEnabled(plugin.metadata.id)}
              onChange={(v) => void togglePlugin(plugin.metadata.id, v)}
            />
          </Row>
        ))}
      </Section>

      <Section title="API Inspector">
        <Row label="Capture fetch / XHR requests" hint="Reload open tabs after changing this.">
          <Toggle
            checked={settings.apiInspectorEnabled}
            onChange={(v) => void update({ apiInspectorEnabled: v })}
          />
        </Row>
        <Row label="Max stored requests">
          <NumberInput
            value={settings.apiInspectorMaxEntries}
            min={10}
            max={1000}
            onCommit={(v) => void update({ apiInspectorMaxEntries: v })}
          />
        </Row>
        <Row label="Clear captured requests">
          <Button
            size="sm"
            variant="danger"
            onClick={() =>
              void clearApiCaptures(storage).then(() =>
                toast.show('Captured requests cleared', 'success'),
              )
            }
          >
            Clear
          </Button>
        </Row>
      </Section>

      <Section title="Clipboard history">
        <Row label="Max entries">
          <NumberInput
            value={settings.clipboardHistoryLimit}
            min={10}
            max={1000}
            onCommit={(v) => void update({ clipboardHistoryLimit: v })}
          />
        </Row>
        <Row label="Clear clipboard history">
          <Button
            size="sm"
            variant="danger"
            onClick={() =>
              void clearClipboardHistory(storage).then(() =>
                toast.show('Clipboard history cleared', 'success'),
              )
            }
          >
            Clear
          </Button>
        </Row>
      </Section>

      <Section title="Keyboard shortcuts">
        <Row label="Command Palette" hint="Default: Ctrl+Shift+P (Cmd+Shift+P on macOS)">
          <span />
        </Row>
        <Row label="Toggle toolbar" hint="Default: Ctrl+Shift+L (Cmd+Shift+L on macOS)">
          <span />
        </Row>
        <p className="text-xs text-devlens-muted">
          Shortcuts are managed by the browser. Change them at{' '}
          <code>chrome://extensions/shortcuts</code>.
        </p>
      </Section>

      <Section title="Reset">
        <Row label="Restore default settings">
          <Button
            size="sm"
            onClick={() =>
              void update({ ...DEFAULT_SETTINGS }).then(() =>
                toast.show('Settings reset', 'success'),
              )
            }
          >
            Reset
          </Button>
        </Row>
      </Section>
    </div>
  );
}

function ThemedRoot({ children }: { children: ReactNode }): JSX.Element {
  const rootRef = useRef<HTMLDivElement>(null);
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
  }, [settings.theme]);

  return (
    <div id="devlens-root" ref={rootRef} className="min-h-screen bg-devlens-bg text-devlens-text">
      {children}
    </div>
  );
}

export function OptionsApp({ services }: { services: CoreServices }): JSX.Element {
  return (
    <CoreServicesProvider value={services}>
      <ToastProvider>
        <ThemedRoot>
          <SettingsPage />
        </ThemedRoot>
      </ToastProvider>
    </CoreServicesProvider>
  );
}
