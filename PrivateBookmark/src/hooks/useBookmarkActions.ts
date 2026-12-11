import { useCallback } from 'react';
import { useToast } from '@/components/Toast';
import { checkLink } from '@/services/link-check.service';
import { openMany, openUrl } from '@/services/chrome.service';
import { applyDomainRule } from '@/utils/url';
import { findRule, resolveUrl } from '@/services/domain.service';
import type { Bookmark } from '@/types';
import { useSettings } from './useSettings';
import { useVault } from './useVault';

/** Opening, "try alternate URL" and reachability checks, shared by every screen. */
export function useBookmarkActions() {
  const { data, setBookmarks } = useVault();
  const { settings } = useSettings();
  const toast = useToast();
  const rules = data.rules;

  const open = useCallback(
    async (b: Bookmark, forceNew = false) => {
      try {
        // Smart redirect: only an enabled rule can change the URL.
        await openUrl(resolveUrl(b, rules), settings.openBehavior, forceNew);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'Không thể mở liên kết này');
      }
    },
    [rules, settings.openBehavior, toast],
  );

  const openAll = useCallback(
    async (list: Bookmark[]) => {
      if (list.length > 20 && !window.confirm(`Mở cùng lúc ${list.length} tab?`)) return;
      const n = await openMany(list.map((b) => resolveUrl(b, rules)), settings.openBehavior);
      toast.success(`Đã mở ${n} bookmark`);
    },
    [rules, settings.openBehavior, toast],
  );

  /** Opens the URL a matching rule WOULD produce, even if that rule is currently disabled. */
  const tryAlternate = useCallback(
    async (b: Bookmark) => {
      const rule = findRule(b.currentUrl, rules, true);
      const alt = rule && applyDomainRule(b.currentUrl, rule);
      if (!alt) return toast.error('Không có quy tắc domain nào khớp bookmark này');
      await openUrl(alt, settings.openBehavior, true);
    },
    [rules, settings.openBehavior, toast],
  );

  const check = useCallback(
    async (b: Bookmark) => {
      try {
        const res = await checkLink(resolveUrl(b, rules));
        if (res.status === 'responded') {
          toast.success(res.message);
          if (b.needsCheck) await setBookmarks([b.id], { needsCheck: false });
        } else {
          toast.error(res.message);
          await setBookmarks([b.id], { needsCheck: true });
        }
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'Kiểm tra thất bại');
      }
    },
    [rules, setBookmarks, toast],
  );

  return { open, openAll, tryAlternate, check };
}
