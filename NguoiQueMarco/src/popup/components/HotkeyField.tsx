import { t } from '../../shared/i18n';
import { KeyMappingManager, type HotkeyOwner } from '../../shared/KeyMappingManager';
import { useApp } from '../store';
import { KeyCapture } from './KeyCapture';

interface Props {
  value: string;
  owner: HotkeyOwner;
  onChange(v: string): void;
  compact?: boolean;
}

/** Ô gán phím tắt: bấm rồi nhấn phím; từ chối phím trùng, phím game, phím trình duyệt. */
export function HotkeyField({ value, owner, onChange, compact }: Props) {
  const { data } = useApp();
  const validate = (v: string): string | null => {
    const p = KeyMappingManager.hotkeyProblem(v, owner, data.settings, data.combos, data.keyMap);
    return p === 'dup' ? t('set.hkDup') : p === 'game' ? t('set.hkGame') : p === 'reserved' ? t('set.hkReserved') : null;
  };
  return (
    <div className="flex items-start gap-1">
      <div className={compact ? 'w-28' : 'w-36'}>
        <KeyCapture compact mode="hotkey" value={value} validate={validate} onChange={onChange} />
      </div>
      {value && owner.kind === 'combo' && (
        <button className="btn btn-ghost !px-1.5" title={t('lib.clearHotkey')} onClick={() => onChange('')}>✕</button>
      )}
    </div>
  );
}
