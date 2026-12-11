import type { ActionId, Combo, ComboCategory, ComboStep, FighterId, KeyRef, StepType } from './types';

export interface Fighter {
  id: FighterId;
  name: string;
  /** Tên hệ hiển thị. */
  element: string;
  /** Số vạch khí tối đa (theo dữ liệu game). */
  bars: number;
  /** ID combo cho ba nút chính, theo thứ tự F1, F2, F3. */
  combos: [string, string, string];
}

/** Năm nhân vật người dùng chơi. Số vạch khí lấy từ dữ liệu game (Lửa 3, Nước 4, Đất 3, Mộc 5, Kim 4). */
export const FIGHTERS: Fighter[] = [
  { id: 'fire', name: 'Ember', element: 'Lửa', bars: 3, combos: ['fire_f1', 'fire_f2', 'fire_f3'] },
  { id: 'water', name: 'Sora', element: 'Nước', bars: 4, combos: ['water_f1', 'water_f2', 'water_f3'] },
  { id: 'earth', name: 'Petra', element: 'Đất', bars: 3, combos: ['earth_f1', 'earth_f2', 'earth_f3'] },
  { id: 'wood', name: 'Rowan', element: 'Mộc', bars: 5, combos: ['wood_f1', 'wood_f2', 'wood_f3'] },
  { id: 'metal', name: 'Ferris', element: 'Kim', bars: 4, combos: ['metal_f1', 'metal_f2', 'metal_f3'] },
];

export const FIGHTER_IDS = FIGHTERS.map((f) => f.id) as [FighterId, ...FighterId[]];
export const SLOT_KEYS = ['F1', 'F2', 'F3'] as const;
export const fighterById = (id: FighterId): Fighter => FIGHTERS.find((f) => f.id === id) ?? FIGHTERS[0];

/**
 * Chuyển nhân vật: F1/F2/F3 thuộc về ba combo của nhân vật đó; các combo khác mất F1–F3
 * (các phím F khác giữ nguyên). Hàm thuần, không sửa mảng gốc.
 */
export function applyFighter(combos: Combo[], fighter: FighterId): Combo[] {
  const target = fighterById(fighter).combos;
  return combos.map((c) => {
    const slot = target.indexOf(c.id);
    if (slot >= 0) return { ...c, hotkey: SLOT_KEYS[slot] };
    if ((SLOT_KEYS as readonly string[]).includes(c.hotkey)) return { ...c, hotkey: '' };
    return c;
  });
}

type MakeStep = (type: StepType, keys?: KeyRef[], over?: Partial<ComboStep>) => ComboStep;
type MakeSample = (id: string, name: string, category: ComboCategory, description: string, steps: ComboStep[]) => Combo;

/**
 * Combo mẫu cho từng nhân vật, dựng từ dữ liệu chiêu thật trong game.
 * Tất cả đều CHƯA kiểm chứng; thời gian gồng/chờ là giá trị khởi điểm cần chỉnh khi thử trên game.
 * (Game tự dừng gồng khi khí đầy nên giữ L dư một chút là an toàn, chỉ tốn thời gian.)
 */
export function fighterSeedCombos(mk: MakeStep, sample: MakeSample): Combo[] {
  const a = (id: ActionId): KeyRef => `action:${id}`;
  const tap = (id: ActionId, waitMs: number): ComboStep => mk('tap', [a(id)], { holdMs: 60, waitMs });
  const hold = (id: ActionId, holdMs: number, waitMs: number): ComboStep => mk('hold', [a(id)], { holdMs, waitMs });
  /** Chuỗi 4 đòn J J J J; `tail` là thời gian chờ sau đòn cuối. */
  const chain = (gap: number, tail = 0): ComboStep[] => [tap('attack', gap), tap('attack', gap), tap('attack', gap), tap('attack', tail)];
  /** L nhấn NHANH khi đang bị đánh = phá combo (1 vạch). */
  const breaker = (): ComboStep => mk('tap', [a('charge')], { holdMs: 50, waitMs: 110 });
  const charge = (ms: number, waitMs = 150): ComboStep => hold('charge', ms, waitMs);
  const blazePunch = (): ComboStep => hold('attack', 350, 0); // giữ J ≥ 0,3 giây: đấm gồng (đấm bùng cháy khi đang bùng cháy)

  const note = ' Chưa kiểm chứng: thời gian là giá trị khởi điểm, cần chỉnh khi thử trên game.';

  return [
    // ---------------- Ember (Lửa, 3 vạch) ----------------
    sample('fire_f1', 'Ember · Đánh cơ bản (nhấn liên tục)', 'basic',
      'J J J J rồi giữ J để đấm gồng — đánh trúng tích nhiệt huyết, đủ thì bùng cháy (mọi đòn gây bỏng, đấm gồng thành đấm bùng cháy). Bấm F1 liên tục được.' + note,
      [...chain(120, 100), blazePunch()]),
    sample('fire_f2', 'Ember · Phá combo rồi đánh trả', 'defense',
      'Khi đang bị đánh: L nhấn nhanh phá combo (1 vạch), đánh trả J J J J rồi đấm gồng.' + note,
      [breaker(), ...chain(120, 100), blazePunch()]),
    sample('fire_f3', 'Ember · Liên hoàn chiêu', 'skill',
      'Gồng đủ 3 vạch → Vùng cháy (I, 2 vạch: đốt mặt đất quanh chân 5 giây) → đánh J J J J ngay trong vùng cháy → Thương lửa (U, 1 vạch) kết thúc. Tổng đúng 3 vạch.' + note,
      [charge(3000), tap('skill2', 180), ...chain(120, 150), tap('skill1', 0)]),

    // ---------------- Sora (Nước, 4 vạch, gồng nhanh hơn 30%) ----------------
    sample('water_f1', 'Sora · Đánh cơ bản (nhấn liên tục)', 'basic',
      'J J J J. Bấm F1 liên tục được.' + note,
      chain(120)),
    sample('water_f2', 'Sora · Phá combo rồi đánh trả', 'defense',
      'Khi đang bị đánh: L nhấn nhanh phá combo (1 vạch), rồi đánh trả J J J J.' + note,
      [breaker(), ...chain(120)]),
    sample('water_f3', 'Sora · Liên hoàn chiêu', 'skill',
      'Gồng → Thủy đạn (U, 1 vạch: vòng nước tự bắn 3 quả khi đối thủ lại gần) → Roi nước (I, 2 vạch: kéo đối thủ sát bên) → đánh thường J trong 1,5 giây sau cú kéo sẽ thành Thủy bạo hất văng xa, rồi J J.' + note,
      [charge(2800), tap('skill1', 150), tap('skill2', 120), tap('attack', 100), tap('attack', 100), tap('attack', 0)]),

    // ---------------- Petra (Đất, 3 vạch) ----------------
    sample('earth_f1', 'Petra · Đánh cơ bản (nhấn liên tục)', 'basic',
      'J J J J, nhịp hơi chậm hơn vì Petra nặng và khó bị đẩy lùi. Bấm F1 liên tục được.' + note,
      chain(140)),
    sample('earth_f2', 'Petra · Phá combo rồi đánh trả', 'defense',
      'Khi đang bị đánh: L nhấn nhanh phá combo (1 vạch), rồi đánh trả J J J J.' + note,
      [breaker(), ...chain(140)]),
    sample('earth_f3', 'Petra · Liên hoàn chiêu', 'skill',
      'Gồng đủ 3 vạch → Giáp địa chấn (O, 3 vạch: giảm 30% sát thương, không bị hất, nắm đấm đá +40% sát thương) → 3 lần Mảnh vỡ địa chấn MIỄN PHÍ (U ×3, chỉ dùng được khi đứng trên đất) → đánh J J J J.' + note,
      [charge(3300), tap('ultimate', 350), tap('skill1', 330), tap('skill1', 330), tap('skill1', 250), ...chain(150)]),

    // ---------------- Rowan (Mộc, 5 vạch) ----------------
    sample('wood_f1', 'Rowan · Đánh cơ bản (nhấn liên tục)', 'basic',
      'J J J J — mỗi đòn trúng gieo hạt lên đối thủ (hạt nằm trên người tới khi dùng Quấn quanh). Bấm F1 liên tục được.' + note,
      chain(120)),
    sample('wood_f2', 'Rowan · Phá combo rồi đánh trả', 'defense',
      'Khi đang bị đánh: L nhấn nhanh phá combo (1 vạch), rồi đánh trả J J J J để gieo hạt.' + note,
      [breaker(), ...chain(120)]),
    sample('wood_f3', 'Rowan · Liên hoàn chiêu', 'skill',
      'Gồng → J J J J gieo hạt → Quấn quanh (I, 2 vạch: làm mọi hạt nở, đủ 3 hạt thì trói chân 1,2 giây) → đánh tiếp J J J khi đối thủ bị trói → Bẫy gai (U, 1 vạch) kết thúc.' + note,
      [charge(2400), ...chain(110, 250), tap('skill2', 250), tap('attack', 110), tap('attack', 110), tap('attack', 150), tap('skill1', 0)]),

    // ---------------- Ferris (Kim, 4 vạch) ----------------
    sample('metal_f1', 'Ferris · Đánh cơ bản (nhấn liên tục)', 'basic',
      'J J J J. Chặn đòn (giữ S) chỉ mất 30% sát thương và tích kim khí. Bấm F1 liên tục được.' + note,
      chain(130)),
    sample('metal_f2', 'Ferris · Phá combo rồi đánh trả', 'defense',
      'Khi đang bị đánh: L nhấn nhanh phá combo (1 vạch), rồi đánh trả J J J J.' + note,
      [breaker(), ...chain(130)]),
    sample('metal_f3', 'Ferris · Liên hoàn chiêu', 'skill',
      'Gồng đủ 4 vạch → Thiết quyền (U, 1 vạch: đòn thường mạnh hơn, hất xa hơn) → đánh J J J J → Kim bạo (I, miễn phí nhưng chỉ khi thanh kim khí đầy; chưa đầy thì không ra) → Thiết quan (O, 3 vạch: kim loại gom quanh đối thủ rồi bóp nát, không chặn được, chạy khỏi vùng báo trước là né được).' + note,
      [charge(3400, 80), charge(1000, 150), tap('skill1', 200), ...chain(120, 200), tap('skill2', 150), tap('ultimate', 0)]),
  ];
}
