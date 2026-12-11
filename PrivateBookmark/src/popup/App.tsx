import { BookmarkPlus, Check, ExternalLink, Lock, Star } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BookmarkCard, Favicon } from '@/components/BookmarkCard';
import { SearchBar } from '@/components/Header';
import { useToast } from '@/components/Toast';
import { Button, EmptyState, ErrorNote, IconButton, Input, Select } from '@/components/ui';
import { useVault } from '@/hooks/useVault';
import { AuthGate } from '@/pages/Login/AuthGate';
import { getCurrentTab, openDashboard } from '@/services/chrome.service';
import type { CurrentTab } from '@/services/chrome.service';
import { findDuplicate, queryBookmarks } from '@/services/bookmark.service';
import { isSafeUrl } from '@/utils/url';
import { Library } from 'lucide-react';

function SaveCurrentPage() {
  const { data, addBookmark } = useVault();
  const toast = useToast();
  const [tab, setTab] = useState<CurrentTab | null | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [folderId, setFolderId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void getCurrentTab().then((t) => {
      setTab(t);
      setTitle(t?.title ?? '');
    });
  }, []);

  if (tab === undefined) return null;
  if (!tab || !isSafeUrl(tab.url)) {
    return <div className="rounded-xl border border-dashed border-line p-3 text-center text-xs text-muted">Không thể lưu trang này (chỉ hỗ trợ trang http/https).</div>;
  }

  const existing = findDuplicate(data.bookmarks, tab.url);

  async function save() {
    if (!tab) return;
    setBusy(true);
    setError(null);
    try {
      await addBookmark({ title, url: tab.url, favicon: tab.favicon, folderId });
      toast.success('Đã lưu vào kho riêng tư');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể lưu');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2 rounded-2xl border border-line bg-surface p-3">
      <div className="flex items-center gap-2">
        <Favicon b={{ favicon: tab.favicon, title, domain: new URL(tab.url).hostname }} size="sm" />
        <Input value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Tiêu đề" className="py-1.5" />
      </div>
      <div className="flex gap-2">
        <Select aria-label="Thư mục" value={folderId} onChange={(e) => setFolderId(e.target.value)} className="flex-1 py-1.5">
          <option value="">Chưa phân loại</option>
          {data.folders.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </Select>
        <Button variant="primary" loading={busy} onClick={() => void save()}>
          {existing ? <Check className="size-4" /> : <BookmarkPlus className="size-4" />} {existing ? 'Lưu lại' : 'Lưu trang'}
        </Button>
      </div>
      {existing && <p className="text-xs text-warning">Đã lưu với tên “{existing.title}”.</p>}
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}

function PopupMain() {
  const { data, lock } = useVault();
  const [query, setQuery] = useState('');
  const [favOnly, setFavOnly] = useState(false);

  const list = useMemo(() => {
    const live = data.bookmarks.filter((b) => !b.isDeleted && (!favOnly || b.isFavorite));
    return queryBookmarks(live, { text: query }).slice(0, 50);
  }, [data.bookmarks, query, favOnly]);

  return (
    <div className="flex h-full flex-col gap-3 p-3">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <SearchBar value={query} onChange={setQuery} placeholder="Tìm kiếm…" />
        </div>
        <IconButton label={favOnly ? 'Hiện tất cả' : 'Chỉ yêu thích'} aria-pressed={favOnly} onClick={() => setFavOnly((v) => !v)}>
          <Star className={favOnly ? 'size-4 fill-warning text-warning' : 'size-4'} />
        </IconButton>
        <IconButton label="Mở dashboard đầy đủ" onClick={() => void openDashboard()}>
          <ExternalLink className="size-4" />
        </IconButton>
        <IconButton label="Khóa ngay" onClick={lock}>
          <Lock className="size-4" />
        </IconButton>
      </div>

      <SaveCurrentPage />

      <div className="-mr-1 min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
        {list.length === 0 ? (
          <EmptyState icon={<Library className="size-5" />} title={query ? 'Không có kết quả' : 'Chưa có bookmark nào'} hint={query ? undefined : 'Hãy lưu trang hiện tại ở trên.'} />
        ) : (
          list.map((b) => <BookmarkCard key={b.id} bookmark={b} compact />)
        )}
      </div>

      <Button variant="secondary" onClick={() => void openDashboard()}>
        <ExternalLink className="size-4" /> Mở dashboard đầy đủ
      </Button>
    </div>
  );
}

export function App() {
  return (
    <AuthGate compact>
      <PopupMain />
    </AuthGate>
  );
}
