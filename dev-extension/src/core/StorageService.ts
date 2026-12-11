import type { IStorageService } from './types';

/**
 * Thin, typed wrapper around chrome.storage. Callback-style APIs are used (wrapped in
 * Promises) rather than the newer promise-native chrome.storage methods so this keeps
 * working on the minimum_chrome_version declared in the manifest.
 */
export class StorageService implements IStorageService {
  constructor(private readonly area: chrome.storage.StorageArea = chrome.storage.local) {}

  get<T>(key: string, fallback: T): Promise<T> {
    return new Promise((resolve, reject) => {
      this.area.get([key], (result) => {
        const err = chrome.runtime.lastError;
        if (err) {
          reject(new Error(err.message));
          return;
        }
        const value = result[key];
        resolve(value === undefined ? fallback : (value as T));
      });
    });
  }

  set<T>(key: string, value: T): Promise<void> {
    return new Promise((resolve, reject) => {
      this.area.set({ [key]: value }, () => {
        const err = chrome.runtime.lastError;
        if (err) {
          reject(new Error(err.message));
          return;
        }
        resolve();
      });
    });
  }

  remove(key: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.area.remove([key], () => {
        const err = chrome.runtime.lastError;
        if (err) {
          reject(new Error(err.message));
          return;
        }
        resolve();
      });
    });
  }

  watch<T>(key: string, cb: (value: T | undefined) => void): () => void {
    const listener = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: chrome.storage.AreaName,
    ): void => {
      if (areaName !== this.areaName() || !(key in changes)) return;
      cb(changes[key]?.newValue as T | undefined);
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }

  private areaName(): chrome.storage.AreaName {
    return this.area === chrome.storage.sync ? 'sync' : 'local';
  }
}
