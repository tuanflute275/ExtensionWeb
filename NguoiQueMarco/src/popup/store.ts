import { create } from 'zustand';
import { defaultStore } from '../shared/defaults';
import { StorageManager } from '../shared/StorageManager';
import type { GameStatus, StoreData } from '../shared/types';
import { getStatus } from './api';

export const storage = new StorageManager();

interface AppState {
  data: StoreData;
  ready: boolean;
  status: GameStatus | null;
  load(): Promise<void>;
  /** Cập nhật bất biến rồi lưu vào chrome.storage. */
  mutate(fn: (d: StoreData) => StoreData): void;
  refreshStatus(): Promise<void>;
}

export const useApp = create<AppState>((set, get) => ({
  data: defaultStore(),
  ready: false,
  status: null,
  async load() {
    set({ data: await storage.load(), ready: true });
  },
  mutate(fn) {
    const next = fn(get().data);
    set({ data: next });
    void storage.save(next);
  },
  async refreshStatus() {
    set({ status: await getStatus() });
  },
}));

/** Đồng bộ dữ liệu khi content script (hoặc cửa sổ khác) thay đổi storage. */
export function startSync(): () => void {
  void useApp.getState().load();
  const off = storage.onChange(() => void useApp.getState().load());
  const poll = setInterval(() => void useApp.getState().refreshStatus(), 500);
  void useApp.getState().refreshStatus();
  return () => { off(); clearInterval(poll); };
}
