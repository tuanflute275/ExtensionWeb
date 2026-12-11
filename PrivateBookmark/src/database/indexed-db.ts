import { DATA_STORES, DB_NAME, DB_VERSION, META_STORE, VAULT_META_KEY } from './schemas';
import type { EncryptedRecord, MetaRecord, VaultHeader } from './schemas';
import type { StoreName } from '@/types';

let dbPromise: Promise<IDBDatabase> | null = null;

export function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(META_STORE)) db.createObjectStore(META_STORE, { keyPath: 'key' });
      for (const s of DATA_STORES) {
        if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('Failed to open database'));
    };
  });
  return dbPromise;
}

/** Test helper / used after "erase all data". */
export async function closeDb(): Promise<void> {
  if (!dbPromise) return;
  const db = await dbPromise;
  db.close();
  dbPromise = null;
}

const done = (tx: IDBTransaction): Promise<void> =>
  new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted'));
  });

const wrap = <T>(req: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Request failed'));
  });

export async function getVaultHeader(): Promise<VaultHeader | null> {
  const db = await openDb();
  const rec = await wrap<MetaRecord | undefined>(
    db.transaction(META_STORE, 'readonly').objectStore(META_STORE).get(VAULT_META_KEY),
  );
  return rec?.value ?? null;
}

export async function putVaultHeader(header: VaultHeader): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(META_STORE, 'readwrite');
  tx.objectStore(META_STORE).put({ key: VAULT_META_KEY, value: header } satisfies MetaRecord);
  await done(tx);
}

export async function getAllRecords(store: StoreName): Promise<EncryptedRecord[]> {
  const db = await openDb();
  return wrap<EncryptedRecord[]>(db.transaction(store, 'readonly').objectStore(store).getAll());
}

export async function putRecords(store: StoreName, records: EncryptedRecord[]): Promise<void> {
  if (records.length === 0) return;
  const db = await openDb();
  const tx = db.transaction(store, 'readwrite');
  const os = tx.objectStore(store);
  for (const r of records) os.put(r);
  await done(tx);
}

export async function deleteRecords(store: StoreName, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const db = await openDb();
  const tx = db.transaction(store, 'readwrite');
  const os = tx.objectStore(store);
  for (const id of ids) os.delete(id);
  await done(tx);
}

/**
 * Atomically replaces the header and every data store. Used by password change
 * (re-encryption) and by backup restore: either everything is written or nothing.
 */
export async function replaceAll(
  header: VaultHeader,
  records: Record<StoreName, EncryptedRecord[]>,
): Promise<void> {
  const db = await openDb();
  const tx = db.transaction([META_STORE, ...DATA_STORES], 'readwrite');
  tx.objectStore(META_STORE).put({ key: VAULT_META_KEY, value: header } satisfies MetaRecord);
  for (const s of DATA_STORES) {
    const os = tx.objectStore(s);
    os.clear();
    for (const r of records[s]) os.put(r);
  }
  await done(tx);
}

export async function eraseEverything(): Promise<void> {
  const db = await openDb();
  const tx = db.transaction([META_STORE, ...DATA_STORES], 'readwrite');
  tx.objectStore(META_STORE).clear();
  for (const s of DATA_STORES) tx.objectStore(s).clear();
  await done(tx);
}
