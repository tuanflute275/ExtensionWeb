import { DatabaseBackup, FileDown, FileUp, Bookmark as ChromeIcon, ShieldAlert } from 'lucide-react';
import { useRef, useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { PasswordPrompt } from '@/components/PasswordPrompt';
import { useToast } from '@/components/Toast';
import { Button, Card, ErrorNote, Select } from '@/components/ui';
import { useVault } from '@/hooks/useVault';
import { verifyPassword } from '@/services/auth.service';
import { readChromeBookmarks, releaseBookmarksPermission, requestBookmarksPermission } from '@/services/chrome.service';
import {
  MAX_IMPORT_BYTES,
  executeImport,
  exportEncryptedBackup,
  exportPlaintext,
  parseBookmarkHtml,
  parseJsonImport,
  planImport,
  restoreBackup,
} from '@/services/import-export.service';
import type { DuplicateMode, ImportItem, ImportPlan } from '@/services/import-export.service';
import { downloadText } from '@/utils/misc';

const stamp = () => new Date().toISOString().slice(0, 10);

function Stat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-xl border border-line bg-bg p-3">
      <div className={`text-xl font-semibold tabular-nums ${tone ?? ''}`}>{value}</div>
      <div className="text-xs text-muted">{label}</div>
    </div>
  );
}

export function ImportExport() {
  const { data, applyImport, afterRestore } = useVault();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const restoreRef = useRef<HTMLInputElement>(null);
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [mode, setMode] = useState<DuplicateMode>('skip');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [plainPrompt, setPlainPrompt] = useState(false);
  const [restoreText, setRestoreText] = useState<string | null>(null);

  async function readFile(file: File): Promise<string> {
    if (file.size > MAX_IMPORT_BYTES) throw new Error('Tệp quá lớn (tối đa 50 MB)');
    return file.text();
  }

  function startPlan(items: ImportItem[]) {
    const p = planImport(items, data.bookmarks, data.folders);
    if (p.total === 0) throw new Error('Không tìm thấy bookmark nào trong nguồn này');
    setMode('skip');
    setPlan(p);
  }

  async function onImportFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      const text = await readFile(file);
      if (/\.html?$/i.test(file.name) || /^\s*<!doctype netscape|<dl/i.test(text.slice(0, 2000))) {
        startPlan(parseBookmarkHtml(text));
        return;
      }
      const res = parseJsonImport(text);
      if (res.kind === 'encrypted-backup') setRestoreText(text);
      else startPlan(res.items);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Nhập dữ liệu thất bại');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function importFromChrome() {
    setError(null);
    try {
      if (!(await requestBookmarksPermission())) throw new Error('Chưa được cấp quyền đọc bookmark của Chrome');
      const items = await readChromeBookmarks();
      await releaseBookmarksPermission(); // read once, then drop the permission again
      startPlan(items);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không đọc được bookmark của Chrome');
    }
  }

  async function confirmImport() {
    if (!plan) return;
    setBusy(true);
    try {
      const out = executeImport(plan, mode, data.folders);
      await applyImport(out);
      toast.success(`Đã nhập ${out.added}${out.overwritten ? `, ghi đè ${out.overwritten}` : ''}${out.skipped ? `, bỏ qua ${out.skipped}` : ''}`);
      setPlan(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Nhập dữ liệu thất bại');
    } finally {
      setBusy(false);
    }
  }

  async function exportEncrypted() {
    try {
      downloadText(`private-bookmarks-backup-${stamp()}.pbm.json`, await exportEncryptedBackup());
      toast.success('Đã tải bản sao lưu mã hóa');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Xuất dữ liệu thất bại');
    }
  }

  const dupCount = plan?.duplicates.length ?? 0;

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <div>
          <h3 className="font-semibold">Xuất & sao lưu</h3>
          <p className="text-sm text-muted">Bản sao lưu mã hóa luôn được bảo vệ bằng mật khẩu chính và có thể khôi phục trên thiết bị khác.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => void exportEncrypted()}>
            <DatabaseBackup className="size-4" /> Sao lưu mã hóa (JSON)
          </Button>
          <Button variant="danger" onClick={() => setPlainPrompt(true)}>
            <ShieldAlert className="size-4" /> Xuất văn bản thường (JSON)
          </Button>
        </div>
      </Card>

      <Card className="space-y-4">
        <div>
          <h3 className="font-semibold">Nhập dữ liệu</h3>
          <p className="text-sm text-muted">Nhập tệp HTML xuất từ Chrome, tệp JSON, hoặc bookmark Chrome. Bạn sẽ thấy thống kê trước khi lưu.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => fileRef.current?.click()}>
            <FileUp className="size-4" /> Từ tệp (.json / .html)
          </Button>
          <Button onClick={() => void importFromChrome()}>
            <ChromeIcon className="size-4" /> Từ bookmark Chrome
          </Button>
          <Button onClick={() => restoreRef.current?.click()}>
            <FileDown className="size-4" /> Khôi phục bản sao lưu mã hóa
          </Button>
        </div>
        <input ref={fileRef} type="file" accept=".json,.html,.htm,application/json,text/html" hidden onChange={(e) => void onImportFile(e.target.files?.[0])} />
        <input
          ref={restoreRef}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            try {
              setRestoreText(await readFile(f));
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Không đọc được tệp');
            }
          }}
        />
        <ErrorNote>{error}</ErrorNote>
        <p className="text-xs text-muted">Bookmark riêng tư không bao giờ được ghi ngược vào bookmark của Chrome.</p>
      </Card>

      <Dialog
        open={plan !== null}
        onClose={() => setPlan(null)}
        title="Xem trước khi nhập"
        footer={
          <>
            <Button variant="ghost" onClick={() => setPlan(null)}>
              Hủy
            </Button>
            <Button variant="primary" loading={busy} disabled={!plan || (plan.fresh.length === 0 && (mode === 'skip' || dupCount === 0))} onClick={() => void confirmImport()}>
              Nhập
            </Button>
          </>
        }
      >
        {plan && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Tìm thấy" value={plan.total} />
              <Stat label="Mới" value={plan.fresh.length} tone="text-success" />
              <Stat label="Trùng" value={dupCount} tone={dupCount ? 'text-warning' : ''} />
              <Stat label="Không hợp lệ" value={plan.invalid.length} tone={plan.invalid.length ? 'text-danger' : ''} />
            </div>
            {plan.repeatedInFile > 0 && <p className="text-xs text-muted">{plan.repeatedInFile} URL lặp trong tệp đã được gộp.</p>}
            {plan.newFolders.length > 0 && <p className="text-xs text-muted">Sẽ tạo {plan.newFolders.length} thư mục mới.</p>}
            {plan.invalid.length > 0 && <p className="text-xs text-muted">Các mục không hợp lệ (URL không an toàn hoặc sai định dạng, ví dụ javascript:) sẽ bị bỏ qua.</p>}
            {dupCount > 0 && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted" htmlFor="dupmode">
                  Khi URL đã tồn tại
                </label>
                <Select id="dupmode" value={mode} onChange={(e) => setMode(e.target.value as DuplicateMode)}>
                  <option value="skip">Bỏ qua (giữ bookmark hiện có)</option>
                  <option value="overwrite">Ghi đè tiêu đề / thư mục từ dữ liệu nhập</option>
                </Select>
              </div>
            )}
          </>
        )}
      </Dialog>

      <PasswordPrompt
        open={plainPrompt}
        danger
        title="Xuất không mã hóa"
        description={
          <>
            Tệp sẽ chứa <strong className="text-fg">toàn bộ URL của bạn dưới dạng văn bản đọc được</strong>. Ai có tệp này đều đọc được. Hãy cất giữ cẩn thận và xóa khi dùng xong.
          </>
        }
        typedConfirmation="EXPORT"
        confirmLabel="Xuất văn bản thường"
        onSubmit={async (pw) => {
          await verifyPassword(pw);
          downloadText(`private-bookmarks-PLAINTEXT-${stamp()}.json`, exportPlaintext(data));
          toast.success('Đã tải tệp văn bản thường – hãy giữ an toàn');
        }}
        onClose={() => setPlainPrompt(false)}
      />

      <PasswordPrompt
        open={restoreText !== null}
        danger
        title="Khôi phục bản sao lưu"
        description={
          <>
            Thao tác này <strong className="text-fg">thay thế toàn bộ dữ liệu hiện tại</strong> bằng bản sao lưu. Nhập mật khẩu chính lúc tạo bản sao lưu (nó sẽ trở thành mật khẩu chính của bạn).
          </>
        }
        label="Mật khẩu chính của bản sao lưu"
        confirmLabel="Thay thế & khôi phục"
        onSubmit={async (pw) => {
          if (!restoreText) return;
          await restoreBackup(restoreText, pw);
          await afterRestore();
          toast.success('Đã khôi phục bản sao lưu');
        }}
        onClose={() => setRestoreText(null)}
      />
    </div>
  );
}
