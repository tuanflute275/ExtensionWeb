import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ComboEngine } from '../src/content/ComboEngine';
import { InputController } from '../src/content/InputController';
import { SafetyManager } from '../src/content/SafetyManager';
import { hasErrors, lintCombo } from '../src/shared/ComboValidator';
import { defaultStore, STORE_VERSION } from '../src/shared/defaults';
import { applyFighter, FIGHTERS, fighterById } from '../src/shared/fighters';
import { MacroScheduler } from '../src/shared/MacroScheduler';
import { StorageManager } from '../src/shared/StorageManager';
import type { Combo } from '../src/shared/types';
import { FakeDetector, FakeTransport, quietSettings } from './helpers';

const lib = defaultStore().combos;
const keyMap = defaultStore().keyMap;
const get = (id: string): Combo => lib.find((c) => c.id === id) as Combo;

describe('Năm nhân vật: Ember, Sora, Petra, Rowan, Ferris', () => {
  it('đủ 5 nhân vật, mỗi người có 3 combo F1/F2/F3 trong thư viện', () => {
    expect(FIGHTERS.map((f) => `${f.name}:${f.element}:${f.bars}`)).toEqual(['Ember:Lửa:3', 'Sora:Nước:4', 'Petra:Đất:3', 'Rowan:Mộc:5', 'Ferris:Kim:4']);
    for (const f of FIGHTERS) for (const id of f.combos) {
      const c = get(id);
      expect(c, id).toBeDefined();
      expect(c.sample).toBe(true);
      expect(c.verified).toBe(false); // chưa kiểm chứng cho tới khi người dùng tự thử
      expect(c.name.startsWith(f.name)).toBe(true);
    }
  });

  it('cả 15 combo hợp lệ: không lỗi chặn chạy, không cảnh báo thiếu gồng/gồng nhấn nhanh/lướt thiếu hướng', () => {
    for (const f of FIGHTERS) for (const id of f.combos) {
      const issues = lintCombo(get(id), keyMap, undefined, lib);
      expect(hasErrors(issues), id).toBe(false);
      const text = issues.map((i) => i.message).join('|');
      expect(text, id).not.toContain('chưa có bước gồng');
      expect(text, id).not.toContain('Gồng chỉ được nhấn nhanh');
      expect(text, id).not.toContain('Lướt cần kèm');
    }
  });

  it('mặc định chọn Ember: F1/F2/F3 thuộc combo của Ember', () => {
    const d = defaultStore();
    expect(d.settings.fighter).toBe('fire');
    const key = (id: string) => d.combos.find((c) => c.id === id)!.hotkey;
    expect([key('fire_f1'), key('fire_f2'), key('fire_f3')]).toEqual(['F1', 'F2', 'F3']);
    for (const id of ['water_f1', 'earth_f2', 'wood_f3', 'metal_f1', 'seed_chain4', 'seed_break_combo', 'seed_skill_chain']) expect(key(id)).toBe('');
  });

  it('applyFighter: F1–F3 chuyển sang nhân vật mới, phím F khác và combo tự tạo giữ nguyên/được dọn đúng', () => {
    const d = defaultStore();
    const mine: Combo = { ...get('seed_basic'), id: 'mine', sample: false, hotkey: 'F2' }; // chiếm F2 của người dùng
    const before = [...d.combos, mine];
    const snapshot = JSON.stringify(before);
    const after = applyFighter(before, 'water');
    const key = (id: string) => after.find((c) => c.id === id)!.hotkey;
    expect([key('water_f1'), key('water_f2'), key('water_f3')]).toEqual(['F1', 'F2', 'F3']);
    expect([key('fire_f1'), key('fire_f2'), key('fire_f3')]).toEqual(['', '', '']);
    expect(key('mine')).toBe(''); // F2 trùng nên phải nhường cho Sora
    expect(key('seed_chain_all')).toBe('F4'); // phím F khác không bị động tới
    expect(JSON.stringify(before)).toBe(snapshot); // không sửa dữ liệu gốc
    expect(applyFighter(after, 'water')).toEqual(after); // chạy lại không đổi
    // không còn phím trùng
    const keys = after.map((c) => c.hotkey).filter(Boolean);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('nâng cấp từ bản 4: thêm 15 combo nhân vật, F1–F3 chuyển sang nhân vật đang chọn, giữ phím F khác', () => {
    const base = defaultStore();
    const old = base.combos
      .filter((c) => !FIGHTERS.some((f) => f.combos.includes(c.id)))
      .map((c) => (c.id === 'seed_chain4' ? { ...c, hotkey: 'F1' } : c.id === 'seed_break_combo' ? { ...c, hotkey: 'F2' } : c.id === 'seed_skill_chain' ? { ...c, hotkey: 'F3' } : c));
    const { fighter: _drop, ...settingsNoFighter } = base.settings as typeof base.settings & { fighter?: string };
    void _drop;
    const d = StorageManager.sanitize({ ...base, version: 4, combos: old, settings: settingsNoFighter });
    const by = (id: string) => d.combos.find((c) => c.id === id)!;
    expect(d.version).toBe(STORE_VERSION);
    expect(d.settings.fighter).toBe('fire');
    for (const f of FIGHTERS) for (const id of f.combos) expect(by(id), id).toBeDefined();
    expect([by('fire_f1').hotkey, by('fire_f2').hotkey, by('fire_f3').hotkey]).toEqual(['F1', 'F2', 'F3']);
    expect([by('seed_chain4').hotkey, by('seed_break_combo').hotkey, by('seed_skill_chain').hotkey]).toEqual(['', '', '']);
    expect(by('seed_chain_all').hotkey).toBe('F4');
  });

  it('cài đặt nhân vật sai giá trị quay về Ember', () => {
    const base = defaultStore();
    expect(StorageManager.sanitize({ ...base, settings: { ...base.settings, fighter: 'rong' } }).settings.fighter).toBe('fire');
    expect(StorageManager.sanitize({ ...base, settings: { ...base.settings, fighter: 'earth' } }).settings.fighter).toBe('earth');
  });
});

describe('Năm nhân vật — chạy thật bằng engine', () => {
  let tr: FakeTransport;
  let engine: ComboEngine;
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'] });
    tr = new FakeTransport();
    engine = new ComboEngine(new InputController(tr), new MacroScheduler(() => 0.5), new SafetyManager(new FakeDetector()));
  });
  afterEach(() => { vi.useRealTimers(); });

  const runIt = async (id: string) => {
    const p = engine.play(get(id), keyMap, quietSettings(), lib);
    await vi.advanceTimersByTimeAsync(40000);
    return p;
  };
  const downs = () => tr.log.filter((e) => e.type === 'down').map((e) => e.code.replace('Key', ''));

  it('cả 15 combo chạy hoàn thành và nhả hết phím', async () => {
    for (const f of FIGHTERS) for (const id of f.combos) {
      tr = new FakeTransport();
      engine = new ComboEngine(new InputController(tr), new MacroScheduler(() => 0.5), new SafetyManager(new FakeDetector()));
      const r = await runIt(id);
      expect(r.outcome, id).toBe('completed');
      expect(tr.held.size, id).toBe(0);
    }
  });

  it('F1: bốn đòn J (Ember thêm một cú giữ J để đấm gồng)', async () => {
    await runIt('water_f1');
    expect(downs()).toEqual(['J', 'J', 'J', 'J']);
    tr.log = [];
    await runIt('fire_f1');
    expect(downs()).toEqual(['J', 'J', 'J', 'J', 'J']);
    const lastJ = tr.log.filter((e) => e.code === 'KeyJ');
    expect(lastJ[lastJ.length - 1].t - lastJ[lastJ.length - 2].t).toBeGreaterThanOrEqual(300); // giữ J ≥ 0,3 giây
  });

  it('F2: L nhấn NHANH (phá combo) rồi đánh trả — không giữ gồng', async () => {
    for (const id of ['fire_f2', 'water_f2', 'earth_f2', 'wood_f2', 'metal_f2']) {
      tr = new FakeTransport();
      engine = new ComboEngine(new InputController(tr), new MacroScheduler(() => 0.5), new SafetyManager(new FakeDetector()));
      await runIt(id);
      expect(downs().slice(0, 5), id).toEqual(['L', 'J', 'J', 'J', 'J']);
      expect(tr.at('up', 'KeyL').t - tr.at('down', 'KeyL').t, id).toBeLessThan(200);
    }
  });

  it('F3 Ember: gồng → Vùng cháy (I) → JJJJ → Thương lửa (U); 2 + 1 = 3 vạch', async () => {
    await runIt('fire_f3');
    expect(downs()).toEqual(['L', 'I', 'J', 'J', 'J', 'J', 'U']);
  });

  it('F3 Sora: gồng → Thủy đạn (U) → Roi nước (I) → J nối ngay để thành Thủy bạo', async () => {
    await runIt('water_f3');
    expect(downs()).toEqual(['L', 'U', 'I', 'J', 'J', 'J']);
    expect(tr.at('down', 'KeyJ').t - tr.at('down', 'KeyI').t).toBeLessThan(1500); // trong cửa sổ 1,5 giây sau cú kéo
  });

  it('F3 Petra: gồng đủ → Giáp địa chấn (O) → 3 Mảnh vỡ MIỄN PHÍ (U×3) → JJJJ', async () => {
    await runIt('earth_f3');
    expect(downs()).toEqual(['L', 'O', 'U', 'U', 'U', 'J', 'J', 'J', 'J']);
  });

  it('F3 Rowan: gồng → JJJJ gieo hạt → Quấn quanh (I) → J J J → Bẫy gai (U)', async () => {
    await runIt('wood_f3');
    expect(downs()).toEqual(['L', 'J', 'J', 'J', 'J', 'I', 'J', 'J', 'J', 'U']);
  });

  it('F3 Ferris: gồng đủ 4 vạch → Thiết quyền (U) → JJJJ → Kim bạo (I) → Thiết quan (O)', async () => {
    await runIt('metal_f3');
    expect(downs()).toEqual(['L', 'L', 'U', 'J', 'J', 'J', 'J', 'I', 'O']);
  });

  it('thời gian gồng của F3 đủ dài và không vượt giới hạn giữ phím', async () => {
    for (const f of FIGHTERS) {
      tr = new FakeTransport();
      engine = new ComboEngine(new InputController(tr), new MacroScheduler(() => 0.5), new SafetyManager(new FakeDetector()));
      await runIt(f.combos[2]);
      const first = tr.log.find((e) => e.type === 'up' && e.code === 'KeyL')!;
      const hold = first.t - tr.at('down', 'KeyL').t;
      expect(hold, f.name).toBeGreaterThanOrEqual(2000);
      expect(hold, f.name).toBeLessThanOrEqual(3500);
    }
  });

  it('fighterById trả về đúng nhân vật', () => {
    expect(fighterById('metal').name).toBe('Ferris');
    expect(fighterById('wood').bars).toBe(5);
  });
});
