import type { Bookmark, Folder } from '@/types';
import { dedupeKey, getDomain, normalizeUrl } from '@/utils/url';
import { LIMITS, cleanFavicon, cleanTags, cleanText } from '@/utils/validation';
import { newId } from '@/utils/misc';

export interface BookmarkInput {
  title: string;
  url: string;
  description?: string;
  tags?: string[];
  folderId?: string;
  favicon?: string;
  isFavorite?: boolean;
}

/** Validates and builds a bookmark. Throws UrlError on an unsafe or invalid URL. */
export function buildBookmark(input: BookmarkInput, now = Date.now()): Bookmark {
  const url = normalizeUrl(input.url);
  const domain = getDomain(url);
  return {
    id: newId(),
    title: cleanText(input.title, LIMITS.title) || domain,
    originalUrl: url,
    currentUrl: url,
    domain,
    favicon: cleanFavicon(input.favicon ?? ''),
    description: cleanText(input.description ?? '', LIMITS.description),
    tags: cleanTags(input.tags ?? []),
    folderId: input.folderId ?? '',
    isFavorite: input.isFavorite ?? false,
    isDeleted: false,
    createdAt: now,
    updatedAt: now,
  };
}

export type BookmarkPatch = Partial<Omit<BookmarkInput, 'url'>> & { url?: string };

export function patchBookmark(b: Bookmark, patch: BookmarkPatch, now = Date.now()): Bookmark {
  const next: Bookmark = { ...b, updatedAt: now };
  if (patch.url !== undefined) {
    const url = normalizeUrl(patch.url);
    if (url !== b.currentUrl) {
      // The user chose a new URL: it becomes the new baseline for both fields.
      next.originalUrl = url;
      next.currentUrl = url;
      next.domain = getDomain(url);
    }
  }
  if (patch.title !== undefined) next.title = cleanText(patch.title, LIMITS.title) || next.domain;
  if (patch.description !== undefined) next.description = cleanText(patch.description, LIMITS.description);
  if (patch.tags !== undefined) next.tags = cleanTags(patch.tags);
  if (patch.folderId !== undefined) next.folderId = patch.folderId;
  if (patch.favicon !== undefined) next.favicon = cleanFavicon(patch.favicon);
  if (patch.isFavorite !== undefined) next.isFavorite = patch.isFavorite;
  return next;
}

export function buildFolder(name: string, now = Date.now()): Folder {
  const clean = cleanText(name, LIMITS.folder);
  if (!clean) throw new Error('Vui lòng nhập tên thư mục');
  return { id: newId(), name: clean, createdAt: now, updatedAt: now };
}

export function findDuplicate(list: Bookmark[], url: string): Bookmark | undefined {
  const key = dedupeKey(url);
  return list.find((b) => !b.isDeleted && dedupeKey(b.currentUrl) === key);
}

export type SortKey = 'created-desc' | 'created-asc' | 'title' | 'domain';

export interface BookmarkQuery {
  text?: string;
  folderId?: string | null; // null/undefined = any; '' = unfiled
  domain?: string;
  tag?: string;
  sort?: SortKey;
}

export function queryBookmarks(list: Bookmark[], q: BookmarkQuery): Bookmark[] {
  const text = (q.text ?? '').trim().toLowerCase();
  const terms = text ? text.split(/\s+/) : [];
  const out = list.filter((b) => {
    if (q.folderId != null && b.folderId !== q.folderId) return false;
    if (q.domain && b.domain !== q.domain) return false;
    if (q.tag && !b.tags.includes(q.tag)) return false;
    if (terms.length === 0) return true;
    const hay = `${b.title}\n${b.currentUrl}\n${b.originalUrl}\n${b.domain}\n${b.tags.join(' ')}\n${b.description}`.toLowerCase();
    return terms.every((t) => hay.includes(t));
  });
  const sort = q.sort ?? 'created-desc';
  const cmp: Record<SortKey, (a: Bookmark, b: Bookmark) => number> = {
    'created-desc': (a, b) => b.createdAt - a.createdAt,
    'created-asc': (a, b) => a.createdAt - b.createdAt,
    title: (a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }),
    domain: (a, b) => a.domain.localeCompare(b.domain) || a.title.localeCompare(b.title),
  };
  return out.sort(cmp[sort]);
}

export function domainCounts(list: Bookmark[]): Array<{ domain: string; count: number }> {
  const map = new Map<string, number>();
  for (const b of list) if (!b.isDeleted) map.set(b.domain, (map.get(b.domain) ?? 0) + 1);
  return [...map.entries()].map(([domain, count]) => ({ domain, count })).sort((a, b) => b.count - a.count || a.domain.localeCompare(b.domain));
}

export function tagCounts(list: Bookmark[]): Array<{ tag: string; count: number }> {
  const map = new Map<string, number>();
  for (const b of list) if (!b.isDeleted) for (const t of b.tags) map.set(t, (map.get(t) ?? 0) + 1);
  return [...map.entries()].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}
