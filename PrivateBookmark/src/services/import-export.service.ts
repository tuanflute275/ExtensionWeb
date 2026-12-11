import { DATA_STORES } from '@/database/schemas';
import type { BackupFile, EncryptedRecord, VaultHeader } from '@/database/schemas';
import { getAllRecords, getVaultHeader, replaceAll } from '@/database/indexed-db';
import {
  DEK_AAD,
  DecryptionError,
  decryptJson,
  deriveKekFromPassword,
  importDek,
  unwrapDek,
} from './encryption.service';
import { getKey, setKey } from './session';
import { recordAad } from './vault.repository';
import { buildBookmark, buildFolder } from './bookmark.service';
import type { Bookmark, Folder, StoreName, VaultData } from '@/types';
import { UrlError, dedupeKey, normalizeUrl } from '@/utils/url';
import { LIMITS, cleanFavicon, cleanTags, cleanText } from '@/utils/validation';

export interface ImportItem {
  title: string;
  url: string;
  /** Folder path joined by " / ". '' = unfiled. */
  folder: string;
  description?: string;
  tags?: string[];
  isFavorite?: boolean;
  createdAt?: number;
  favicon?: string;
}

export const MAX_IMPORT_BYTES = 50 * 1024 * 1024;
export const MAX_IMPORT_ITEMS = 50_000;

/* ------------------------------ parsing ------------------------------ */

/** Parses the Netscape bookmark HTML that Chrome (and every browser) exports. Never executes anything. */
export function parseBookmarkHtml(html: string): ImportItem[] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const out: ImportItem[] = [];
  let pending: string | null = null;

  const walk = (el: Element, path: string[]): void => {
    for (const child of Array.from(el.children)) {
      const tag = child.tagName;
      if (tag === 'H3') {
        pending = (child.textContent ?? '').trim();
      } else if (tag === 'A') {
        const href = child.getAttribute('href') ?? '';
        out.push({
          title: (child.textContent ?? '').trim(),
          url: href,
          folder: path.join(' / '),
          favicon: child.getAttribute('icon') ?? undefined,
          tags: (child.getAttribute('tags') ?? '').split(',').filter(Boolean),
          createdAt: Number(child.getAttribute('add_date')) * 1000 || undefined,
        });
      } else if (tag === 'DL') {
        const name = pending;
        pending = null;
        walk(child, name ? [...path, name] : path);
      } else {
        walk(child, path);
      }
    }
  };
  walk(doc.body, []);
  return out;
}

export type JsonImport =
  | { kind: 'items'; items: ImportItem[] }
  | { kind: 'encrypted-backup' };

/** Accepts this extension's plaintext export, or a plain array of {title,url,...}. */
export function parseJsonImport(text: string): JsonImport {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Tệp không phải JSON hợp lệ');
  }
  if (isObj(data) && data.format === 'pbm-encrypted-backup') return { kind: 'encrypted-backup' };

  const folderNames = new Map<string, string>();
  let rawItems: unknown[] = [];
  if (Array.isArray(data)) rawItems = data;
  else if (isObj(data) && Array.isArray(data.bookmarks)) {
    rawItems = data.bookmarks;
    if (Array.isArray(data.folders)) {
      for (const f of data.folders) if (isObj(f) && typeof f.id === 'string' && typeof f.name === 'string') folderNames.set(f.id, f.name);
    }
  } else throw new Error('Không nhận dạng được cấu trúc JSON');

  const items: ImportItem[] = [];
  for (const r of rawItems) {
    if (!isObj(r)) continue;
    const url = str(r.currentUrl) || str(r.url) || str(r.originalUrl);
    const folderId = str(r.folderId);
    items.push({
      title: str(r.title),
      url,
      folder: str(r.folder) || folderNames.get(folderId) || '',
      description: str(r.description),
      tags: Array.isArray(r.tags) ? r.tags.filter((t): t is string => typeof t === 'string') : [],
      isFavorite: r.isFavorite === true,
      createdAt: typeof r.createdAt === 'number' ? r.createdAt : undefined,
      favicon: str(r.favicon),
    });
  }
  return { kind: 'items', items };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/* ------------------------------ planning ------------------------------ */

export type DuplicateMode = 'skip' | 'overwrite';

export interface PlannedItem {
  item: ImportItem;
  url: string;
  duplicateOf?: Bookmark;
}

export interface ImportPlan {
  total: number;
  invalid: Array<{ item: ImportItem; reason: string }>;
  /** Items that are not duplicates of anything. */
  fresh: PlannedItem[];
  /** Items whose URL already exists in the vault. */
  duplicates: PlannedItem[];
  /** Repeated inside the import file itself. */
  repeatedInFile: number;
  newFolders: string[];
}

export function planImport(items: ImportItem[], existing: Bookmark[], folders: Folder[]): ImportPlan {
  if (items.length > MAX_IMPORT_ITEMS) throw new Error(`Quá nhiều mục (tối đa ${MAX_IMPORT_ITEMS})`);
  const existingByKey = new Map<string, Bookmark>();
  for (const b of existing) if (!b.isDeleted) existingByKey.set(dedupeKey(b.currentUrl), b);
  const seen = new Set<string>();
  const plan: ImportPlan = { total: items.length, invalid: [], fresh: [], duplicates: [], repeatedInFile: 0, newFolders: [] };
  const folderNames = new Set(folders.map((f) => f.name.toLowerCase()));
  const newFolders = new Set<string>();

  for (const item of items) {
    let url: string;
    try {
      url = normalizeUrl(item.url);
    } catch (e) {
      plan.invalid.push({ item, reason: e instanceof UrlError ? e.message : 'URL không hợp lệ' });
      continue;
    }
    const key = dedupeKey(url);
    if (seen.has(key)) {
      plan.repeatedInFile++;
      continue;
    }
    seen.add(key);
    const dup = existingByKey.get(key);
    if (dup) plan.duplicates.push({ item, url, duplicateOf: dup });
    else plan.fresh.push({ item, url });
    const f = cleanText(item.folder, LIMITS.folder);
    if (f && !folderNames.has(f.toLowerCase())) newFolders.add(f);
  }
  plan.newFolders = [...newFolders];
  return plan;
}

export interface ImportOutcome {
  bookmarks: Bookmark[];
  folders: Folder[];
  added: number;
  overwritten: number;
  skipped: number;
}

/** Folder path "A / B" is kept as a single folder named "A / B" – folders are flat in this app. */
export function executeImport(plan: ImportPlan, mode: DuplicateMode, existingFolders: Folder[]): ImportOutcome {
  const folderByName = new Map(existingFolders.map((f) => [f.name.toLowerCase(), f]));
  const createdFolders: Folder[] = [];
  const folderIdFor = (name: string): string => {
    const clean = cleanText(name, LIMITS.folder);
    if (!clean) return '';
    let f = folderByName.get(clean.toLowerCase());
    if (!f) {
      f = buildFolder(clean);
      folderByName.set(clean.toLowerCase(), f);
      createdFolders.push(f);
    }
    return f.id;
  };

  const bookmarks: Bookmark[] = [];
  const now = Date.now();
  for (const p of plan.fresh) {
    const b = buildBookmark(
      {
        title: p.item.title,
        url: p.url,
        description: p.item.description,
        tags: p.item.tags,
        folderId: folderIdFor(p.item.folder),
        isFavorite: p.item.isFavorite,
        favicon: p.item.favicon,
      },
      now,
    );
    if (p.item.createdAt && p.item.createdAt > 0 && p.item.createdAt <= now) b.createdAt = p.item.createdAt;
    bookmarks.push(b);
  }
  let overwritten = 0;
  if (mode === 'overwrite') {
    for (const p of plan.duplicates) {
      const old = p.duplicateOf;
      if (!old) continue;
      bookmarks.push({
        ...old,
        title: cleanText(p.item.title, LIMITS.title) || old.title,
        folderId: p.item.folder ? folderIdFor(p.item.folder) : old.folderId,
        description: p.item.description ? cleanText(p.item.description, LIMITS.description) : old.description,
        tags: p.item.tags?.length ? cleanTags([...old.tags, ...p.item.tags]) : old.tags,
        favicon: cleanFavicon(p.item.favicon ?? '') || old.favicon,
        updatedAt: now,
      });
      overwritten++;
    }
  }
  return {
    bookmarks,
    folders: createdFolders,
    added: plan.fresh.length,
    overwritten,
    skipped: mode === 'skip' ? plan.duplicates.length : 0,
  };
}

/* ------------------------------ export ------------------------------ */

export function exportPlaintext(data: VaultData): string {
  getKey(); // only when unlocked
  return JSON.stringify(
    {
      format: 'pbm-plaintext-export',
      version: 1,
      exportedAt: Date.now(),
      folders: data.folders,
      bookmarks: data.bookmarks.filter((b) => !b.isDeleted),
      rules: data.rules,
    },
    null,
    2,
  );
}

/** Encrypted backup = the vault header + the raw encrypted records. No plaintext is ever produced. */
export async function exportEncryptedBackup(): Promise<string> {
  getKey();
  const header = await getVaultHeader();
  if (!header) throw new Error('Không có kho dữ liệu');
  const records = {} as Record<StoreName, EncryptedRecord[]>;
  for (const s of DATA_STORES) records[s] = await getAllRecords(s);
  const file: BackupFile = { format: 'pbm-encrypted-backup', version: 1, exportedAt: Date.now(), header, records };
  return JSON.stringify(file);
}

/* ------------------------------ restore ------------------------------ */

function validateBackupShape(data: unknown): BackupFile {
  if (!isObj(data) || data.format !== 'pbm-encrypted-backup' || data.version !== 1) throw new Error('Không phải tệp sao lưu hợp lệ');
  const header = data.header as VaultHeader | undefined;
  if (!header || header.kdf?.name !== 'PBKDF2' || typeof header.kdf.salt !== 'string' || !isObj(header.wrappedDek)) {
    throw new Error('Phần đầu của tệp sao lưu bị lỗi');
  }
  if (!Number.isInteger(header.kdf.iterations) || header.kdf.iterations < 100_000 || header.kdf.iterations > 10_000_000) {
    throw new Error('Tệp sao lưu có tham số không được hỗ trợ');
  }
  const rec = data.records as Record<string, unknown> | undefined;
  if (!rec) throw new Error('Tệp sao lưu không có dữ liệu');
  for (const s of DATA_STORES) {
    const list = rec[s];
    if (!Array.isArray(list)) throw new Error(`Tệp sao lưu thiếu "${s}"`);
    for (const r of list) {
      if (!isObj(r) || typeof r.id !== 'string' || typeof r.iv !== 'string' || typeof r.ct !== 'string' || typeof r.v !== 'number') {
        throw new Error(`Tệp sao lưu có bản ghi lỗi trong "${s}"`);
      }
    }
  }
  return data as unknown as BackupFile;
}

/**
 * Restores an encrypted backup. The backup's own master password is required:
 * it is verified and EVERY record is test-decrypted before anything is replaced,
 * so a wrong password or a damaged file can never destroy the current vault.
 * On success the vault takes the backup's password and the session is unlocked.
 */
export async function restoreBackup(text: string, backupPassword: string): Promise<void> {
  if (text.length > MAX_IMPORT_BYTES) throw new Error('Tệp sao lưu quá lớn');
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Tệp sao lưu không phải JSON hợp lệ');
  }
  const backup = validateBackupShape(parsed);
  const kek = await deriveKekFromPassword(backupPassword, backup.header.kdf.salt, backup.header.kdf.iterations);
  let raw: Uint8Array<ArrayBuffer>;
  try {
    raw = await unwrapDek(kek, backup.header.wrappedDek, DEK_AAD);
  } catch (e) {
    if (e instanceof DecryptionError) throw new Error('Sai mật khẩu của bản sao lưu này');
    throw e;
  }
  const key = await importDek(raw);
  raw.fill(0);
  for (const s of DATA_STORES) {
    for (const r of backup.records[s]) await decryptJson(key, r, recordAad(s, r.id));
  }
  await replaceAll(backup.header, backup.records);
  setKey(key);
}
