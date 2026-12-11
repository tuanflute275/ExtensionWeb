import { t } from './i18n';
import type { Combo, ComboStep } from './types';

/** Giới hạn nối combo: tối đa số tầng lồng nhau và tổng số lần nhấn/chờ sau khi mở rộng. */
export const MAX_CHAIN_DEPTH = 4;
export const MAX_EXPANDED_OPS = 3000;

/** Từ combo `fromId`, có đường nối nào dẫn tới `targetId` không (phát hiện vòng tròn). */
export function reaches(fromId: string, targetId: string, library: Combo[], seen = new Set<string>()): boolean {
  if (fromId === targetId) return true;
  if (seen.has(fromId)) return false;
  seen.add(fromId);
  const c = library.find((x) => x.id === fromId);
  if (!c) return false;
  return c.steps.some((s) => s.enabled && s.type === 'combo' && !!s.comboId && reaches(s.comboId, targetId, library, seen));
}

/** Thông báo lỗi nếu bước "Chạy combo khác" không hợp lệ (thiếu combo hoặc nối vòng), ngược lại null. */
export function subComboProblem(step: ComboStep, host: Combo, library: Combo[]): string | null {
  if (!step.comboId || !library.some((c) => c.id === step.comboId)) return t('err.subMissing');
  if (reaches(step.comboId, host.id, library)) return t('err.cycle');
  return null;
}
