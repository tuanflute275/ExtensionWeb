export interface Bookmark {
  id: string;
  title: string;
  /** URL as first saved (or last edited by the user). */
  originalUrl: string;
  /** URL used for opening. Differs from originalUrl after a domain migration. */
  currentUrl: string;
  /** Hostname of currentUrl. */
  domain: string;
  favicon: string;
  description: string;
  tags: string[];
  /** '' means "Unfiled". */
  folderId: string;
  isFavorite: boolean;
  isDeleted: boolean;
  /** Flagged for review (manually or after a failed reachability check). */
  needsCheck?: boolean;
  deletedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface Folder {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
}

export interface DomainRule {
  id: string;
  sourceDomain: string;
  targetDomain: string;
  enabled: boolean;
  createdAt: number;
  updatedAt?: number;
}

export interface DomainChange {
  bookmarkId: string;
  before: string;
  after: string;
}

export interface MigrationHistory {
  id: string;
  ruleId: string;
  sourceDomain: string;
  targetDomain: string;
  changes: DomainChange[];
  createdAt: number;
  rolledBackAt?: number;
}

export type OpenBehavior = 'new-tab' | 'current-tab';
export type ThemeMode = 'dark' | 'light';

/** Non-sensitive settings, kept in chrome.storage.local. */
export interface Settings {
  autoLockMinutes: number;
  theme: ThemeMode;
  openBehavior: OpenBehavior;
  showFavicons: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  autoLockMinutes: 5,
  theme: 'dark',
  openBehavior: 'new-tab',
  showFavicons: true,
};

export type StoreName = 'bookmarks' | 'folders' | 'rules' | 'history';

export interface VaultData {
  bookmarks: Bookmark[];
  folders: Folder[];
  rules: DomainRule[];
  history: MigrationHistory[];
}

export type View =
  | 'dashboard'
  | 'bookmarks'
  | 'favorites'
  | 'collections'
  | 'domains'
  | 'recent'
  | 'trash'
  | 'settings';
