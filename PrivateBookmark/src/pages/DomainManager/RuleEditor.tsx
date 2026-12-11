import { ArrowRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { useToast } from '@/components/Toast';
import { Button, ErrorNote, Field, Input, Switch } from '@/components/ui';
import { useVault } from '@/hooks/useVault';
import { affectedBookmarks, buildRule } from '@/services/domain.service';
import type { DomainRule } from '@/types';
import { applyDomainRule } from '@/utils/url';

interface Props {
  open: boolean;
  rule: DomainRule | null;
  /** Pre-filled source when creating from a domain row. */
  presetSource?: string;
  onClose: () => void;
}

export function RuleEditorDialog({ open, rule, presetSource, onClose }: Props) {
  const { data, saveRule } = useVault();
  const toast = useToast();
  const [source, setSource] = useState('');
  const [target, setTarget] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [sample, setSample] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSource(rule?.sourceDomain ?? presetSource ?? '');
    setTarget(rule?.targetDomain ?? '');
    setEnabled(rule?.enabled ?? true);
    setSample('');
    setError(null);
  }, [open, rule, presetSource]);

  // Live validation + preview. Uses the real builder so the preview always matches what will be saved.
  const { draft, problem } = useMemo(() => {
    if (!source.trim() || !target.trim()) return { draft: null, problem: null };
    try {
      return { draft: buildRule({ sourceDomain: source, targetDomain: target, enabled }, data.rules, rule?.id), problem: null };
    } catch (e) {
      return { draft: null, problem: e instanceof Error ? e.message : 'Quy tắc không hợp lệ' };
    }
  }, [source, target, enabled, data.rules, rule?.id]);

  const affected = draft ? affectedBookmarks(data.bookmarks, draft) : [];
  const sampleResult = draft && sample.trim() ? applyDomainRule(sample.trim(), draft) : null;

  async function save() {
    setError(null);
    try {
      await saveRule({ sourceDomain: source, targetDomain: target, enabled }, rule?.id);
      toast.success(rule ? 'Đã cập nhật quy tắc' : 'Đã tạo quy tắc');
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể lưu quy tắc');
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={rule ? 'Sửa quy tắc domain' : 'Quy tắc domain mới'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Hủy
          </Button>
          <Button variant="primary" disabled={!draft} onClick={() => void save()}>
            Lưu quy tắc
          </Button>
        </>
      }
    >
      <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
        <Field label="Domain cũ" hint="Đúng tên miền, ví dụ web.vn">
          <Input value={source} onChange={(e) => setSource(e.target.value)} placeholder="web.vn" autoCapitalize="off" spellCheck={false} />
        </Field>
        <ArrowRight className="mb-2.5 hidden size-4 text-muted sm:block" />
        <Field label="Domain mới" hint="Ví dụ web.com hoặc https://web.com">
          <Input value={target} onChange={(e) => setTarget(e.target.value)} placeholder="web.com" autoCapitalize="off" spellCheck={false} />
        </Field>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-line bg-bg px-3 py-2">
        <div>
          <div className="text-sm font-medium">Bật</div>
          <div className="text-xs text-muted">Bookmark khớp sẽ mở bằng domain mới.</div>
        </div>
        <Switch checked={enabled} onChange={setEnabled} label="Bật quy tắc" />
      </div>

      <ErrorNote>{problem ?? error}</ErrorNote>

      {draft && (
        <div className="space-y-3 rounded-xl border border-line bg-bg p-3">
          <div className="text-sm">
            Sẽ ảnh hưởng <span className="font-medium">{affected.length}</span> bookmark thuộc <code>{draft.sourceDomain}</code>.
          </div>
          <Field label="Thử một URL">
            <Input value={sample} onChange={(e) => setSample(e.target.value)} placeholder={`https://${draft.sourceDomain}/article/123?page=2#top`} spellCheck={false} />
          </Field>
          {sample.trim() && (
            <div className="rounded-lg bg-surface-2 p-2 font-mono text-xs break-all">
              {sampleResult ? <span className="text-success">{sampleResult}</span> : <span className="text-muted">Quy tắc không áp dụng – URL sẽ mở nguyên gốc.</span>}
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
}
