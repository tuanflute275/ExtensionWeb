import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Dialog } from './Dialog';
import { useToast } from './Toast';
import { Button, ErrorNote, Field, Input, Select, Textarea } from './ui';
import { useVault } from '@/hooks/useVault';
import type { Bookmark } from '@/types';
import { parseTagInput } from '@/utils/validation';

export interface BookmarkDraft {
  title: string;
  url: string;
  favicon?: string;
  folderId?: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  /** Existing bookmark to edit; omit to create. */
  bookmark?: Bookmark | null;
  /** Initial values when creating (e.g. from the current tab). */
  draft?: BookmarkDraft;
}

export function BookmarkFormDialog({ open, onClose, bookmark, draft }: Props) {
  const { data, addBookmark, updateBookmark } = useVault();
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [folderId, setFolderId] = useState('');
  const [favorite, setFavorite] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setBusy(false);
    setTitle(bookmark?.title ?? draft?.title ?? '');
    setUrl(bookmark?.currentUrl ?? draft?.url ?? '');
    setDescription(bookmark?.description ?? '');
    setTags(bookmark?.tags.join(', ') ?? '');
    setFolderId(bookmark?.folderId ?? draft?.folderId ?? '');
    setFavorite(bookmark?.isFavorite ?? false);
  }, [open, bookmark, draft]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (bookmark) {
        await updateBookmark(bookmark.id, { title, url, description, tags: parseTagInput(tags), folderId, isFavorite: favorite });
        toast.success('Đã cập nhật bookmark');
      } else {
        const { duplicate } = await addBookmark({ title, url, description, tags: parseTagInput(tags), folderId, isFavorite: favorite, favicon: draft?.favicon });
        toast.success(duplicate ? 'Đã lưu (URL này đã có bookmark trước đó)' : 'Đã lưu bookmark');
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={bookmark ? 'Sửa bookmark' : 'Thêm bookmark'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Hủy
          </Button>
          <Button variant="primary" loading={busy} onClick={(e) => void submit(e as unknown as FormEvent)}>
            Lưu
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="URL" hint="Chỉ chấp nhận liên kết http và https.">
          <Input type="text" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com/page" required />
        </Field>
        <Field label="Tiêu đề">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} placeholder="Tiêu đề trang" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Thư mục">
            <Select value={folderId} onChange={(e) => setFolderId(e.target.value)}>
              <option value="">Chưa phân loại</option>
              {data.folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Tags" hint="Phân tách bằng dấu phẩy">
            <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="tài liệu, ai, đọc sau" />
          </Field>
        </div>
        <Field label="Mô tả">
          <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} />
        </Field>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" checked={favorite} onChange={(e) => setFavorite(e.target.checked)} /> Yêu thích
        </label>
        <ErrorNote>{error}</ErrorNote>
        <button type="submit" className="hidden" />
      </form>
    </Dialog>
  );
}
