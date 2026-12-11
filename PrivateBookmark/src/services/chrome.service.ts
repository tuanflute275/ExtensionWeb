import type { OpenBehavior } from '@/types';
import { parseSafeUrl } from '@/utils/url';
import type { ImportItem } from './import-export.service';

const hasChrome = typeof chrome !== 'undefined' && !!chrome.tabs;

export interface CurrentTab {
  url: string;
  title: string;
  favicon: string;
}

/** Requires the activeTab permission, granted when the user opens the popup. */
export async function getCurrentTab(): Promise<CurrentTab | null> {
  if (!hasChrome) return null;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url) return null;
  return { url: tab.url, title: tab.title ?? '', favicon: tab.favIconUrl ?? '' };
}

/** Opens a URL after re-validating it (only http/https can ever be opened). */
export async function openUrl(url: string, behavior: OpenBehavior, forceNew = false): Promise<void> {
  const safe = parseSafeUrl(url).toString();
  if (!hasChrome) {
    window.open(safe, '_blank', 'noopener,noreferrer');
    return;
  }
  if (behavior === 'current-tab' && !forceNew) {
    // In the popup, "current tab" is the active browser tab. In the dashboard tab, replacing ourselves would be unhelpful.
    const isOwnPage = location.pathname.endsWith('app.html');
    if (!isOwnPage) {
      await chrome.tabs.update({ url: safe });
      return;
    }
  }
  await chrome.tabs.create({ url: safe });
}

export async function openMany(urls: string[], behavior: OpenBehavior): Promise<number> {
  let n = 0;
  for (const u of urls) {
    try {
      await openUrl(u, behavior, true);
      n++;
    } catch {
      /* skip invalid */
    }
  }
  return n;
}

export async function openDashboard(): Promise<void> {
  if (!hasChrome) return;
  const url = chrome.runtime.getURL('app.html');
  const existing = await chrome.tabs.query({ url });
  const tab = existing[0];
  if (tab?.id !== undefined) {
    await chrome.tabs.update(tab.id, { active: true });
    if (tab.windowId !== undefined) await chrome.windows.update(tab.windowId, { focused: true });
  } else {
    await chrome.tabs.create({ url });
  }
}

/* ---------- Chrome bookmarks import (optional permission) ---------- */

export async function requestBookmarksPermission(): Promise<boolean> {
  if (!hasChrome) return false;
  return chrome.permissions.request({ permissions: ['bookmarks'] });
}

export async function releaseBookmarksPermission(): Promise<void> {
  if (hasChrome) await chrome.permissions.remove({ permissions: ['bookmarks'] }).catch(() => false);
}

export async function readChromeBookmarks(): Promise<ImportItem[]> {
  const tree = await chrome.bookmarks.getTree();
  const out: ImportItem[] = [];
  const walk = (nodes: chrome.bookmarks.BookmarkTreeNode[], path: string[]) => {
    for (const n of nodes) {
      if (n.url) out.push({ title: n.title, url: n.url, folder: path.join(' / ') });
      else if (n.children) walk(n.children, n.title ? [...path, n.title] : path);
    }
  };
  walk(tree, []);
  return out;
}
