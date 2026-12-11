import { loadSettings } from '@core/settings';
import type { ClipboardHistoryEntry, DetectableDataType, IStorageService } from '@core/types';
import { generateId } from './id';

export const CLIPBOARD_HISTORY_KEY = 'devlens:clipboardHistory';

export async function getClipboardHistory(
  storage: IStorageService,
): Promise<ClipboardHistoryEntry[]> {
  return storage.get<ClipboardHistoryEntry[]>(CLIPBOARD_HISTORY_KEY, []);
}

export async function addClipboardHistoryEntry(
  storage: IStorageService,
  entry: Omit<ClipboardHistoryEntry, 'id' | 'createdAt'>,
): Promise<ClipboardHistoryEntry> {
  const settings = await loadSettings(storage);
  const full: ClipboardHistoryEntry = { ...entry, id: generateId(), createdAt: Date.now() };
  const existing = await getClipboardHistory(storage);
  const next = [full, ...existing].slice(0, settings.clipboardHistoryLimit);
  await storage.set(CLIPBOARD_HISTORY_KEY, next);
  return full;
}

export async function clearClipboardHistory(storage: IStorageService): Promise<void> {
  await storage.set(CLIPBOARD_HISTORY_KEY, []);
}

export async function removeClipboardHistoryEntry(
  storage: IStorageService,
  id: string,
): Promise<void> {
  const existing = await getClipboardHistory(storage);
  await storage.set(
    CLIPBOARD_HISTORY_KEY,
    existing.filter((e) => e.id !== id),
  );
}

export function watchClipboardHistory(
  storage: IStorageService,
  cb: (entries: ClipboardHistoryEntry[]) => void,
): () => void {
  return storage.watch<ClipboardHistoryEntry[]>(CLIPBOARD_HISTORY_KEY, (value) => {
    cb(value ?? []);
  });
}

export function inferDataTypeLabel(dataType: DetectableDataType | 'text'): string {
  return dataType
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}
