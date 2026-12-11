import { DEFAULT_SETTINGS } from './types';
import type { ExtensionSettings, IStorageService } from './types';

export const SETTINGS_KEY = 'devlens:settings';

export { DEFAULT_SETTINGS };

export async function loadSettings(storage: IStorageService): Promise<ExtensionSettings> {
  const stored = await storage.get(SETTINGS_KEY, DEFAULT_SETTINGS);
  // Merge so newly-added settings fields get their default when reading an older,
  // already-persisted settings blob (forward-compatible upgrades, no migration step needed).
  return { ...DEFAULT_SETTINGS, ...stored };
}

export async function saveSettings(
  storage: IStorageService,
  patch: Partial<ExtensionSettings>,
): Promise<ExtensionSettings> {
  const current = await loadSettings(storage);
  const next = { ...current, ...patch };
  await storage.set(SETTINGS_KEY, next);
  return next;
}

export function watchSettings(
  storage: IStorageService,
  cb: (settings: ExtensionSettings) => void,
): () => void {
  return storage.watch<ExtensionSettings>(SETTINGS_KEY, (value) => {
    cb({ ...DEFAULT_SETTINGS, ...value });
  });
}
