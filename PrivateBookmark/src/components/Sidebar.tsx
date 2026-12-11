import { BookmarkCheck, Clock, FolderTree, Globe2, LayoutDashboard, Library, Lock, Settings, Star, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useVault } from '@/hooks/useVault';
import type { View } from '@/types';
import { cn } from '@/utils/misc';

const ITEMS: Array<{ id: View; label: string; icon: ReactNode }> = [
  { id: 'dashboard', label: 'Tổng quan', icon: <LayoutDashboard className="size-4" /> },
  { id: 'bookmarks', label: 'Tất cả bookmark', icon: <Library className="size-4" /> },
  { id: 'favorites', label: 'Yêu thích', icon: <Star className="size-4" /> },
  { id: 'collections', label: 'Bộ sưu tập', icon: <FolderTree className="size-4" /> },
  { id: 'domains', label: 'Quản lý domain', icon: <Globe2 className="size-4" /> },
  { id: 'recent', label: 'Mới thêm', icon: <Clock className="size-4" /> },
  { id: 'trash', label: 'Thùng rác', icon: <Trash2 className="size-4" /> },
  { id: 'settings', label: 'Cài đặt', icon: <Settings className="size-4" /> },
];

export function Sidebar({ view, onNavigate }: { view: View; onNavigate: (v: View) => void }) {
  const { data, lock } = useVault();
  const trashCount = data.bookmarks.filter((b) => b.isDeleted).length;

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-line bg-surface">
      <div className="flex items-center gap-3 px-5 py-5">
        <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-fg">
          <BookmarkCheck className="size-5" />
        </div>
        <span className="font-semibold tracking-tight">Private Bookmark</span>
      </div>
      <nav className="flex-1 space-y-1 px-3" aria-label="Menu chính">
        {ITEMS.map((i) => (
          <button
            key={i.id}
            type="button"
            onClick={() => onNavigate(i.id)}
            aria-current={view === i.id ? 'page' : undefined}
            className={cn(
              'flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm transition',
              view === i.id ? 'bg-primary/15 font-medium text-primary' : 'text-muted hover:bg-surface-2 hover:text-fg',
            )}
          >
            {i.icon}
            <span className="flex-1 text-left">{i.label}</span>
            {i.id === 'trash' && trashCount > 0 && <span className="rounded-md bg-surface-2 px-1.5 text-xs">{trashCount}</span>}
          </button>
        ))}
      </nav>
      <div className="p-3">
        <button
          type="button"
          onClick={lock}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-line px-3 py-2 text-sm text-muted transition hover:border-primary/60 hover:text-fg"
        >
          <Lock className="size-4" /> Khóa ngay
        </button>
      </div>
    </aside>
  );
}
