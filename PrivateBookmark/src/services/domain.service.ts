import type { Bookmark, DomainChange, DomainRule, MigrationHistory } from '@/types';
import { applyDomainRule, getDomain, parseDomainInput, ruleMatchesUrl, UrlError } from '@/utils/url';
import { newId } from '@/utils/misc';

export interface RuleInput {
  sourceDomain: string;
  targetDomain: string;
  enabled?: boolean;
}

/** Validates a rule and returns it with normalised domains. Throws UrlError on bad input. */
export function buildRule(input: RuleInput, existing: DomainRule[], editingId?: string): DomainRule {
  const source = parseDomainInput(input.sourceDomain);
  const target = parseDomainInput(input.targetDomain);
  if (source.hostname === target.hostname && !target.port && !target.protocol) {
    throw new UrlError('Domain cũ và domain mới phải khác nhau');
  }
  const enabled = input.enabled ?? true;
  const others = existing.filter((r) => r.id !== editingId);
  if (others.some((r) => r.sourceDomain === source.hostname)) {
    throw new UrlError(`Đã có quy tắc cho ${source.hostname}`);
  }
  const now = Date.now();
  const prev = editingId ? existing.find((r) => r.id === editingId) : undefined;
  return {
    id: prev?.id ?? newId(),
    sourceDomain: source.hostname,
    // keep scheme/port if the user typed them: "https://web.com" stays explicit
    targetDomain: target.protocol ? `${target.protocol}//${target.host}` : target.host,
    enabled,
    createdAt: prev?.createdAt ?? now,
    updatedAt: now,
  };
}

/** First enabled rule that matches. Rules are never chained, so loops are impossible. */
export function findRule(url: string, rules: DomainRule[], includeDisabled = false): DomainRule | undefined {
  return rules.find((r) => (includeDisabled || r.enabled) && ruleMatchesUrl(r, url));
}

/** URL to open for a bookmark: the rewritten URL when an active rule applies, otherwise the stored URL. */
export function resolveUrl(b: Pick<Bookmark, 'currentUrl'>, rules: DomainRule[]): string {
  const rule = findRule(b.currentUrl, rules);
  return (rule && applyDomainRule(b.currentUrl, rule)) || b.currentUrl;
}

export interface PreviewRow {
  bookmarkId: string;
  title: string;
  before: string;
  after: string;
}

export type MigrationScope = { kind: 'all' } | { kind: 'selected'; ids: string[] };

/** Bookmarks (not in trash) whose current host exactly equals the rule's source domain. */
export function affectedBookmarks(bookmarks: Bookmark[], rule: DomainRule, scope: MigrationScope = { kind: 'all' }): Bookmark[] {
  const ids = scope.kind === 'selected' ? new Set(scope.ids) : null;
  return bookmarks.filter((b) => !b.isDeleted && (!ids || ids.has(b.id)) && ruleMatchesUrl(rule, b.currentUrl));
}

export function previewMigration(bookmarks: Bookmark[], rule: DomainRule, scope?: MigrationScope): PreviewRow[] {
  const rows: PreviewRow[] = [];
  for (const b of affectedBookmarks(bookmarks, rule, scope)) {
    const after = applyDomainRule(b.currentUrl, rule);
    if (after && after !== b.currentUrl) rows.push({ bookmarkId: b.id, title: b.title, before: b.currentUrl, after });
  }
  return rows;
}

export interface MigrationResult {
  updated: Bookmark[];
  history: MigrationHistory;
}

/** Bakes the rule into the selected bookmarks' currentUrl and records an undo entry. */
export function applyMigration(
  bookmarks: Bookmark[],
  rule: DomainRule,
  scope: MigrationScope = { kind: 'all' },
  now = Date.now(),
): MigrationResult | null {
  const rows = previewMigration(bookmarks, rule, scope);
  if (rows.length === 0) return null;
  const byId = new Map(bookmarks.map((b) => [b.id, b]));
  const updated: Bookmark[] = [];
  const changes: DomainChange[] = [];
  for (const row of rows) {
    const b = byId.get(row.bookmarkId);
    if (!b) continue;
    updated.push({ ...b, currentUrl: row.after, domain: getDomain(row.after), updatedAt: now });
    changes.push({ bookmarkId: b.id, before: row.before, after: row.after });
  }
  return {
    updated,
    history: {
      id: newId(),
      ruleId: rule.id,
      sourceDomain: rule.sourceDomain,
      targetDomain: rule.targetDomain,
      changes,
      createdAt: now,
    },
  };
}

export interface RollbackResult {
  updated: Bookmark[];
  history: MigrationHistory;
  restored: number;
  /** Bookmarks edited or deleted since the migration – left untouched. */
  skipped: number;
}

/** Restores each bookmark's URL, but only if it still holds the value this migration wrote. */
export function rollbackMigration(bookmarks: Bookmark[], entry: MigrationHistory, now = Date.now()): RollbackResult {
  if (entry.rolledBackAt) throw new Error('Lần chuyển đổi này đã được hoàn tác');
  const byId = new Map(bookmarks.map((b) => [b.id, b]));
  const updated: Bookmark[] = [];
  let skipped = 0;
  for (const c of entry.changes) {
    const b = byId.get(c.bookmarkId);
    if (!b || b.currentUrl !== c.after) {
      skipped++;
      continue;
    }
    updated.push({ ...b, currentUrl: c.before, domain: getDomain(c.before), updatedAt: now });
  }
  return { updated, history: { ...entry, rolledBackAt: now }, restored: updated.length, skipped };
}
