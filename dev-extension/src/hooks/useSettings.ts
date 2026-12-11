import { useCallback, useEffect, useState } from 'react';
import { loadSettings, saveSettings } from '@core/settings';
import { DEFAULT_SETTINGS } from '@core/types';
import type { ExtensionSettings } from '@core/types';
import { useCoreServices } from './CoreServicesContext';

export function useSettings(): {
  settings: ExtensionSettings;
  update: (patch: Partial<ExtensionSettings>) => Promise<void>;
  loading: boolean;
} {
  const { storage } = useCoreServices();
  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    loadSettings(storage).then((loaded) => {
      if (!cancelled) {
        setSettings(loaded);
        setLoading(false);
      }
    });
    const unwatch = storage.watch<ExtensionSettings>('devlens:settings', (value) => {
      if (value) setSettings({ ...DEFAULT_SETTINGS, ...value });
    });
    return () => {
      cancelled = true;
      unwatch();
    };
  }, [storage]);

  const update = useCallback(
    async (patch: Partial<ExtensionSettings>) => {
      const next = await saveSettings(storage, patch);
      setSettings(next);
    },
    [storage],
  );

  return { settings, update, loading };
}
