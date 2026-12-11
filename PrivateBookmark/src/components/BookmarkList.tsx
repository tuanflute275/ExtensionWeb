import { ArrowUpDown, ExternalLink, Folder, Inbox, Star, Trash2, Undo2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { BookmarkCard } from './BookmarkCard';
import { ConfirmDialog } from './Dialog';
import { Button, EmptyState, Select } from './ui';
import { useBookmarkActions } from '@/hooks/useBookmarkActions';
import { useVault } from '@/hooks/useVault';
import { domainCounts, queryBookmarks, tagCounts } from '@/services/bookmark.service';
import type { SortKey } from '@/services/bookmark.service';
import type { Bookmark } from '@/types';

interface Props {
  /** Already scoped list (e.g. only favorites). */
  bookmarks: Bookmark[];
  query: string;
  trashMode?: boolean;
  emptyTitle: string;
  emptyHint?: string;
  emptyAction?: React.ReactNode;
  defaultSort?: SortKey;
  hideFolderFilter?: boolean;
  onEdit: (b: Bookmark) => void;
}

export function BookmarkList({ bookmarks, query, trashMode, emptyTitle, emptyHint, emptyAction, defaultSort = 'created-desc', hideFolderFilter, onEdit }: Props) {
  const { data, setBookmarks, trash, restore, deleteForever, emptyTrash } = useVault();
  const { openAll } = useBookmarkActions();
  const [folder, setFolder] = useState<string>('*');
  const [domain, setDomain] = useState('');
  const [tag, setTag] = useState('');
  const [sort, setSort] = useState<SortKey>(defaultSort);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<null | 'forever' | 'empty'>(null);

  const folderNames = useMemo(() => new Map(data.folders.map((f) => [f.id, f.name])), [data.folders]);
  const domains = useMemo(() => domainCounts(bookmarks.map((b) => ({ ...b, isDeleted: false }))), [bookmarks]);
  const tags = useMemo(() => tagCounts(bookmarks.map((b) => ({ ...b, isDeleted: false }))), [bookmarks]);

  const visible = useMemo(
    () => queryBookmarks(bookmarks, { text: query, folderId: folder === '*' ? null : folder, domain, tag, sort }),
    [bookmarks, query, folder, domain, tag, sort],
  );

  const chosen = visible.filter((b) => selected.has(b.id));
  const ids = chosen.map((b) => b.id);
  const toggle = (id: string, on: boolean) =>
    setSelected((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
  const clear = () => setSelected(new Set());
  const filtering = query || domain || tag || folder !== '*';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {!hideFolderFilter && (
          <Select aria-label="Lọc theo thư mục" className="w-44" value={folder} onChange={(e) => setFolder(e.target.value)}>
            <option value="*">Tất cả thư mục</option>
            <option value="">Chưa phân loại</option>
            {data.folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </Select>
        )}
        <Select aria-label="Lọc theo domain" className="w-48" value={domain} onChange={(e) => setDomain(e.target.value)}>
          <option value="">Tất cả domain</option>
          {domains.map((d) => (
            <option key={d.domain} value={d.domain}>
              {d.domain} ({d.count})
            </option>
          ))}
        </Select>
        {tags.length > 0 && (
          <Select aria-label="Lọc theo tag" className="w-40" value={tag} onChange={(e) => setTag(e.target.value)}>
            <option value="">Tất cả tag</option>
            {tags.map((t) => (
              <option key={t.tag} value={t.tag}>
                #{t.tag} ({t.count})
              </option>
            ))}
          </Select>
        )}
        <div className="ml-auto flex items-center gap-2">
          <ArrowUpDown className="size-4 text-muted" aria-hidden />
          <Select aria-label="Sắp xếp" className="w-40" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            <option value="created-desc">Mới nhất trước</option>
            <option value="created-asc">Cũ nhất trước</option>
            <option value="title">Tiêu đề A–Z</option>
            <option value="domain">Domain</option>
          </Select>
        </div>
        {trashMode && bookmarks.length > 0 && (
          <Button variant="danger" onClick={() => setConfirm('empty')}>
            <Trash2 className="size-4" /> Dọn thùng rác
          </Button>
        )}
      </div>

      {chosen.length > 0 && (
        <div className="anim-fade flex flex-wrap items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2 text-sm">
          <span className="font-medium">Đã chọn {chosen.length}</span>
          {trashMode ? (
            <>
              <Button size="sm" onClick={() => void restore(ids).then(clear)}>
                <Undo2 className="size-3.5" /> Khôi phục
              </Button>
              <Button size="sm" variant="danger" onClick={() => setConfirm('forever')}>
                <Trash2 className="size-3.5" /> Xóa vĩnh viễn
              </Button>
            </>
          ) : (
            <>
              <Button size="sm" onClick={() => void openAll(chosen)}>
                <ExternalLink className="size-3.5" /> Mở tất cả
              </Button>
              <Select
                aria-label="Chuyển mục đã chọn vào thư mục"
                className="h-8 w-40 py-1 text-xs"
                value=""
                onChange={(e) => {
                  if (e.target.value === '') return;
                  void setBookmarks(ids, { folderId: e.target.value === '__none' ? '' : e.target.value }).then(clear);
                }}
              >
                <option value="">Chuyển đến…</option>
                <option value="__none">Chưa phân loại</option>
                {data.folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </Select>
              <Button size="sm" onClick={() => void setBookmarks(ids, { isFavorite: true }).then(clear)}>
                <Star className="size-3.5" /> Yêu thích
              </Button>
              <Button size="sm" variant="danger" onClick={() => void trash(ids).then(clear)}>
                <Trash2 className="size-3.5" /> Thùng rác
              </Button>
            </>
          )}
          <button type="button" aria-label="Bỏ chọn" className="ml-auto cursor-pointer text-muted hover:text-fg" onClick={clear}>
            <X className="size-4" />
          </button>
        </div>
      )}

      {visible.length === 0 ? (
        filtering ? (
          <EmptyState icon={<Inbox className="size-5" />} title="Không có bookmark phù hợp" hint="Thử từ khóa khác hoặc xóa bộ lọc." />
        ) : (
          <EmptyState icon={<Inbox className="size-5" />} title={emptyTitle} hint={emptyHint} action={emptyAction} />
        )
      ) : (
        <>
          <div className="flex items-center gap-2 px-1 text-xs text-muted">
            <input
              type="checkbox"
              aria-label="Chọn tất cả"
              className="size-4 cursor-pointer accent-[var(--primary)]"
              checked={chosen.length === visible.length}
              onChange={(e) => setSelected(e.target.checked ? new Set(visible.map((b) => b.id)) : new Set())}
            />
            <span>
              {visible.length} bookmark
            </span>
            {!hideFolderFilter && folder !== '*' && <Folder className="size-3" />}
          </div>
          <div className="space-y-2">
            {visible.map((b) => (
              <BookmarkCard
                key={b.id}
                bookmark={b}
                folderName={b.folderId ? folderNames.get(b.folderId) : undefined}
                selected={selected.has(b.id)}
                onSelect={(c) => toggle(b.id, c)}
                onEdit={onEdit}
                trashMode={trashMode}
              />
            ))}
          </div>
        </>
      )}

      <ConfirmDialog
        open={confirm === 'forever'}
        danger
        title="Xóa vĩnh viễn?"
        message={`${chosen.length} bookmark sẽ bị xóa. Không thể hoàn tác.`}
        confirmLabel="Xóa"
        onConfirm={async () => {
          await deleteForever(ids);
          clear();
        }}
        onClose={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'empty'}
        danger
        title="Dọn sạch thùng rác?"
        message="Toàn bộ bookmark trong thùng rác sẽ bị xóa vĩnh viễn."
        confirmLabel="Dọn thùng rác"
        onConfirm={async () => {
          await emptyTrash();
          clear();
        }}
        onClose={() => setConfirm(null)}
      />
    </div>
  );
}
