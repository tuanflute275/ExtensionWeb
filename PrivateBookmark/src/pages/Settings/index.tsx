import { KeyRound, Lock, LogOut, Palette, ShieldCheck, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Dialog } from '@/components/Dialog';
import { PasswordPrompt } from '@/components/PasswordPrompt';
import { useToast } from '@/components/Toast';
import { Button, Card, ErrorNote, Field, Input, Select, Switch } from '@/components/ui';
import { useSettings } from '@/hooks/useSettings';
import { useVault } from '@/hooks/useVault';
import { eraseAllData, hasRecoveryKey } from '@/services/auth.service';
import { formatDateTime } from '@/utils/misc';
import { checkPasswordStrength } from '@/utils/validation';
import { ImportExport } from './ImportExport';

function Row({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <div className="text-sm font-medium">{title}</div>
        {hint && <div className="text-xs text-muted">{hint}</div>}
      </div>
      {children}
    </div>
  );
}

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <span className="text-muted">{icon}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function ChangePasswordDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { changePassword } = useVault();
  const toast = useToast();
  const [oldPw, setOld] = useState('');
  const [newPw, setNew] = useState('');
  const [newPw2, setNew2] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (newPw !== newPw2) return setError('Mật khẩu mới không khớp');
    setBusy(true);
    try {
      await changePassword(oldPw, newPw);
      toast.success('Đã đổi mật khẩu – hãy lưu khóa khôi phục mới');
      setOld('');
      setNew('');
      setNew2('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Thất bại');
    } finally {
      setBusy(false);
    }
  }

  const s = checkPasswordStrength(newPw);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Đổi mật khẩu chính"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Hủy
          </Button>
          <Button variant="primary" loading={busy} disabled={!oldPw || !s.ok || newPw !== newPw2} onClick={(e) => void submit(e as unknown as FormEvent)}>
            Đổi mật khẩu
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-muted">Toàn bộ dữ liệu được giải mã bằng khóa hiện tại và mã hóa lại bằng khóa hoàn toàn mới. Khóa khôi phục cũ sẽ mất tác dụng và bạn sẽ nhận khóa mới.</p>
        <Field label="Mật khẩu hiện tại">
          <Input type="password" autoComplete="current-password" value={oldPw} onChange={(e) => setOld(e.target.value)} />
        </Field>
        <Field label="Mật khẩu mới" error={newPw && !s.ok ? s.message : null} hint={newPw && s.ok ? s.message : undefined}>
          <Input type="password" autoComplete="new-password" value={newPw} onChange={(e) => setNew(e.target.value)} />
        </Field>
        <Field label="Xác nhận mật khẩu mới">
          <Input type="password" autoComplete="new-password" value={newPw2} onChange={(e) => setNew2(e.target.value)} />
        </Field>
        <ErrorNote>{error}</ErrorNote>
        <button type="submit" className="hidden" />
      </form>
    </Dialog>
  );
}

export function SettingsPage() {
  const { settings, update } = useSettings();
  const { regenerateRecovery, lock, sessionStartedAt, afterErase, skipped } = useVault();
  const toast = useToast();
  const [changePw, setChangePw] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [erase, setErase] = useState(false);
  const [hasRecovery, setHasRecovery] = useState<boolean | null>(null);

  useEffect(() => {
    void hasRecoveryKey().then(setHasRecovery);
  }, []);

  return (
    <div className="max-w-3xl space-y-8">
      <h1 className="text-xl font-semibold">Cài đặt</h1>

      <Section icon={<ShieldCheck className="size-4" />} title="Bảo mật">
        <Card className="divide-y divide-line !py-2">
          <Row title="Mật khẩu chính" hint="Mã hóa lại mọi bản ghi bằng khóa mới.">
            <Button onClick={() => setChangePw(true)}>
              <KeyRound className="size-4" /> Đổi
            </Button>
          </Row>
          <Row title="Khóa khôi phục" hint={hasRecovery ? 'Đã có khóa khôi phục. Tạo khóa mới sẽ vô hiệu khóa cũ.' : 'Chưa có khóa khôi phục.'}>
            <Button onClick={() => setRecovery(true)}>{hasRecovery ? 'Tạo khóa mới' : 'Tạo khóa khôi phục'}</Button>
          </Row>
          <Row title="Tự động khóa" hint="Khóa sau khoảng thời gian không hoạt động này. Đóng popup luôn khóa ngay.">
            <Select aria-label="Thời gian tự khóa" className="w-40" value={settings.autoLockMinutes} onChange={(e) => void update({ autoLockMinutes: Number(e.target.value) })}>
              {[1, 2, 5, 10, 15, 30, 60].map((m) => (
                <option key={m} value={m}>
                  {m} phút
                </option>
              ))}
            </Select>
          </Row>
          <Row title="Phiên hiện tại" hint={sessionStartedAt ? `Mở khóa lúc ${formatDateTime(sessionStartedAt)}` : 'Đang mở khóa'}>
            <Button onClick={lock}>
              <LogOut className="size-4" /> Khóa mọi phiên
            </Button>
          </Row>
        </Card>
        {skipped > 0 && <ErrorNote>{skipped} bản ghi không qua được kiểm tra toàn vẹn nên bị bỏ qua. Hãy khôi phục từ bản sao lưu nếu thiếu dữ liệu.</ErrorNote>}
      </Section>

      <Section icon={<Palette className="size-4" />} title="Tùy chọn">
        <Card className="divide-y divide-line !py-2">
          <Row title="Giao diện">
            <Select aria-label="Giao diện" className="w-40" value={settings.theme} onChange={(e) => void update({ theme: e.target.value as 'dark' | 'light' })}>
              <option value="dark">Tối</option>
              <option value="light">Sáng</option>
            </Select>
          </Row>
          <Row title="Khi mở liên kết" hint="Trong tab dashboard, liên kết luôn mở ở tab mới.">
            <Select aria-label="Cách mở liên kết" className="w-44" value={settings.openBehavior} onChange={(e) => void update({ openBehavior: e.target.value as 'new-tab' | 'current-tab' })}>
              <option value="new-tab">Mở ở tab mới</option>
              <option value="current-tab">Mở ở tab hiện tại</option>
            </Select>
          </Row>
          <Row title="Hiện biểu tượng website" hint="Tải favicon trực tiếp từ từng website. Tắt để không gửi bất kỳ yêu cầu nào tới các site bạn đã lưu.">
            <Switch checked={settings.showFavicons} onChange={(v) => void update({ showFavicons: v })} label="Hiện biểu tượng website" />
          </Row>
        </Card>
      </Section>

      <Section icon={<Lock className="size-4" />} title="Nhập / Xuất / Sao lưu">
        <ImportExport />
      </Section>

      <Section icon={<Trash2 className="size-4 text-danger" />} title="Vùng nguy hiểm">
        <Card className="border-danger/30">
          <Row title="Xóa toàn bộ dữ liệu" hint="Xóa kho, mọi bookmark và mọi cài đặt khỏi trình duyệt này. Không thể hoàn tác.">
            <Button variant="danger" onClick={() => setErase(true)}>
              Xóa toàn bộ
            </Button>
          </Row>
        </Card>
      </Section>

      <ChangePasswordDialog open={changePw} onClose={() => setChangePw(false)} />

      <PasswordPrompt
        open={recovery}
        title="Tạo khóa khôi phục"
        description="Khóa khôi phục cũ (nếu có) sẽ mất tác dụng. Khóa mới chỉ hiển thị một lần."
        confirmLabel="Tạo"
        onSubmit={async (pw) => {
          await regenerateRecovery(pw);
          setHasRecovery(true);
        }}
        onClose={() => setRecovery(false)}
      />

      <PasswordPrompt
        open={erase}
        danger
        title="Xóa toàn bộ dữ liệu"
        description="Mọi bookmark, thư mục, quy tắc và chính kho dữ liệu sẽ bị xóa vĩnh viễn khỏi trình duyệt này. Hãy xuất bản sao lưu trước nếu có thể cần."
        typedConfirmation="ERASE"
        confirmLabel="Xóa toàn bộ"
        onSubmit={async (pw) => {
          await eraseAllData(pw);
          await afterErase();
          toast.success('Đã xóa toàn bộ dữ liệu');
        }}
        onClose={() => setErase(false)}
      />
    </div>
  );
}
