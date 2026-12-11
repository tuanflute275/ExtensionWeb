import { z } from 'zod';
import { FIGHTER_IDS } from './fighters';
import { ACTION_IDS, CATEGORY_IDS, DEFAULT_KEYMAP, DEFAULT_SETTINGS, STEP_TYPES } from './defaults';
import { t } from './i18n';
import { isSupportedCode } from './keys';
import { parseKeyRef } from './keyref';
import { LIMITS } from './limits';
import type { ActionId, KeyBinding, KeyMap } from './types';

// Tắt JIT của Zod: nó thử gọi Function() — bị chặn và sinh lỗi CSP trên trang không cho phép eval.
z.config({ jitless: true });

export const CodeSchema = z.string().max(24).refine(isSupportedCode, { message: t('err.unsupportedKey', { key: '?' }) });
export const KeyRefSchema = z.string().max(40).refine((r) => parseKeyRef(r) !== null, { message: t('err.unsupportedKey', { key: '?' }) });

const keyCountOk = (type: string, n: number): boolean =>
  type === 'wait' || type === 'combo' ? n === 0 : type === 'chord' || type === 'simultaneous' ? n >= 2 && n <= 4 : n === 1;

export const StepSchema = z
  .object({
    id: z.string().min(1).max(64),
    type: z.enum(STEP_TYPES as [string, ...string[]]),
    keys: z.array(KeyRefSchema).max(4),
    comboId: z.string().min(1).max(64).optional(),
    holdMs: z.number().int().min(0).max(LIMITS.MAX_HOLD_MS),
    waitMs: z.number().int().min(0).max(LIMITS.MAX_WAIT_MS),
    enabled: z.boolean(),
  })
  .superRefine((s, ctx) => {
    if (!keyCountOk(s.type, s.keys.length)) ctx.addIssue({ code: 'custom', message: t('err.keyCount', { n: '?' }), path: ['keys'] });
    if (s.type === 'combo' && !s.comboId) ctx.addIssue({ code: 'custom', message: t('err.subMissing'), path: ['comboId'] });
    const needsHold = s.type === 'tap' || s.type === 'hold' || s.type === 'chord' || s.type === 'simultaneous';
    if (needsHold && s.holdMs < LIMITS.MIN_HOLD_MS) ctx.addIssue({ code: 'custom', message: `holdMs < ${LIMITS.MIN_HOLD_MS}`, path: ['holdMs'] });
  });

export const ComboSchema = z.object({
  id: z.string().max(64).default(''),
  name: z.string().trim().min(1).max(80),
  description: z.string().max(300).default(''),
  category: z.enum(CATEGORY_IDS as [string, ...string[]]).default('custom'),
  steps: z.array(StepSchema).max(LIMITS.MAX_STEPS),
  repeat: z.number().int().min(1).max(LIMITS.MAX_REPEAT).default(1),
  createdAt: z.number().default(() => Date.now()),
  updatedAt: z.number().default(() => Date.now()),
  verified: z.boolean().default(false),
  sample: z.boolean().default(false),
  hotkey: z.string().max(40).default(''),
});

export const ImportFileSchema = z.object({
  sfca: z.literal(2),
  combos: z.array(z.unknown()).max(LIMITS.MAX_COMBOS),
});

const hotkey = (d: string) => z.string().max(40).catch(d);
const num = (d: number, lo: number, hi: number) => z.number().min(lo).max(hi).catch(d);
const D = DEFAULT_SETTINGS;

export const SettingsSchema = z.object({
  speed: num(D.speed, 0.25, 3),
  extraDelayMs: num(D.extraDelayMs, 0, 500),
  holdScale: num(D.holdScale, 0.5, 2),
  jitterPct: num(D.jitterPct, 0, 30),
  autoLoop: z.boolean().catch(D.autoLoop),
  loopGapMs: num(D.loopGapMs, 0, 3000),
  maxLoopSeconds: num(D.maxLoopSeconds, 1, LIMITS.MAX_RUN_SECONDS),
  minKeyIntervalMs: num(D.minKeyIntervalMs, LIMITS.ABS_MIN_KEY_INTERVAL_MS, 200),
  hotkeys: z.object({ stop: hotkey(D.hotkeys.stop), pause: hotkey(D.hotkeys.pause) }).catch({ ...D.hotkeys }),
  selectedComboId: z.string().nullable().catch(null),
  floatingControl: z.boolean().catch(D.floatingControl),
  requireFocus: z.boolean().catch(D.requireFocus),
  floating: z
    .object({ x: z.number().nullable().catch(null), y: z.number().nullable().catch(null), collapsed: z.boolean().catch(false) })
    .catch({ ...D.floating }),
  compat: z.enum(['unknown', 'confirmed', 'rejected']).catch('unknown'),
  fighter: z.enum(FIGHTER_IDS).catch('fire'),
});

const bindingSchema = (a: ActionId) =>
  z.object({ primary: CodeSchema, alt: z.array(CodeSchema).max(4) }).catch({ primary: DEFAULT_KEYMAP[a].primary, alt: [...DEFAULT_KEYMAP[a].alt] });

export function parseKeyMap(raw: unknown): KeyMap {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return Object.fromEntries(
    ACTION_IDS.map((a) => [a, bindingSchema(a).parse(src[a]) as KeyBinding]),
  ) as KeyMap;
}

export const StatsSchema = z.object({
  totalRuns: z.number().catch(0),
  completed: z.number().catch(0),
  stopped: z.number().catch(0),
  errors: z.number().catch(0),
  totalMs: z.number().catch(0),
  lastComboId: z.string().nullable().catch(null),
  lastRunAt: z.number().nullable().catch(null),
});
