import { ArrowRight, ExternalLink, FlagTriangleRight, Globe, MoreHorizontal, Pencil, RotateCcw, Star, Stethoscope, Trash2, Undo2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { IconButton, Badge } from './ui';
import { useSettings } from '@/hooks/useSettings';
import { useVault } from '@/hooks/useVault';
import { useBookmarkActions } from '@/hooks/useBookmarkActions';
import { findRule, resolveUrl } from '@/services/domain.service';
import type { Bookmark } from '@/types';
import { cn, timeAgo } from '@/utils/misc';
import { getDomain } from '@/utils/url';

export const DRAG_TYPE = 'application/x-pbm-bookmark';

export function Favicon({ b, size = 'md' }: { b: Pick<Bookmark, 'favicon' | 'title' | 'domain'>; size?: 'sm' | 'md' }) {
  const { settings } = useSettings();
  const [failed, setFailed] = useState(false);
  const dim = size === 'sm' ? 'size-7' : 'size-9';
  if (settings.showFavicons && b.favicon && !failed) {
    return (
      <img
        src={b.favicon}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={cn(dim, 'shrink-0 rounded-lg bg-surface-2 object-contain p-1')}
      />
    );
  }
  const letter = (b.title || b.domain || '?').trim().charAt(0).toUpperCase();
  return <div className={cn(dim, 'flex shrink-0 items-center justify-center rounded-lg bg-primary/15 text-sm font-semibold text-primary')}>{letter || <Globe className="size-4" />}</div>;
}

interface Props {
  bookmark: Bookmark;
  folderName?: string;
  selected?: boolean;
  onSelect?: (checked: boolean) => void;
  onEdit?: (b: Bookmark) => void;
  trashMode?: boolean;
  compact?: boolean;
}

export function BookmarkCard({ bookmark: b, folderName, selected, onSelect, onEdit, trashMode, compact }: Props) {
  const { data, setBookmarks, trash, restore, deleteForever } = useVault();
  const { open, tryAlternate, check } = useBookmarkActions();
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menu]);

  const target = resolveUrl(b, data.rules);
  const redirected = target !== b.currentUrl;
  const anyRule = findRule(b.currentUrl, data.rules, true);

  return (
    <div
      draggable={!trashMode}
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_TYPE, b.id);
        e.dataTransfer.effectAllowed = 'move';
      }}
      className={cn(
        'anim-fade group flex items-center gap-3 rounded-xl border bg-surface px-3 py-2.5 transition hover:border-primary/50',
        selected ? 'border-primary/70 bg-primary/5' : 'border-line',
      )}
    >
      {onSelect && (
        <input type="checkbox" aria-label={`Chọn ${b.title}`} checked={!!selected} onChange={(e) => onSelect(e.target.checked)} className="size-4 shrink-0 cursor-pointer accent-[var(--primary)]" />
      )}
      <Favicon b={b} size={compact ? 'sm' : 'md'} />
      <button type="button" className="min-w-0 flex-1 cursor-pointer text-left" onClick={() => !trashMode && void open(b)} title={target}>
        <div className="flex items-center gap-2">
          <span className="truncate font-medium">{b.title}</span>
          {b.needsCheck && <Badge tone="warning">Kiểm tra</Badge>}
        </div>
        <div className="flex items-center gap-1.5 truncate text-xs text-muted">
          <span className="truncate">{b.domain}</span>
          {redirected && (
            <span className="flex shrink-0 items-center gap-1 text-primary">
              <ArrowRight className="size-3" /> {getDomain(target)}
            </span>
          )}
        </div>
        {!compact && (b.tags.length > 0 || folderName) && (
          <div className="mt-1 flex flex-wrap gap-1">
            {folderName && <Badge tone="primary">{folderName}</Badge>}
            {b.tags.slice(0, 4).map((t) => (
              <Badge key={t}>#{t}</Badge>
            ))}
          </div>
        )}
      </button>
      {!compact && <span className="hidden shrink-0 text-xs text-muted lg:block">{timeAgo(b.createdAt)}</span>}

      <div className="flex shrink-0 items-center">
        {trashMode ? (
          <>
            <IconButton label="Khôi phục" onClick={() => void restore([b.id])}>
              <Undo2 className="size-4" />
            </IconButton>
            <IconButton label="Xóa vĩnh viễn" className="hover:text-danger" onClick={() => window.confirm('Xóa vĩnh viễn bookmark này?') && void deleteForever([b.id])}>
              <Trash2 className="size-4" />
            </IconButton>
          </>
        ) : (
          <>
            <IconButton label={b.isFavorite ? 'Bỏ yêu thích' : 'Thêm vào yêu thích'} onClick={() => void setBookmarks([b.id], { isFavorite: !b.isFavorite })}>
              <Star className={cn('size-4', b.isFavorite && 'fill-warning text-warning')} />
            </IconButton>
            <div className="relative" ref={menuRef}>
              <IconButton label="Thêm thao tác" aria-expanded={menu} onClick={() => setMenu((v) => !v)}>
                <MoreHorizontal className="size-4" />
              </IconButton>
              {menu && (
                <div role="menu" className="anim-pop absolute right-0 z-20 mt-1 w-56 rounded-xl border border-line bg-surface p-1 shadow-2xl">
                  <MenuItem icon={<ExternalLink className="size-4" />} onClick={() => void open(b, true)}>
                    Mở trong tab mới
                  </MenuItem>
                  {onEdit && (
                    <MenuItem icon={<Pencil className="size-4" />} onClick={() => onEdit(b)}>
                      Sửa
                    </MenuItem>
                  )}
                  {anyRule && (
                    <MenuItem icon={<RotateCcw className="size-4" />} onClick={() => void tryAlternate(b)}>
                      Thử URL thay thế ({anyRule.targetDomain})
                    </MenuItem>
                  )}
                  <MenuItem icon={<Stethoscope className="size-4" />} onClick={() => void check(b)}>
                    Kiểm tra liên kết
                  </MenuItem>
                  <MenuItem icon={<FlagTriangleRight className="size-4" />} onClick={() => void setBookmarks([b.id], { needsCheck: !b.needsCheck })}>
                    {b.needsCheck ? 'Bỏ đánh dấu “cần kiểm tra”' : 'Đánh dấu cần kiểm tra'}
                  </MenuItem>
                  <MenuItem danger icon={<Trash2 className="size-4" />} onClick={() => void trash([b.id])}>
                    Chuyển vào thùng rác
                  </MenuItem>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );

  function MenuItem({ icon, children, onClick, danger }: { icon: React.ReactNode; children: React.ReactNode; onClick: () => void; danger?: boolean }) {
    return (
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          setMenu(false);
          onClick();
        }}
        className={cn('flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-2', danger && 'text-danger')}
      >
        {icon}
        {children}
      </button>
    );
  }
}
