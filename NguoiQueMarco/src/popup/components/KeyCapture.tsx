import { useEffect, useState } from 'react';
import { eventToHotkey, formatCode, formatHotkey, isModifierCode, isSupportedCode } from '../../shared/keys';
import { t } from '../../shared/i18n';

interface Props {
  value: string;
  onChange(v: string): void;
  /** 'code' = một phím (cài đặt phím), 'hotkey' = có thể kèm Ctrl/Alt/Shift. */
  mode: 'code' | 'hotkey';
  /** Trả về thông báo lỗi để từ chối giá trị vừa ghi nhận. */
  validate?(v: string): string | null;
  compact?: boolean;
}

/** Nút "Ghi nhận phím": bấm rồi nhấn phím muốn dùng. Esc để hủy. */
export function KeyCapture({ value, onChange, mode, validate, compact }: Props) {
  const [listening, setListening] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!listening) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') { setListening(false); setErr(null); return; }
      if (isModifierCode(e.code) && mode === 'hotkey') return; // chờ phím chính
      const v = mode === 'hotkey' ? eventToHotkey(e) : e.code;
      if (!v) return;
      const base = v.split('+').pop() as string;
      if (!isSupportedCode(base)) { setErr(t('keys.unsupported', { key: base })); return; }
      const bad = validate?.(v) ?? null;
      if (bad) { setErr(bad); return; }
      setErr(null);
      setListening(false);
      onChange(v);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [listening, mode, onChange, validate]);

  return (
    <div>
      <button
        type="button"
        title={t('keys.capture')}
        onClick={() => { setErr(null); setListening((l) => !l); }}
        className={`btn w-full ${compact ? '!px-1' : ''} ${listening ? 'btn-gold animate-pulse' : 'btn-ghost'}`}
      >
        {listening ? t('keys.press') : mode === 'hotkey' ? formatHotkey(value) : formatCode(value)}
      </button>
      {err && <div className="mt-1 text-[10px] text-hot">{err}</div>}
    </div>
  );
}
