import { Plus } from 'lucide-react';
import { useMemo } from 'react';
import { BookmarkList } from '@/components/BookmarkList';
import { Button } from '@/components/ui';
import { useVault } from '@/hooks/useVault';
import type { Bookmark } from '@/types';

export type ListMode = 'all' | 'favorites' | 'recent' | 'trash';

const TITLES: Record<ListMode, string> = {
  all: 'Tất cả bookmark',
  favorites: 'Yêu thích',
  recent: 'Mới thêm',
  trash: 'Thùng rác',
};

interface Props {
  mode: ListMode;
  query: string;
  onEdit: (b: Bookmark) => void;
  onAdd: () => void;
}

export function BookmarksPage({ mode, query, onEdit, onAdd }: Props) {
  const { data } = useVault();

  const scoped = useMemo(() => {
    const live = data.bookmarks.filter((b) => !b.isDeleted);
    switch (mode) {
      case 'favorites':
        return live.filter((b) => b.isFavorite);
      case 'recent': {
        const cutoff = Date.now() - 14 * 24 * 3600 * 1000;
        return live.filter((b) => b.createdAt >= cutoff);
      }
      case 'trash':
        return data.bookmarks.filter((b) => b.isDeleted);
      default:
        return live;
    }
  }, [data.bookmarks, mode]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">{TITLES[mode]}</h1>
        {mode === 'trash' && <p className="text-sm text-muted">Bookmark đã xóa nằm ở đây cho đến khi bạn xóa vĩnh viễn.</p>}
        {mode === 'recent' && <p className="text-sm text-muted">Được thêm trong 14 ngày qua.</p>}
      </div>
      <BookmarkList
        key={mode}
        bookmarks={scoped}
        query={query}
        trashMode={mode === 'trash'}
        onEdit={onEdit}
        emptyTitle={mode === 'trash' ? 'Thùng rác trống' : mode === 'favorites' ? 'Chưa có bookmark yêu thích' : mode === 'recent' ? 'Chưa thêm gì gần đây' : 'Chưa có bookmark nào'}
        emptyHint={mode === 'all' ? 'Hãy lưu liên kết đầu tiên, hoặc nhập bookmark có sẵn trong Cài đặt.' : mode === 'favorites' ? 'Bấm ngôi sao trên bookmark để ghim vào đây.' : undefined}
        emptyAction={
          mode === 'all' ? (
            <Button variant="primary" onClick={onAdd}>
              <Plus className="size-4" /> Thêm bookmark
            </Button>
          ) : undefined
        }
      />
    </div>
  );
}
