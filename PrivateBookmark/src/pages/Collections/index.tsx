import { FolderOpen, FolderPlus, Inbox, Pencil, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { DRAG_TYPE } from '@/components/BookmarkCard';
import { BookmarkList } from '@/components/BookmarkList';
import { ConfirmDialog, Dialog } from '@/components/Dialog';
import { useToast } from '@/components/Toast';
import { Button, ErrorNote, Field, IconButton, Input } from '@/components/ui';
import { useVault } from '@/hooks/useVault';
import type { Bookmark, Folder } from '@/types';
import { cn } from '@/utils/misc';

const UNFILED = '';

export function CollectionsPage({ query, onEdit }: { query: string; onEdit: (b: Bookmark) => void }) {
  const { data, addFolder, renameFolder, deleteFolder, setBookmarks } = useVault();
  const toast = useToast();
  const [selected, setSelected] = useState<string>(UNFILED);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [editing, setEditing] = useState<Folder | 'new' | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Folder | null>(null);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const b of data.bookmarks) if (!b.isDeleted) m.set(b.folderId, (m.get(b.folderId) ?? 0) + 1);
    return m;
  }, [data.bookmarks]);

  const scoped = useMemo(() => data.bookmarks.filter((b) => !b.isDeleted && b.folderId === selected), [data.bookmarks, selected]);
  const current = data.folders.find((f) => f.id === selected);

  function openEditor(f: Folder | 'new') {
    setEditing(f);
    setName(f === 'new' ? '' : f.name);
    setError(null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      if (editing === 'new') {
        const f = await addFolder(name);
        setSelected(f.id);
        toast.success('Đã tạo thư mục');
      } else if (editing) {
        await renameFolder(editing.id, name);
        toast.success('Đã đổi tên thư mục');
      }
      setEditing(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Thất bại');
    }
  }

  function dropHandlers(folderId: string) {
    return {
      onDragOver: (e: React.DragEvent) => {
        if (e.dataTransfer.types.includes(DRAG_TYPE)) {
          e.preventDefault();
          setDropTarget(folderId);
        }
      },
      onDragLeave: () => setDropTarget((t) => (t === folderId ? null : t)),
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
        setDropTarget(null);
        const id = e.dataTransfer.getData(DRAG_TYPE);
        if (id) void setBookmarks([id], { folderId }).then(() => toast.success('Đã chuyển'));
      },
    };
  }

  const tile = (id: string, label: string, icon: React.ReactNode, f?: Folder) => (
    <div
      key={id || 'unfiled'}
      {...dropHandlers(id)}
      className={cn(
        'group anim-fade flex items-center gap-3 rounded-2xl border bg-surface p-4 transition',
        selected === id ? 'border-primary' : 'border-line hover:border-primary/50',
        dropTarget === id && 'border-primary bg-primary/10 ring-2 ring-primary/40',
      )}
    >
      <button type="button" onClick={() => setSelected(id)} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left" aria-pressed={selected === id}>
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">{icon}</div>
        <div className="min-w-0">
          <div className="truncate font-medium">{label}</div>
          <div className="text-xs text-muted">{counts.get(id) ?? 0} bookmark</div>
        </div>
      </button>
      {f && (
        <div className="flex opacity-0 transition group-focus-within:opacity-100 group-hover:opacity-100">
          <IconButton label={`Đổi tên ${f.name}`} onClick={() => openEditor(f)}>
            <Pencil className="size-4" />
          </IconButton>
          <IconButton label={`Xóa ${f.name}`} className="hover:text-danger" onClick={() => setDeleting(f)}>
            <Trash2 className="size-4" />
          </IconButton>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Bộ sưu tập</h1>
          <p className="text-sm text-muted">Kéo bookmark thả vào thư mục để chuyển.</p>
        </div>
        <Button variant="primary" onClick={() => openEditor('new')}>
          <FolderPlus className="size-4" /> Thư mục mới
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {tile(UNFILED, 'Chưa phân loại', <Inbox className="size-5" />)}
        {data.folders
          .slice()
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((f) => tile(f.id, f.name, <FolderOpen className="size-5" />, f))}
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">{current ? current.name : 'Chưa phân loại'}</h2>
        <BookmarkList
          key={selected}
          bookmarks={scoped}
          query={query}
          hideFolderFilter
          onEdit={onEdit}
          emptyTitle="Thư mục này trống"
          emptyHint="Kéo bookmark vào đây từ danh sách khác, hoặc chọn thư mục này khi thêm bookmark."
        />
      </section>

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Thư mục mới' : 'Đổi tên thư mục'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Hủy
            </Button>
            <Button variant="primary" onClick={(e) => void submit(e as unknown as FormEvent)}>
              Lưu
            </Button>
          </>
        }
      >
        <form onSubmit={submit} className="space-y-3">
          <Field label="Tên thư mục">
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Học tập, Công việc, Công cụ AI…" required />
          </Field>
          <ErrorNote>{error}</ErrorNote>
          <button type="submit" className="hidden" />
        </form>
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        danger
        title="Xóa thư mục?"
        message={`Thư mục “${deleting?.name}” sẽ bị xóa. ${counts.get(deleting?.id ?? '') ?? 0} bookmark bên trong được giữ lại và chuyển sang Chưa phân loại.`}
        confirmLabel="Xóa thư mục"
        onConfirm={async () => {
          if (!deleting) return;
          await deleteFolder(deleting.id);
          if (selected === deleting.id) setSelected(UNFILED);
        }}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}
