import { applyFighter, fighterSeedCombos } from './fighters';
import { LIMITS } from './limits';
import type { ActionId, Combo, ComboCategory, ComboStep, KeyMap, KeyRef, Settings, StepType, StoreData } from './types';

export const ACTION_IDS: ActionId[] = [
  'left', 'right', 'jump', 'dash', 'attack', 'block',
  'skill1', 'skill2', 'ultimate', 'charge', 'tag', 'lucky',
  'settings', 'pause', 'fullscreen', 'mute', 'guide',
];

export const ACTION_GROUPS: { id: 'move' | 'fight' | 'skill' | 'ui'; actions: ActionId[] }[] = [
  { id: 'move', actions: ['left', 'right', 'jump', 'dash'] },
  { id: 'fight', actions: ['attack', 'block'] },
  { id: 'skill', actions: ['skill1', 'skill2', 'ultimate', 'charge', 'tag', 'lucky'] },
  { id: 'ui', actions: ['settings', 'pause', 'fullscreen', 'mute', 'guide'] },
];

export const CATEGORY_IDS: ComboCategory[] = ['basic', 'attack', 'dash', 'air', 'skill', 'ultimate', 'defense', 'chain', 'custom'];
export const STEP_TYPES: StepType[] = ['tap', 'hold', 'keyDown', 'keyUp', 'chord', 'simultaneous', 'wait', 'combo'];

/** Phím mặc định do người dùng xác nhận trong Cài đặt → Điều khiển của game. */
export const DEFAULT_KEYMAP: KeyMap = {
  left: { primary: 'KeyA', alt: ['ArrowLeft'] },
  right: { primary: 'KeyD', alt: ['ArrowRight'] },
  jump: { primary: 'KeyW', alt: ['ArrowUp'] },
  dash: { primary: 'KeyK', alt: ['Space', 'ShiftLeft', 'ShiftRight'] },
  attack: { primary: 'KeyJ', alt: [] },
  block: { primary: 'KeyS', alt: ['ArrowDown'] },
  skill1: { primary: 'KeyU', alt: [] },
  skill2: { primary: 'KeyI', alt: [] },
  ultimate: { primary: 'KeyO', alt: [] },
  charge: { primary: 'KeyL', alt: [] },
  tag: { primary: 'KeyE', alt: [] },
  lucky: { primary: 'Digit7', alt: [] },
  settings: { primary: 'Enter', alt: [] },
  pause: { primary: 'KeyP', alt: [] },
  fullscreen: { primary: 'KeyF', alt: [] },
  mute: { primary: 'KeyM', alt: [] },
  guide: { primary: 'KeyH', alt: [] },
};

export const cloneKeyMap = (m: KeyMap): KeyMap =>
  Object.fromEntries(ACTION_IDS.map((a) => [a, { primary: m[a].primary, alt: [...m[a].alt] }])) as KeyMap;

export const DEFAULT_SETTINGS: Settings = {
  speed: 1,
  extraDelayMs: 0,
  holdScale: 1,
  jitterPct: 6,
  autoLoop: false,
  loopGapMs: 400,
  maxLoopSeconds: 60,
  minKeyIntervalMs: 30,
  hotkeys: { stop: 'Escape', pause: 'F9' },
  selectedComboId: null,
  floatingControl: true,
  requireFocus: true,
  floating: { x: null, y: null, collapsed: false },
  compat: 'unknown',
  fighter: 'fire',
};

let seq = 0;
export const uid = (p = 'id'): string =>
  `${p}_${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Thời gian mặc định theo loại thao tác — người dùng chỉnh được. */
export const STEP_DEFAULTS: Record<StepType, { holdMs: number; waitMs: number }> = {
  tap: { holdMs: 60, waitMs: 100 },
  hold: { holdMs: 500, waitMs: 100 },
  keyDown: { holdMs: 0, waitMs: 40 },
  keyUp: { holdMs: 0, waitMs: 40 },
  chord: { holdMs: 80, waitMs: 100 },
  simultaneous: { holdMs: 80, waitMs: 100 },
  wait: { holdMs: 0, waitMs: 200 },
  combo: { holdMs: 0, waitMs: 150 },
};

export function makeStep(type: StepType, keys: KeyRef[] = [], over: Partial<ComboStep> = {}): ComboStep {
  return { id: uid('s'), type, keys, ...STEP_DEFAULTS[type], enabled: true, ...over };
}

/**
 * Thời gian giữ Gồng chỉ là GIÁ TRỊ TẠM: game cần giữ phím gồng một lúc mới có khí,
 * nhưng chưa biết cần bao lâu. Người dùng phải tự chỉnh sau khi thử trên game.
 */
export const PLACEHOLDER_CHARGE_HOLD_MS = 1200;

const a = (id: ActionId): KeyRef => `action:${id}`;

/**
 * Phím tắt tự gán cho combo mới: chỉ dùng hàng phím F. Bỏ F5/F11/F12 (trình duyệt dùng)
 * và F9 (Tạm dừng). Hết phím F thì để trống, người dùng tự gán.
 */
export const HOTKEY_POOL: string[] = ['F1', 'F2', 'F3', 'F4', 'F6', 'F7', 'F8', 'F10'];

/** Phím tắt cho combo mẫu chung. F1/F2/F3 thuộc về nhân vật đang chọn (xem applyFighter), không nằm ở đây. */
export const SEED_HOTKEYS: Record<string, string> = {
  seed_chain_all: 'F4',
  seed_break_guard: 'F6',
  seed_air: 'F7',
  seed_lunge: 'F8',
  seed_dash_atk: 'F10',
};

function sample(id: string, name: string, category: ComboCategory, description: string, steps: ComboStep[]): Combo {
  const now = Date.now();
  return { id, name, description, category, steps, repeat: 1, createdAt: now, updatedAt: now, verified: false, sample: true, hotkey: '' };
}

/** Combo mẫu — dữ liệu khởi tạo, đều CHƯA kiểm chứng trên game. Theo Hướng dẫn của game (ảnh người dùng cung cấp). */
export function seedCombos(): Combo[] {
  const generic: Combo[] = [
    sample('seed_basic', 'Tấn công cơ bản (lướt + nhảy)', 'basic', 'Lướt tới (hướng + lướt), đánh, đánh, nhảy rồi đánh.', [
      makeStep('simultaneous', [a('right'), a('dash')], { holdMs: 80, waitMs: 100 }),
      makeStep('tap', [a('attack')], { holdMs: 60, waitMs: 100 }),
      makeStep('tap', [a('attack')], { holdMs: 60, waitMs: 100 }),
      makeStep('tap', [a('jump')], { holdMs: 80, waitMs: 100 }),
      makeStep('tap', [a('attack')], { holdMs: 60, waitMs: 0 }),
    ]),
    sample('seed_chain4', 'Đánh cơ bản J J J J (nhấn liên tục)', 'basic', 'Bốn đòn liên tiếp, ngắn gọn. Bấm phím tắt liên tục được: lượt bấm kế tiếp sẽ chạy ngay khi lượt hiện tại xong.', [
      makeStep('tap', [a('attack')], { waitMs: 140 }),
      makeStep('tap', [a('attack')], { waitMs: 140 }),
      makeStep('tap', [a('attack')], { waitMs: 140 }),
      makeStep('tap', [a('attack')], { waitMs: 0 }),
    ]),
    sample('seed_lunge', 'Đấm lao rồi hất tung', 'attack', '→ + J đấm lao, sau đó ↑ + J hất tung.', [
      makeStep('simultaneous', [a('right'), a('attack')], { holdMs: 70, waitMs: 220 }),
      makeStep('simultaneous', [a('jump'), a('attack')], { holdMs: 70, waitMs: 0 }),
    ]),
    sample('seed_dash_atk', 'Lướt rồi đánh', 'dash', 'Lướt sang phải (→ + K) rồi tấn công.', [
      makeStep('simultaneous', [a('right'), a('dash')], { holdMs: 80, waitMs: 120 }),
      makeStep('tap', [a('attack')], { waitMs: 0 }),
    ]),
    sample('seed_air', 'Combo trên không', 'air', 'Chỉ dành cho hệ Gió, Ánh sáng, Bóng tối: ↑ + J hất tung, giữ ↑ bay theo, rồi J J J.', [
      makeStep('simultaneous', [a('jump'), a('attack')], { holdMs: 70, waitMs: 60 }),
      makeStep('keyDown', [a('jump')], { waitMs: 150 }),
      makeStep('tap', [a('attack')], { waitMs: 130 }),
      makeStep('tap', [a('attack')], { waitMs: 130 }),
      makeStep('tap', [a('attack')], { waitMs: 60 }),
      makeStep('keyUp', [a('jump')], { waitMs: 0 }),
    ]),
    sample('seed_break_guard', 'Phá phòng thủ (S + U)', 'defense', 'Gồng đủ 1 vạch; giữ S, nhấn U khi vẫn giữ S, nhả U, nhả S. Thời gian gồng là giá trị tạm, cần chỉnh.', [
      makeStep('hold', [a('charge')], { holdMs: PLACEHOLDER_CHARGE_HOLD_MS, waitMs: 120 }),
      makeStep('keyDown', [a('block')], { waitMs: 60 }),
      makeStep('keyDown', [a('skill1')], { waitMs: 60 }),
      makeStep('keyUp', [a('skill1')], { waitMs: 40 }),
      makeStep('keyUp', [a('block')], { waitMs: 0 }),
    ]),
    sample('seed_break_combo', 'Phá combo rồi đánh trả', 'defense', 'Khi đang bị đánh liên hoàn, L trở thành phá combo (tốn 1 vạch, mỗi combo một lần): nhấn L rồi đánh trả ngay. Extension không biết khi nào bạn bị đánh nên hãy tự bấm phím tắt đúng lúc.', [
      makeStep('tap', [a('charge')], { holdMs: 50, waitMs: 120 }),
      makeStep('tap', [a('attack')], { waitMs: 130 }),
      makeStep('tap', [a('attack')], { waitMs: 130 }),
      makeStep('tap', [a('attack')], { waitMs: 130 }),
      makeStep('tap', [a('attack')], { waitMs: 0 }),
    ]),
    sample('seed_skill', 'Gồng rồi dùng kỹ năng 1', 'skill', 'Giữ L để có khí rồi dùng kỹ năng 1 (tốn 1 vạch). Thời gian gồng là giá trị tạm, cần chỉnh.', [
      makeStep('hold', [a('charge')], { holdMs: PLACEHOLDER_CHARGE_HOLD_MS, waitMs: 120 }),
      makeStep('tap', [a('skill1')], { waitMs: 0 }),
    ]),
    sample('seed_ultimate', 'Gồng đầy rồi tung tuyệt kỹ', 'ultimate', 'Giữ L cho đủ 3 vạch rồi dùng tuyệt kỹ (O, tốn 3 vạch). Thời gian gồng là giá trị tạm, cần chỉnh.', [
      makeStep('hold', [a('charge')], { holdMs: 3400, waitMs: 150 }),
      makeStep('tap', [a('ultimate')], { waitMs: 0 }),
    ]),
    sample('seed_skill2', 'Gồng rồi dùng kỹ năng 2', 'skill', 'Giữ L cho đủ 2 vạch rồi dùng kỹ năng 2 (I, tốn 2 vạch). Thời gian gồng là giá trị tạm, cần chỉnh.', [
      makeStep('hold', [a('charge')], { holdMs: PLACEHOLDER_CHARGE_HOLD_MS * 2, waitMs: 120 }),
      makeStep('tap', [a('skill2')], { waitMs: 0 }),
    ]),
    sample('seed_skill_chain', 'Liên hoàn chiêu: gồng → J J → U → I', 'skill', 'Gồng đủ 3 vạch một lần, đánh J J rồi nối thẳng kỹ năng 1 (U, 1 vạch) và kỹ năng 2 (I, 2 vạch) — vừa đủ 3 vạch. Đòn trúng nối thẳng vào chiêu nên các bước cách nhau rất ngắn. Thời gian gồng là giá trị tạm, cần chỉnh.', [
      makeStep('hold', [a('charge')], { holdMs: 3400, waitMs: 150 }),
      makeStep('tap', [a('attack')], { waitMs: 110 }),
      makeStep('tap', [a('attack')], { waitMs: 110 }),
      makeStep('tap', [a('skill1')], { waitMs: 110 }),
      makeStep('tap', [a('skill2')], { waitMs: 0 }),
    ]),
    sample('seed_chain_all', 'Liên hoàn: lướt → đánh 4 → trên không', 'chain', 'Nối ba combo thành một chuỗi chạy bằng một phím: "Lướt rồi đánh", "Chuỗi 4 đòn", "Combo trên không".', [
      makeStep('combo', [], { comboId: 'seed_dash_atk', waitMs: 150 }),
      makeStep('combo', [], { comboId: 'seed_chain4', waitMs: 150 }),
      makeStep('combo', [], { comboId: 'seed_air', waitMs: 0 }),
    ]),
  ];
  return [...generic, ...fighterSeedCombos(makeStep, sample)];
}

export const STORE_VERSION = 5;

/** Combo mẫu đã thiết kế lại ở bản 4 — dữ liệu cũ của các combo này được thay bằng bản mới (giữ phím tắt người dùng đã đặt). */
export const REVISED_SEEDS: string[] = ['seed_skill_chain'];

export function defaultStore(): StoreData {
  const combos = seedCombos();
  combos.forEach((c) => { c.hotkey = SEED_HOTKEYS[c.id] ?? ''; }); // F1/F2/F3 là ba nút chính
  return {
    version: STORE_VERSION,
    keyMap: cloneKeyMap(DEFAULT_KEYMAP),
    settings: {
      ...DEFAULT_SETTINGS,
      hotkeys: { ...DEFAULT_SETTINGS.hotkeys },
      floating: { ...DEFAULT_SETTINGS.floating },
      selectedComboId: 'fire_f1',
    },
    combos: applyFighter(combos, DEFAULT_SETTINGS.fighter),
    stats: { totalRuns: 0, completed: 0, stopped: 0, errors: 0, totalMs: 0, lastComboId: null, lastRunAt: null },
  };
}

export { LIMITS };
