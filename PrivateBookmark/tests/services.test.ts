import { describe, expect, it } from 'vitest';
import { buildBookmark, findDuplicate, patchBookmark, queryBookmarks } from '@/services/bookmark.service';
import {
  affectedBookmarks,
  applyMigration,
  buildRule,
  previewMigration,
  resolveUrl,
  rollbackMigration,
} from '@/services/domain.service';
import { executeImport, parseBookmarkHtml, parseJsonImport, planImport } from '@/services/import-export.service';

const mk = (url: string, title = 't') => buildBookmark({ title, url });

describe('bookmark service', () => {
  it('rejects javascript: URLs', () => {
    expect(() => buildBookmark({ title: 'x', url: 'javascript:alert(1)' })).toThrow();
    const b = mk('https://a.com');
    expect(() => patchBookmark(b, { url: 'data:text/html,hi' })).toThrow();
  });

  it('searches title, url, domain and tags and sorts', () => {
    const a = buildBookmark({ title: 'Zeta', url: 'https://alpha.com/x', tags: ['Learn'] });
    const b = buildBookmark({ title: 'Alpha doc', url: 'https://beta.org' });
    expect(queryBookmarks([a, b], { text: 'learn' })).toEqual([a]);
    expect(queryBookmarks([a, b], { text: 'beta.org' })).toEqual([b]);
    expect(queryBookmarks([a, b], { text: 'alpha' })).toHaveLength(2);
    expect(queryBookmarks([a, b], { sort: 'title' })[0]).toBe(b);
    expect(queryBookmarks([a, b], { sort: 'domain' })[0]).toBe(a);
  });

  it('finds duplicates ignoring hash', () => {
    const a = mk('https://a.com/p');
    expect(findDuplicate([a], 'https://A.com/p#frag')).toBe(a);
  });
});

describe('domain migration', () => {
  const list = [
    mk('https://web.vn/article/123?page=2#x', 'one'),
    mk('https://web.vn/two', 'two'),
    mk('https://myweb.vn/three', 'three'),
    mk('https://other.com/?r=web.vn', 'four'),
  ];
  const rule = buildRule({ sourceDomain: 'https://web.vn', targetDomain: 'https://web.com' }, []);

  it('normalises and validates rules', () => {
    expect(rule.sourceDomain).toBe('web.vn');
    expect(() => buildRule({ sourceDomain: 'web.vn', targetDomain: 'web.vn' }, [])).toThrow();
    expect(() => buildRule({ sourceDomain: 'web.vn', targetDomain: 'x.com' }, [rule])).toThrow(/Đã có quy tắc/);
    expect(() => buildRule({ sourceDomain: 'a.com', targetDomain: 'javascript:alert(1)' }, [])).toThrow();
  });

  it('resolves URLs only with an enabled rule', () => {
    expect(resolveUrl(list[0]!, [rule])).toBe('https://web.com/article/123?page=2#x');
    expect(resolveUrl(list[0]!, [{ ...rule, enabled: false }])).toBe(list[0]!.currentUrl);
    expect(resolveUrl(list[2]!, [rule])).toBe(list[2]!.currentUrl);
  });

  it('previews, applies to all / selected, and rolls back', () => {
    expect(affectedBookmarks(list, rule)).toHaveLength(2);
    expect(previewMigration(list, rule, { kind: 'selected', ids: [list[1]!.id] })).toHaveLength(1);

    const res = applyMigration(list, rule)!;
    expect(res.updated.map((b) => b.currentUrl)).toEqual(['https://web.com/article/123?page=2#x', 'https://web.com/two']);
    expect(res.updated[0]!.originalUrl).toBe('https://web.vn/article/123?page=2#x');
    expect(res.updated[0]!.domain).toBe('web.com');

    // simulate: second bookmark edited after migration
    const after = list.map((b) => res.updated.find((u) => u.id === b.id) ?? b);
    const edited = after.map((b) => (b.id === list[1]!.id ? { ...b, currentUrl: 'https://manual.com' } : b));
    const rb = rollbackMigration(edited, res.history);
    expect(rb.restored).toBe(1);
    expect(rb.skipped).toBe(1);
    expect(rb.updated[0]!.currentUrl).toBe('https://web.vn/article/123?page=2#x');
    expect(() => rollbackMigration(edited, rb.history)).toThrow();
  });

  it('returns null when nothing matches', () => {
    expect(applyMigration([list[2]!], rule)).toBeNull();
  });
});

describe('import', () => {
  const html = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<DL><p>
<DT><H3>Bookmarks bar</H3>
<DL><p>
  <DT><A HREF="https://a.com/x" ADD_DATE="1700000000">A</A>
  <DT><H3>Dev</H3>
  <DL><p><DT><A HREF="https://b.com">B</A></DL><p>
</DL><p>
<DT><A HREF="javascript:alert(1)">Evil</A>
<DT><A HREF="https://a.com/x#dup">A again</A>
</DL>`;

  it('parses Chrome HTML with folder paths', () => {
    const items = parseBookmarkHtml(html);
    expect(items.map((i) => [i.title, i.folder])).toEqual([
      ['A', 'Bookmarks bar'],
      ['B', 'Bookmarks bar / Dev'],
      ['Evil', ''],
      ['A again', ''],
    ]);
  });

  it('plans: flags invalid, duplicates and in-file repeats, then executes both modes', () => {
    const existing = [buildBookmark({ title: 'Old', url: 'https://b.com', tags: ['t'] })];
    const plan = planImport(parseBookmarkHtml(html), existing, []);
    expect(plan.invalid).toHaveLength(1);
    expect(plan.repeatedInFile).toBe(1);
    expect(plan.fresh).toHaveLength(1);
    expect(plan.duplicates).toHaveLength(1);
    expect(plan.newFolders).toContain('Bookmarks bar');

    const skip = executeImport(plan, 'skip', []);
    expect(skip.added).toBe(1);
    expect(skip.skipped).toBe(1);

    const over = executeImport(plan, 'overwrite', []);
    expect(over.overwritten).toBe(1);
    const updated = over.bookmarks.find((b) => b.id === existing[0]!.id)!;
    expect(updated.title).toBe('B');
    expect(updated.createdAt).toBe(existing[0]!.createdAt);
  });

  it('parses this app\'s plaintext export and flags encrypted backups', () => {
    const json = JSON.stringify({
      folders: [{ id: 'f1', name: 'Work' }],
      bookmarks: [{ title: 'T', currentUrl: 'https://t.com', folderId: 'f1', tags: ['x'], isFavorite: true }],
    });
    const r = parseJsonImport(json);
    expect(r.kind).toBe('items');
    if (r.kind === 'items') expect(r.items[0]).toMatchObject({ folder: 'Work', isFavorite: true });
    expect(parseJsonImport('{"format":"pbm-encrypted-backup"}').kind).toBe('encrypted-backup');
    expect(() => parseJsonImport('nope')).toThrow();
  });
});
