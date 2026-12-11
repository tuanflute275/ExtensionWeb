import { DATA_STORES } from '@/database/schemas';
import type { EncryptedRecord } from '@/database/schemas';
import { deleteRecords, getAllRecords, putRecords } from '@/database/indexed-db';
import { decryptJson, encryptJson } from './encryption.service';
import { getKey } from './session';
import type { StoreName, VaultData } from '@/types';

export const recordAad = (store: StoreName, id: string): string => `${store}:${id}`;

export async function encryptRecord<T extends { id: string }>(
  key: CryptoKey,
  store: StoreName,
  item: T,
): Promise<EncryptedRecord> {
  const blob = await encryptJson(key, item, recordAad(store, item.id));
  return { id: item.id, ...blob };
}

export async function saveItems<T extends { id: string }>(store: StoreName, items: T[]): Promise<void> {
  const key = getKey();
  const records = await Promise.all(items.map((i) => encryptRecord(key, store, i)));
  await putRecords(store, records);
}

export async function removeItems(store: StoreName, ids: string[]): Promise<void> {
  getKey(); // refuse when locked
  await deleteRecords(store, ids);
}

export interface LoadResult {
  data: VaultData;
  /** Records that failed authentication (corrupted / tampered) and were skipped. */
  skipped: number;
}

export async function loadAll(): Promise<LoadResult> {
  const key = getKey();
  let skipped = 0;
  const out: Record<StoreName, unknown[]> = { bookmarks: [], folders: [], rules: [], history: [] };
  for (const store of DATA_STORES) {
    const records = await getAllRecords(store);
    for (const r of records) {
      try {
        out[store].push(await decryptJson(key, r, recordAad(store, r.id)));
      } catch {
        skipped++;
      }
    }
  }
  return { data: out as unknown as VaultData, skipped };
}
