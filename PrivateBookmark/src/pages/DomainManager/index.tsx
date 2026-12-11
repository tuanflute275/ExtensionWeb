import { ArrowRight, Eye, History, Pencil, Plus, Trash2, Undo2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ConfirmDialog, Dialog } from '@/components/Dialog';
import { useToast } from '@/components/Toast';
import { Badge, Button, Card, EmptyState, IconButton, Switch } from '@/components/ui';
import { useVault } from '@/hooks/useVault';
import { affectedBookmarks, previewMigration } from '@/services/domain.service';
import { domainCounts } from '@/services/bookmark.service';
import type { DomainRule } from '@/types';
import { formatDateTime } from '@/utils/misc';
import { RuleEditorDialog } from './RuleEditor';

export function DomainManagerPage() {
  const { data, setRuleEnabled, deleteRule, migrate, rollback } = useVault();
  const toast = useToast();
  const [editor, setEditor] = useState<{ rule: DomainRule | null; preset?: string } | null>(null);
  const [applying, setApplying] = useState<DomainRule | null>(null);
  const [skip, setSkip] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState<DomainRule | null>(null);
  const [rolling, setRolling] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const domains = useMemo(() => domainCounts(data.bookmarks), [data.bookmarks]);
  const ruleBySource = useMemo(() => new Map(data.rules.map((r) => [r.sourceDomain, r])), [data.rules]);
  const history = useMemo(() => [...data.history].sort((a, b) => b.createdAt - a.createdAt), [data.history]);
  const preview = useMemo(() => (applying ? previewMigration(data.bookmarks, applying) : []), [applying, data.bookmarks]);
  const rollingEntry = data.history.find((h) => h.id === rolling);

  function openApply(rule: DomainRule) {
    setSkip(new Set());
    setApplying(rule);
  }

  async function runMigration() {
    if (!applying) return;
    const ids = preview.map((p) => p.bookmarkId).filter((id) => !skip.has(id));
    setBusy(true);
    try {
      const n = await migrate(applying.id, { kind: 'selected', ids });
      toast.success(`Đã cập nhật ${n} bookmark. Bạn có thể hoàn tác trong lịch sử.`);
      setApplying(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Chuyển đổi thất bại');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Quản lý domain</h1>
          <p className="max-w-2xl text-sm text-muted">
            Khi website đổi sang domain mới, hãy thêm một quy tắc. Quy tắc đang bật sẽ tự chuyển hướng khi bạn bấm vào bookmark; bạn cũng có thể ghi đè URL đã lưu hàng loạt và hoàn tác sau. Đường dẫn, query và hash luôn được giữ nguyên.
          </p>
        </div>
        <Button variant="primary" onClick={() => setEditor({ rule: null })}>
          <Plus className="size-4" /> Quy tắc mới
        </Button>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Quy tắc</h2>
        {data.rules.length === 0 ? (
          <EmptyState icon={<ArrowRight className="size-5" />} title="Chưa có quy tắc domain" hint="Tạo quy tắc như web.vn → web.com. Không có gì thay đổi cho đến khi có quy tắc và được bật." />
        ) : (
          <div className="space-y-2">
            {data.rules.map((r) => {
              const n = affectedBookmarks(data.bookmarks, r).length;
              return (
                <Card key={r.id} className="anim-fade flex flex-wrap items-center gap-3 !p-3">
                  <Switch checked={r.enabled} onChange={(v) => void setRuleEnabled(r.id, v)} label={`Bật quy tắc ${r.sourceDomain}`} />
                  <div className="flex min-w-0 flex-1 items-center gap-2 font-mono text-sm">
                    <span className="truncate">{r.sourceDomain}</span>
                    <ArrowRight className="size-4 shrink-0 text-primary" />
                    <span className="truncate">{r.targetDomain}</span>
                  </div>
                  <Badge tone={n ? 'primary' : 'muted'}>{n} bị ảnh hưởng</Badge>
                  {!r.enabled && <Badge tone="warning">Đang tắt</Badge>}
                  <Button size="sm" disabled={n === 0} onClick={() => openApply(r)}>
                    <Eye className="size-3.5" /> Xem trước & áp dụng
                  </Button>
                  <IconButton label="Sửa quy tắc" onClick={() => setEditor({ rule: r })}>
                    <Pencil className="size-4" />
                  </IconButton>
                  <IconButton label="Xóa quy tắc" className="hover:text-danger" onClick={() => setDeleting(r)}>
                    <Trash2 className="size-4" />
                  </IconButton>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Domain trong kho của bạn</h2>
        {domains.length === 0 ? (
          <p className="text-sm text-muted">Chưa có bookmark nào.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {domains.map((d) => {
              const rule = ruleBySource.get(d.domain);
              return (
                <div key={d.domain} className="flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{d.domain}</div>
                    <div className="text-xs text-muted">
                      {d.count} bookmark
                    </div>
                  </div>
                  {rule ? (
                    <Badge tone={rule.enabled ? 'success' : 'warning'}>→ {rule.targetDomain}</Badge>
                  ) : (
                    <Button size="sm" variant="ghost" onClick={() => setEditor({ rule: null, preset: d.domain })}>
                      Thêm quy tắc
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <History className="size-4 text-muted" /> Lịch sử thay đổi
        </h2>
        {history.length === 0 ? (
          <p className="text-sm text-muted">Các thay đổi hàng loạt sẽ hiện ở đây và có thể hoàn tác.</p>
        ) : (
          <div className="space-y-2">
            {history.map((h) => (
              <div key={h.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2">
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-sm">
                    {h.sourceDomain} → {h.targetDomain}
                  </div>
                  <div className="text-xs text-muted">
                    {h.changes.length} bookmark · {formatDateTime(h.createdAt)}
                  </div>
                </div>
                {h.rolledBackAt ? (
                  <Badge>Đã hoàn tác {formatDateTime(h.rolledBackAt)}</Badge>
                ) : (
                  <Button size="sm" onClick={() => setRolling(h.id)}>
                    <Undo2 className="size-3.5" /> Hoàn tác
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <RuleEditorDialog open={editor !== null} rule={editor?.rule ?? null} presetSource={editor?.preset} onClose={() => setEditor(null)} />

      <Dialog
        open={applying !== null}
        wide
        onClose={() => setApplying(null)}
        title={`Áp dụng ${applying?.sourceDomain ?? ''} → ${applying?.targetDomain ?? ''}`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setApplying(null)}>
              Hủy
            </Button>
            <Button variant="primary" loading={busy} disabled={preview.length - skip.size === 0} onClick={() => void runMigration()}>
              Cập nhật {preview.length - skip.size} bookmark
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">Xem từng thay đổi. Bỏ chọn bookmark nào bạn muốn giữ nguyên. Toàn bộ thao tác có thể hoàn tác từ lịch sử.</p>
        <div className="max-h-[50vh] space-y-2 overflow-y-auto">
          {preview.map((p) => (
            <label key={p.bookmarkId} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-bg p-3">
              <input
                type="checkbox"
                className="mt-1"
                checked={!skip.has(p.bookmarkId)}
                onChange={(e) =>
                  setSkip((s) => {
                    const n = new Set(s);
                    if (e.target.checked) n.delete(p.bookmarkId);
                    else n.add(p.bookmarkId);
                    return n;
                  })
                }
              />
              <div className="min-w-0 flex-1 space-y-0.5 text-xs">
                <div className="truncate text-sm font-medium">{p.title}</div>
                <div className="font-mono break-all text-muted line-through">{p.before}</div>
                <div className="font-mono break-all text-success">{p.after}</div>
              </div>
            </label>
          ))}
        </div>
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        danger
        title="Xóa quy tắc?"
        message="Bookmark đã chuyển đổi giữ URL mới (dùng lịch sử để hoàn tác). Khi bấm sẽ không còn tự chuyển hướng."
        confirmLabel="Xóa quy tắc"
        onConfirm={async () => {
          if (deleting) await deleteRule(deleting.id);
        }}
        onClose={() => setDeleting(null)}
      />

      <ConfirmDialog
        open={rolling !== null}
        title="Hoàn tác thay đổi này?"
        message={
          <>
            Khôi phục URL trước đó của {rollingEntry?.changes.length} bookmark. Bookmark bạn đã sửa sau đó sẽ được giữ nguyên.
          </>
        }
        confirmLabel="Hoàn tác"
        onConfirm={async () => {
          if (!rolling) return;
          const r = await rollback(rolling);
          toast.success(`Đã khôi phục ${r.restored}${r.skipped ? `, bỏ qua ${r.skipped} bookmark đã sửa sau đó` : ''}`);
        }}
        onClose={() => setRolling(null)}
      />
    </div>
  );
}
