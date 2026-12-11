import { AlertTriangle, Clock, Folder, Globe2, Library, Star } from 'lucide-react';
import type { ReactNode } from 'react';
import { useMemo } from 'react';
import { BookmarkCard } from '@/components/BookmarkCard';
import { Card, EmptyState } from '@/components/ui';
import { useVault } from '@/hooks/useVault';
import type { Bookmark, View } from '@/types';

function Stat({ icon, label, value, onClick }: { icon: ReactNode; label: string; value: number; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick} className="anim-fade cursor-pointer rounded-2xl border border-line bg-surface p-4 text-left transition hover:border-primary/50">
      <div className="mb-3 flex size-9 items-center justify-center rounded-xl bg-primary/15 text-primary">{icon}</div>
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-muted">{label}</div>
    </button>
  );
}

function Section({ title, icon, children, action }: { title: string; icon: ReactNode; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <span className="text-muted">{icon}</span>
        {title}
        <span className="ml-auto text-xs font-normal">{action}</span>
      </div>
      {children}
    </section>
  );
}

export function DashboardPage({ onNavigate, onEdit }: { onNavigate: (v: View) => void; onEdit: (b: Bookmark) => void }) {
  const { data } = useVault();

  const s = useMemo(() => {
    const live = data.bookmarks.filter((b) => !b.isDeleted);
    const weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
    const byNew = [...live].sort((a, b) => b.createdAt - a.createdAt);
    return {
      total: live.length,
      folders: data.folders.length,
      domains: new Set(live.map((b) => b.domain)).size,
      recentCount: live.filter((b) => b.createdAt >= weekAgo).length,
      latest: byNew.slice(0, 6),
      favorites: byNew.filter((b) => b.isFavorite).slice(0, 5),
      needsCheck: byNew.filter((b) => b.needsCheck).slice(0, 5),
      favCount: live.filter((b) => b.isFavorite).length,
      checkCount: live.filter((b) => b.needsCheck).length,
    };
  }, [data]);

  const list = (items: Bookmark[]) => (
    <div className="space-y-2">
      {items.map((b) => (
        <BookmarkCard key={b.id} bookmark={b} compact onEdit={onEdit} />
      ))}
    </div>
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold">Tổng quan</h1>
        <p className="text-sm text-muted">Kho riêng tư của bạn trong một cái nhìn.</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat icon={<Library className="size-5" />} label="Bookmark" value={s.total} onClick={() => onNavigate('bookmarks')} />
        <Stat icon={<Folder className="size-5" />} label="Thư mục" value={s.folders} onClick={() => onNavigate('collections')} />
        <Stat icon={<Globe2 className="size-5" />} label="Domain" value={s.domains} onClick={() => onNavigate('domains')} />
        <Stat icon={<Clock className="size-5" />} label="Thêm trong tuần" value={s.recentCount} onClick={() => onNavigate('recent')} />
        <Stat icon={<AlertTriangle className="size-5" />} label="Cần kiểm tra" value={s.checkCount} />
      </div>

      {s.total === 0 ? (
        <EmptyState icon={<Library className="size-5" />} title="Kho của bạn đang trống" hint="Dùng popup để lưu trang hiện tại, hoặc thêm bookmark / nhập từ Cài đặt." />
      ) : (
        <div className="grid gap-8 xl:grid-cols-2">
          <Section title="Bookmark mới nhất" icon={<Clock className="size-4" />} action={<button className="cursor-pointer text-primary" onClick={() => onNavigate('bookmarks')}>Xem tất cả</button>}>
            {list(s.latest)}
          </Section>
          <div className="space-y-8">
            <Section title={`Yêu thích (${s.favCount})`} icon={<Star className="size-4" />} action={<button className="cursor-pointer text-primary" onClick={() => onNavigate('favorites')}>Xem tất cả</button>}>
              {s.favorites.length ? list(s.favorites) : <Card className="text-sm text-muted">Gắn sao cho bookmark để xem ở đây.</Card>}
            </Section>
            <Section title="Cần kiểm tra" icon={<AlertTriangle className="size-4" />}>
              {s.needsCheck.length ? list(s.needsCheck) : <Card className="text-sm text-muted">Chưa có mục nào. Dùng “Kiểm tra liên kết” trên bookmark để thử.</Card>}
            </Section>
          </div>
        </div>
      )}
    </div>
  );
}
