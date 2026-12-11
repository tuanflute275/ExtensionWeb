import { BookmarkCheck, Check, Copy, Download, KeyRound, Lock, ShieldCheck, TriangleAlert } from 'lucide-react';
import { useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { PasswordPrompt } from '@/components/PasswordPrompt';
import { Button, Card, ErrorNote, Field, Input, Spinner } from '@/components/ui';
import { restoreBackup } from '@/services/import-export.service';
import { useVault } from '@/hooks/useVault';
import { openDashboard } from '@/services/chrome.service';
import { checkPasswordStrength } from '@/utils/validation';
import { downloadText } from '@/utils/misc';
import { cn } from '@/utils/misc';

function Brand({ compact }: { compact?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-fg shadow-lg shadow-primary/30">
        <BookmarkCheck className="size-7" />
      </div>
      <div>
        <h1 className={cn('font-semibold tracking-tight', compact ? 'text-lg' : 'text-2xl')}>Private Bookmark</h1>
        <p className="text-sm text-muted">Kho liên kết riêng tư, mã hóa, chỉ lưu cục bộ</p>
      </div>
    </div>
  );
}

function Shell({ compact, children }: { compact?: boolean; children: ReactNode }) {
  return (
    <div className={cn('flex items-center justify-center', compact ? 'h-full p-5' : 'min-h-full p-6')}>
      <div className="anim-fade w-full max-w-md space-y-6">
        <Brand compact={compact} />
        {children}
      </div>
    </div>
  );
}

function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : 'Đã xảy ra lỗi';
}

function StrengthBar({ password }: { password: string }) {
  if (!password) return null;
  const s = checkPasswordStrength(password);
  return (
    <div className="space-y-1">
      <div className="flex gap-1">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className={cn('h-1 flex-1 rounded-full', i < s.score ? (s.score >= 4 ? 'bg-success' : 'bg-warning') : 'bg-line')} />
        ))}
      </div>
      <p className={cn('text-xs', s.ok ? 'text-muted' : 'text-danger')}>{s.message}</p>
    </div>
  );
}

/* ---------------------------- first run ---------------------------- */

function Welcome({ onStart }: { onStart: () => void }) {
  const { afterRestore } = useVault();
  const fileRef = useRef<HTMLInputElement>(null);
  const [backup, setBackup] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  return (
    <Shell>
      <Card className="space-y-4">
        <ul className="space-y-3 text-sm">
          {[
            [ShieldCheck, 'Mã hóa AES-256-GCM. Mọi dữ liệu được mã hóa trước khi ghi xuống ổ đĩa.'],
            [Lock, 'Được bảo vệ bằng mật khẩu chính, không bao giờ được lưu ở bất kỳ đâu.'],
            [KeyRound, 'Quy tắc domain thông minh giúp liên kết vẫn dùng được khi website đổi domain.'],
          ].map(([Icon, text], i) => {
            const I = Icon as typeof Lock;
            return (
              <li key={i} className="flex gap-3">
                <I className="mt-0.5 size-4 shrink-0 text-primary" />
                <span className="text-muted">{text as string}</span>
              </li>
            );
          })}
        </ul>
        <Button variant="primary" className="w-full" onClick={onStart}>
          Tạo kho của bạn
        </Button>
        <Button className="w-full" onClick={() => fileRef.current?.click()}>
          Khôi phục từ bản sao lưu mã hóa
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            setFileError(null);
            if (f.size > 50 * 1024 * 1024) return setFileError('Tệp quá lớn');
            setBackup(await f.text());
          }}
        />
        <ErrorNote>{fileError}</ErrorNote>
      </Card>
      <PasswordPrompt
        open={backup !== null}
        title="Khôi phục bản sao lưu"
        description="Nhập mật khẩu chính lúc tạo bản sao lưu."
        label="Mật khẩu chính của bản sao lưu"
        confirmLabel="Khôi phục"
        onSubmit={async (pw) => {
          if (!backup) return;
          await restoreBackup(backup, pw);
          await afterRestore();
        }}
        onClose={() => setBackup(null)}
      />
    </Shell>
  );
}

function SetupPassword({ onBack }: { onBack: () => void }) {
  const { setup } = useVault();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (pw !== pw2) return setError('Mật khẩu không khớp');
    setBusy(true);
    try {
      await setup(pw);
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  }

  return (
    <Shell>
      <Card>
        <form onSubmit={submit} className="space-y-4">
          <h2 className="text-lg font-semibold">Đặt mật khẩu chính</h2>
          <div className="flex gap-2 rounded-xl border border-warning/30 bg-warning/10 p-3 text-xs text-warning">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            <span>Không có email “quên mật khẩu”. Nếu mất cả mật khẩu lẫn khóa khôi phục, không ai có thể khôi phục dữ liệu của bạn.</span>
          </div>
          <Field label="Mật khẩu chính">
            <Input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} required />
          </Field>
          <StrengthBar password={pw} />
          <Field label="Xác nhận mật khẩu">
            <Input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} required />
          </Field>
          <ErrorNote>{error}</ErrorNote>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onBack} disabled={busy}>
              Quay lại
            </Button>
            <Button type="submit" variant="primary" className="flex-1" loading={busy} disabled={!checkPasswordStrength(pw).ok || pw !== pw2}>
              Tạo kho
            </Button>
          </div>
        </form>
      </Card>
    </Shell>
  );
}

/** Shown once after setup / password change / recovery-key regeneration. */
export function RecoveryKeyScreen({ compact }: { compact?: boolean }) {
  const { pendingRecoveryKey, ackRecoveryKey } = useVault();
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  if (!pendingRecoveryKey) return null;

  return (
    <Shell compact={compact}>
      <Card className="space-y-4">
        <h2 className="text-lg font-semibold">Lưu khóa khôi phục</h2>
        <p className="text-sm text-muted">
          Đây là cách <strong className="text-fg">duy nhất</strong> để lấy lại quyền truy cập nếu bạn quên mật khẩu chính. Khóa chỉ hiển thị một lần và không được lưu ở dạng đọc được.
          Hãy cất ngoại tuyến (trình quản lý mật khẩu, bản in) và không chia sẻ cho ai.
        </p>
        <div className="select-all rounded-xl border border-line bg-bg p-4 text-center font-mono text-base tracking-wider break-all">{pendingRecoveryKey}</div>
        <div className="flex gap-2">
          <Button
            className="flex-1"
            onClick={async () => {
              await navigator.clipboard.writeText(pendingRecoveryKey);
              setCopied(true);
            }}
          >
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? 'Đã sao chép' : 'Sao chép'}
          </Button>
          <Button
            className="flex-1"
            onClick={() =>
              downloadText('private-bookmark-recovery-key.txt', `Khóa khôi phục Private Bookmark\n\n${pendingRecoveryKey}\n\nHãy giữ tệp này ngoại tuyến và bí mật.\n`, 'text/plain')
            }
          >
            <Download className="size-4" /> Tải xuống
          </Button>
        </div>
        <label className="flex cursor-pointer items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
          <span>Tôi đã cất khóa khôi phục ở nơi an toàn.</span>
        </label>
        <Button variant="primary" className="w-full" disabled={!saved} onClick={ackRecoveryKey}>
          Tiếp tục
        </Button>
      </Card>
    </Shell>
  );
}

/* ---------------------------- login ---------------------------- */

function Login({ compact }: { compact?: boolean }) {
  const { unlock, unlockWithRecovery } = useVault();
  const [mode, setMode] = useState<'password' | 'recovery'>('password');
  const [pw, setPw] = useState('');
  const [rk, setRk] = useState('');
  const [newPw, setNewPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'password') await unlock(pw);
      else await unlockWithRecovery(rk, newPw);
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  }

  return (
    <Shell compact={compact}>
      <Card>
        <form onSubmit={submit} className="space-y-4">
          {mode === 'password' ? (
            <Field label="Mật khẩu chính">
              <Input type="password" autoFocus autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required />
            </Field>
          ) : (
            <>
              <h2 className="font-semibold">Đặt lại bằng khóa khôi phục</h2>
              <Field label="Khóa khôi phục">
                <Input autoFocus autoComplete="off" spellCheck={false} placeholder="XXXX-XXXX-XXXX-…" value={rk} onChange={(e) => setRk(e.target.value)} required />
              </Field>
              <Field label="Mật khẩu chính mới">
                <Input type="password" autoComplete="new-password" value={newPw} onChange={(e) => setNewPw(e.target.value)} required />
              </Field>
              <StrengthBar password={newPw} />
            </>
          )}
          <ErrorNote>{error}</ErrorNote>
          <Button type="submit" variant="primary" className="w-full" loading={busy}>
            <Lock className="size-4" /> {mode === 'password' ? 'Mở khóa' : 'Đặt lại mật khẩu & mở khóa'}
          </Button>
          <button
            type="button"
            className="w-full cursor-pointer text-center text-xs text-muted hover:text-fg"
            onClick={() => {
              setMode(mode === 'password' ? 'recovery' : 'password');
              setError(null);
            }}
          >
            {mode === 'password' ? 'Quên mật khẩu? Dùng khóa khôi phục' : 'Quay lại đăng nhập bằng mật khẩu'}
          </button>
        </form>
      </Card>
    </Shell>
  );
}

/* ---------------------------- gate ---------------------------- */

export function AuthGate({ compact, children }: { compact?: boolean; children: ReactNode }) {
  const { status, pendingRecoveryKey } = useVault();
  const [step, setStep] = useState<'welcome' | 'setup'>('welcome');

  if (status === 'loading') return <Spinner />;

  if (status === 'uninitialized') {
    if (compact) {
      return (
        <Shell compact>
          <Card className="space-y-3 text-center">
            <p className="text-sm text-muted">Hãy tạo mật khẩu chính và khóa khôi phục trong dashboard đầy đủ.</p>
            <Button variant="primary" className="w-full" onClick={() => void openDashboard()}>
              Mở dashboard để thiết lập
            </Button>
          </Card>
        </Shell>
      );
    }
    return step === 'welcome' ? <Welcome onStart={() => setStep('setup')} /> : <SetupPassword onBack={() => setStep('welcome')} />;
  }

  if (status === 'locked') return <Login compact={compact} />;
  if (pendingRecoveryKey) return <RecoveryKeyScreen compact={compact} />;
  return <>{children}</>;
}
