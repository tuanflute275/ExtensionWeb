import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import * as auth from '@/services/auth.service';
import { isUnlocked, onLocked } from '@/services/session';
import { loadAll, removeItems, saveItems } from '@/services/vault.repository';
import { buildBookmark, buildFolder, findDuplicate, patchBookmark } from '@/services/bookmark.service';
import type { BookmarkInput, BookmarkPatch } from '@/services/bookmark.service';
import { applyMigration, buildRule, rollbackMigration } from '@/services/domain.service';
import type { MigrationScope, RuleInput } from '@/services/domain.service';
import type { ImportOutcome } from '@/services/import-export.service';
import type { Bookmark, DomainRule, Folder, MigrationHistory, StoreName, VaultData } from '@/types';
import { useSettings } from './useSettings';

export type VaultStatus = 'loading' | 'uninitialized' | 'locked' | 'unlocked';

const EMPTY: VaultData = { bookmarks: [], folders: [], rules: [], history: [] };

export interface VaultApi {
  status: VaultStatus;
  data: VaultData;
  /** Records that failed integrity checks when loading. */
  skipped: number;
  sessionStartedAt: number;
  /** Set right after setup / password change; must be acknowledged by the user. */
  pendingRecoveryKey: string | null;
  ackRecoveryKey: () => void;

  setup: (password: string) => Promise<void>;
  unlock: (password: string) => Promise<void>;
  unlockWithRecovery: (recoveryKey: string, newPassword: string) => Promise<void>;
  lock: () => void;
  changePassword: (oldPw: string, newPw: string) => Promise<void>;
  regenerateRecovery: (password: string) => Promise<void>;
  reload: () => Promise<void>;
  afterRestore: () => Promise<void>;
  afterErase: () => Promise<void>;

  addBookmark: (input: BookmarkInput) => Promise<{ bookmark: Bookmark; duplicate?: Bookmark }>;
  updateBookmark: (id: string, patch: BookmarkPatch) => Promise<void>;
  setBookmarks: (ids: string[], patch: Partial<Pick<Bookmark, 'isFavorite' | 'needsCheck' | 'folderId'>>) => Promise<void>;
  trash: (ids: string[]) => Promise<void>;
  restore: (ids: string[]) => Promise<void>;
  deleteForever: (ids: string[]) => Promise<void>;
  emptyTrash: () => Promise<void>;

  addFolder: (name: string) => Promise<Folder>;
  renameFolder: (id: string, name: string) => Promise<void>;
  deleteFolder: (id: string) => Promise<void>;

  saveRule: (input: RuleInput, editingId?: string) => Promise<DomainRule>;
  setRuleEnabled: (id: string, enabled: boolean) => Promise<void>;
  deleteRule: (id: string) => Promise<void>;
  migrate: (ruleId: string, scope: MigrationScope) => Promise<number>;
  rollback: (historyId: string) => Promise<{ restored: number; skipped: number }>;

  applyImport: (outcome: ImportOutcome) => Promise<void>;
}

const Ctx = createContext<VaultApi | null>(null);

function upsert<T extends { id: string }>(list: T[], items: T[]): T[] {
  const map = new Map(list.map((i) => [i.id, i]));
  for (const i of items) map.set(i.id, i);
  return [...map.values()];
}

export function VaultProvider({ children }: { children: ReactNode }) {
  const { settings } = useSettings();
  const [status, setStatus] = useState<VaultStatus>('loading');
  const [data, setData] = useState<VaultData>(EMPTY);
  const [skipped, setSkipped] = useState(0);
  const [pendingRecoveryKey, setPendingRecoveryKey] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  const dataRef = useRef(data);
  dataRef.current = data;

  const wipe = useCallback(() => {
    setData(EMPTY);
    setSkipped(0);
    setPendingRecoveryKey(null);
    setStartedAt(0);
  }, []);

  const refreshStatus = useCallback(async () => {
    if (isUnlocked()) return;
    setStatus((await auth.isInitialized()) ? 'locked' : 'uninitialized');
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  // Another popup/tab (or the idle timer) locked the session: drop all plaintext from memory.
  useEffect(
    () =>
      onLocked(() => {
        wipe();
        void auth.isInitialized().then((init) => setStatus(init ? 'locked' : 'uninitialized'));
      }),
    [wipe],
  );

  const enter = useCallback(async () => {
    const res = await loadAll();
    setData(res.data);
    setSkipped(res.skipped);
    setStartedAt(Date.now());
    setStatus('unlocked');
  }, []);

  // Auto-lock after N minutes without user activity.
  useEffect(() => {
    if (status !== 'unlocked') return;
    const ms = settings.autoLockMinutes * 60_000;
    let last = Date.now();
    const bump = () => {
      last = Date.now();
    };
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const t = setInterval(() => {
      if (Date.now() - last >= ms) auth.lock();
    }, 5_000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, bump));
      clearInterval(t);
    };
  }, [status, settings.autoLockMinutes]);

  const commit = useCallback(async <T extends { id: string }>(store: StoreName, items: T[]) => {
    if (items.length === 0) return;
    await saveItems(store, items);
    setData((d) => ({ ...d, [store]: upsert(d[store] as unknown as T[], items) }));
  }, []);

  const drop = useCallback(async (store: StoreName, ids: string[]) => {
    if (ids.length === 0) return;
    await removeItems(store, ids);
    const gone = new Set(ids);
    setData((d) => ({ ...d, [store]: (d[store] as Array<{ id: string }>).filter((i) => !gone.has(i.id)) }));
  }, []);

  const mapBookmarks = useCallback(
    async (ids: string[], fn: (b: Bookmark) => Bookmark) => {
      const set = new Set(ids);
      const changed = dataRef.current.bookmarks.filter((b) => set.has(b.id)).map(fn);
      await commit('bookmarks', changed);
    },
    [commit],
  );

  const api = useMemo<VaultApi>(
    () => ({
      status,
      data,
      skipped,
      sessionStartedAt: startedAt,
      pendingRecoveryKey,
      ackRecoveryKey: () => setPendingRecoveryKey(null),

      async setup(password) {
        const { recoveryKey } = await auth.setupVault(password);
        setPendingRecoveryKey(recoveryKey);
        await enter();
      },
      async unlock(password) {
        await auth.unlock(password);
        await enter();
      },
      async unlockWithRecovery(recoveryKey, newPassword) {
        await auth.unlockWithRecoveryKey(recoveryKey, newPassword);
        await enter();
      },
      lock: () => auth.lock(),
      async changePassword(oldPw, newPw) {
        const { recoveryKey } = await auth.changeMasterPassword(oldPw, newPw);
        setPendingRecoveryKey(recoveryKey);
      },
      async regenerateRecovery(password) {
        const { recoveryKey } = await auth.regenerateRecoveryKey(password);
        setPendingRecoveryKey(recoveryKey);
      },
      async reload() {
        await enter();
      },
      async afterRestore() {
        await enter();
      },
      async afterErase() {
        wipe();
        setStatus('uninitialized');
      },

      async addBookmark(input) {
        const duplicate = findDuplicate(dataRef.current.bookmarks, input.url);
        const bookmark = buildBookmark(input);
        await commit('bookmarks', [bookmark]);
        return { bookmark, duplicate };
      },
      async updateBookmark(id, patch) {
        const cur = dataRef.current.bookmarks.find((b) => b.id === id);
        if (!cur) throw new Error('Không tìm thấy bookmark');
        await commit('bookmarks', [patchBookmark(cur, patch)]);
      },
      async setBookmarks(ids, patch) {
        await mapBookmarks(ids, (b) => ({ ...b, ...patch, updatedAt: Date.now() }));
      },
      async trash(ids) {
        await mapBookmarks(ids, (b) => ({ ...b, isDeleted: true, deletedAt: Date.now(), updatedAt: Date.now() }));
      },
      async restore(ids) {
        await mapBookmarks(ids, (b) => {
          const { deletedAt: _d, ...rest } = b;
          void _d;
          const folderOk = !b.folderId || dataRef.current.folders.some((f) => f.id === b.folderId);
          return { ...rest, isDeleted: false, folderId: folderOk ? b.folderId : '', updatedAt: Date.now() };
        });
      },
      async deleteForever(ids) {
        await drop('bookmarks', ids);
      },
      async emptyTrash() {
        await drop('bookmarks', dataRef.current.bookmarks.filter((b) => b.isDeleted).map((b) => b.id));
      },

      async addFolder(name) {
        const f = buildFolder(name);
        if (dataRef.current.folders.some((x) => x.name.toLowerCase() === f.name.toLowerCase())) {
          throw new Error('Đã có thư mục cùng tên');
        }
        await commit('folders', [f]);
        return f;
      },
      async renameFolder(id, name) {
        const cur = dataRef.current.folders.find((f) => f.id === id);
        if (!cur) throw new Error('Không tìm thấy thư mục');
        const next = buildFolder(name);
        if (dataRef.current.folders.some((x) => x.id !== id && x.name.toLowerCase() === next.name.toLowerCase())) {
          throw new Error('Đã có thư mục cùng tên');
        }
        await commit('folders', [{ ...cur, name: next.name, updatedAt: Date.now() }]);
      },
      async deleteFolder(id) {
        // Bookmarks are never lost with their folder: they move to "Unfiled".
        const inside = dataRef.current.bookmarks.filter((b) => b.folderId === id);
        await commit('bookmarks', inside.map((b) => ({ ...b, folderId: '', updatedAt: Date.now() })));
        await drop('folders', [id]);
      },

      async saveRule(input, editingId) {
        const rule = buildRule(input, dataRef.current.rules, editingId);
        await commit('rules', [rule]);
        return rule;
      },
      async setRuleEnabled(id, enabled) {
        const cur = dataRef.current.rules.find((r) => r.id === id);
        if (cur) await commit('rules', [{ ...cur, enabled, updatedAt: Date.now() }]);
      },
      async deleteRule(id) {
        await drop('rules', [id]);
      },
      async migrate(ruleId, scope) {
        const rule = dataRef.current.rules.find((r) => r.id === ruleId);
        if (!rule) throw new Error('Không tìm thấy quy tắc');
        const res = applyMigration(dataRef.current.bookmarks, rule, scope);
        if (!res) return 0;
        // History is written first so a crash can never leave an un-undoable migration.
        await commit('history', [res.history]);
        await commit('bookmarks', res.updated);
        return res.updated.length;
      },
      async rollback(historyId) {
        const entry = dataRef.current.history.find((h) => h.id === historyId) as MigrationHistory | undefined;
        if (!entry) throw new Error('Không tìm thấy mục lịch sử');
        const res = rollbackMigration(dataRef.current.bookmarks, entry);
        await commit('bookmarks', res.updated);
        await commit('history', [res.history]);
        return { restored: res.restored, skipped: res.skipped };
      },

      async applyImport(outcome) {
        await commit('folders', outcome.folders);
        await commit('bookmarks', outcome.bookmarks);
      },
    }),
    [status, data, skipped, startedAt, pendingRecoveryKey, enter, wipe, commit, drop, mapBookmarks],
  );

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useVault(): VaultApi {
  const c = useContext(Ctx);
  if (!c) throw new Error('VaultProvider missing');
  return c;
}
