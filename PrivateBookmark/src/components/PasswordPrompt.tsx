import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Dialog } from './Dialog';
import { Button, ErrorNote, Field, Input } from './ui';

interface Props {
  open: boolean;
  title: string;
  description?: ReactNode;
  label?: string;
  confirmLabel?: string;
  danger?: boolean;
  /** Extra phrase the user must type exactly (e.g. "ERASE"). */
  typedConfirmation?: string;
  onSubmit: (password: string) => Promise<void>;
  onClose: () => void;
}

/** Re-asks for the master password before sensitive actions. */
export function PasswordPrompt({ open, title, description, label = 'Mật khẩu chính', confirmLabel = 'Xác nhận', danger, typedConfirmation, onSubmit, onClose }: Props) {
  const [pw, setPw] = useState('');
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setPw('');
      setTyped('');
      setError(null);
      setBusy(false);
    }
  }, [open]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await onSubmit(pw);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Thất bại');
    } finally {
      setBusy(false);
    }
  }

  const ready = pw.length > 0 && (!typedConfirmation || typed === typedConfirmation);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Hủy
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} loading={busy} disabled={!ready} onClick={(e) => void submit(e as unknown as FormEvent)}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        {description && <div className="text-sm text-muted">{description}</div>}
        <Field label={label}>
          <Input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        </Field>
        {typedConfirmation && (
          <Field label={`Gõ ${typedConfirmation} để xác nhận`}>
            <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          </Field>
        )}
        <ErrorNote>{error}</ErrorNote>
        <button type="submit" className="hidden" />
      </form>
    </Dialog>
  );
}
