import { loadSettings } from '@core/settings';
import type { ApiCaptureEntry, IStorageService } from '@core/types';

export const API_CAPTURES_KEY = 'devlens:apiCaptures';

export async function getApiCaptures(storage: IStorageService): Promise<ApiCaptureEntry[]> {
  return storage.get<ApiCaptureEntry[]>(API_CAPTURES_KEY, []);
}

export async function addApiCapture(
  storage: IStorageService,
  entry: ApiCaptureEntry,
): Promise<void> {
  const settings = await loadSettings(storage);
  if (!settings.apiInspectorEnabled) return;
  const existing = await getApiCaptures(storage);
  const next = [entry, ...existing].slice(0, settings.apiInspectorMaxEntries);
  await storage.set(API_CAPTURES_KEY, next);
}

export async function clearApiCaptures(storage: IStorageService): Promise<void> {
  await storage.set(API_CAPTURES_KEY, []);
}

export function watchApiCaptures(
  storage: IStorageService,
  cb: (entries: ApiCaptureEntry[]) => void,
): () => void {
  return storage.watch<ApiCaptureEntry[]>(API_CAPTURES_KEY, (value) => cb(value ?? []));
}
