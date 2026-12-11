import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultStore, DEFAULT_KEYMAP, STORE_VERSION } from '../src/shared/defaults';
import { StorageManager } from '../src/shared/StorageManager';
import { installChrome } from './helpers';

const KEY = 'sfca_store';
let env: ReturnType<typeof installChrome>;
beforeEach(() => { env = installChrome(); });

describe('StorageManager', () => {
  it('lần đầu: tạo dữ liệu mặc định và lưu lại', async () => {
    const d = await new StorageManager().load();
    expect(d.version).toBe(STORE_VERSION);
    expect(d.combos.length).toBeGreaterThan(0);
    expect(env.mem[KEY]).toBeDefined();
  });

  it('phím mặc định khớp với cài đặt đã xác nhận của game', () => {
    const m = defaultStore().keyMap;
    expect(m.left.primary).toBe('KeyA');
    expect(m.right.primary).toBe('KeyD');
    expect(m.jump.primary).toBe('KeyW');
    expect(m.dash.primary).toBe('KeyK');
    expect(m.dash.alt).toEqual(['Space', 'ShiftLeft', 'ShiftRight']);
    expect(m.attack.primary).toBe('KeyJ');
    expect(m.block.primary).toBe('KeyS');
    expect(m.skill1.primary).toBe('KeyU');
    expect(m.skill2.primary).toBe('KeyI');
    expect(m.ultimate.primary).toBe('KeyO');
    expect(m.charge.primary).toBe('KeyL');
    expect(m.tag.primary).toBe('KeyE');
    expect(m.lucky.primary).toBe('Digit7');
    expect([m.settings.primary, m.pause.primary, m.fullscreen.primary, m.mute.primary, m.guide.primary]).toEqual(['Enter', 'KeyP', 'KeyF', 'KeyM', 'KeyH']);
  });

  it('lưu rồi đọc lại đúng dữ liệu đã đổi', async () => {
    const sm = new StorageManager();
    const d = await sm.load();
    d.keyMap.attack.primary = 'KeyH';
    d.settings.speed = 1.5;
    await sm.save(d);
    const again = await new StorageManager().load();
    expect(again.keyMap.attack.primary).toBe('KeyH');
    expect(again.settings.speed).toBe(1.5);
  });

  it('dữ liệu phiên bản cũ (không tương thích) được thay bằng mặc định', async () => {
    env.mem[KEY] = { version: 1, keyMap: { jump: 'KeyW' }, combos: [{ id: 'x', steps: [] }] };
    const d = await new StorageManager().load();
    expect(d.version).toBe(STORE_VERSION);
    expect(d.keyMap).toEqual(DEFAULT_KEYMAP);
  });

  it('combo hỏng bị loại, combo hợp lệ được giữ', () => {
    const base = defaultStore();
    const good = base.combos[0];
    const bad = { ...good, id: 'bad', name: '', steps: [{ id: 's', type: 'tap', keys: [], holdMs: 10, waitMs: 0, enabled: true }] };
    const d = StorageManager.sanitize({ ...base, combos: [good, bad, 42, null] });
    expect(d.combos.map((c) => c.id)).toEqual([good.id]);
  });

  it('cài đặt sai kiểu / ngoài khoảng bị đưa về mặc định từng trường', () => {
    const base = defaultStore();
    const d = StorageManager.sanitize({ ...base, settings: { ...base.settings, speed: 99, autoLoop: 'yes', maxLoopSeconds: -5, hotkeys: 7, jitterPct: 10 } });
    expect(d.settings.speed).toBe(base.settings.speed);
    expect(d.settings.autoLoop).toBe(false);
    expect(d.settings.maxLoopSeconds).toBe(base.settings.maxLoopSeconds);
    expect(d.settings.hotkeys).toEqual(base.settings.hotkeys);
    expect(d.settings.jitterPct).toBe(10); // giá trị hợp lệ được giữ
  });

  it('mã phím không hợp lệ trong cài đặt phím quay về mặc định, phím hợp lệ được giữ', () => {
    const base = defaultStore();
    const d = StorageManager.sanitize({ ...base, keyMap: { ...base.keyMap, jump: { primary: 'Bogus', alt: [] }, attack: { primary: 'KeyH', alt: [] } } });
    expect(d.keyMap.jump.primary).toBe('KeyW');
    expect(d.keyMap.attack.primary).toBe('KeyH');
  });

  it('dữ liệu cũ chưa có phím tắt riêng: tự gán F1, F2... và không trùng Tạm dừng', () => {
    const base = defaultStore();
    const legacyCombos = base.combos.map((c) => { const rest: Partial<typeof c> = { ...c }; delete rest.hotkey; return rest; });
    const legacySettings = { ...base.settings, hotkeys: { combo1: 'F1', combo2: 'F2', combo3: 'F3', stop: 'Escape', pause: 'F4' } };
    const d = StorageManager.sanitize({ ...base, combos: legacyCombos, settings: legacySettings });
    const keys = d.combos.map((c) => c.hotkey).filter(Boolean);
    expect(keys.length).toBeGreaterThan(0);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.every((k) => /^F\d+$/.test(k))).toBe(true); // chỉ phím F
    expect(keys).not.toContain('F4'); // F4 đang là Tạm dừng của bản cũ
    expect(d.settings.hotkeys).toEqual({ stop: 'Escape', pause: 'F4' });
  });

  it('phím tắt đã lưu bị trùng hoặc trùng Dừng/Tạm dừng thì bị bỏ, không làm hỏng dữ liệu khác', () => {
    const base = defaultStore();
    const combos = base.combos.map((c, i) => ({ ...c, hotkey: i === 0 ? 'F1' : i === 1 ? 'F1' : i === 2 ? 'F9' : c.hotkey }));
    const d = StorageManager.sanitize({ ...base, combos });
    expect(d.combos[0].hotkey).toBe('F1');
    expect(d.combos[1].hotkey).toBe(''); // trùng F1
    expect(d.combos[2].hotkey).toBe(''); // trùng Tạm dừng (F9)
    expect(d.combos[3].hotkey).toBe(base.combos[3].hotkey);
  });

  it('nâng cấp từ bản 2: giữ combo của người dùng, bố trí lại phím F, thêm combo mẫu mới', () => {
    const base = defaultStore();
    const kept = base.combos.filter((c) => c.id !== 'seed_skill_chain' && c.id !== 'seed_skill2');
    const tuned = kept.map((c) => (c.id === 'seed_skill' ? { ...c, name: 'Gồng của tôi' } : { ...c, hotkey: c.id === 'seed_basic' ? 'F1' : 'Alt+Digit1' }));
    const mine = { ...base.combos[0], id: 'mine', name: 'Của tôi', sample: false, hotkey: 'F2' };
    const d = StorageManager.sanitize({ ...base, version: 2, combos: [...tuned, mine] });
    const by = (id: string) => d.combos.find((c) => c.id === id)!;
    expect(d.version).toBe(STORE_VERSION);
    expect([by('fire_f1').hotkey, by('fire_f2').hotkey, by('fire_f3').hotkey]).toEqual(['F1', 'F2', 'F3']); // thuộc nhân vật đang chọn
    expect(by('seed_chain4').hotkey).toBe('');
    expect(by('seed_skill_chain')).toBeDefined(); // combo mẫu mới được thêm
    expect(by('seed_skill2')).toBeDefined();
    expect(by('seed_skill').name).toBe('Gồng của tôi'); // phần người dùng đã chỉnh được giữ
    expect(by('mine')).toBeDefined(); // combo tự tạo được giữ
    expect(by('mine').hotkey).toBe(''); // trùng F2 với combo mẫu → bị bỏ, không làm hỏng dữ liệu
    expect(d.combos.map((c) => c.hotkey).filter(Boolean).every((k) => /^F\d+$/.test(k))).toBe(true);
  });

  it('nâng cấp từ bản 3: thay combo "Liên hoàn chiêu" cũ bằng bản mới, giữ phím tắt người dùng đặt', () => {
    const base = defaultStore();
    const oldChain = {
      ...base.combos.find((c) => c.id === 'seed_skill_chain')!, hotkey: 'Ctrl+Digit9', category: 'chain',
      steps: [{ id: 's1', type: 'combo', keys: [], comboId: 'seed_skill', holdMs: 0, waitMs: 250, enabled: true }],
    };
    const combos = base.combos.map((c) => (c.id === 'seed_skill_chain' ? oldChain : c));
    const d = StorageManager.sanitize({ ...base, version: 3, combos });
    const c = d.combos.find((x) => x.id === 'seed_skill_chain')!;
    expect(d.version).toBe(STORE_VERSION);
    expect(c.steps.some((s) => s.type === 'combo')).toBe(false); // không còn nối ba combo gồng lặp lại
    expect(c.steps.filter((s) => s.type === 'hold')).toHaveLength(1); // gồng đúng một lần
    expect(c.hotkey).toBe('Ctrl+Digit9'); // giữ phím người dùng đã đặt
    expect(d.combos.find((x) => x.id === 'seed_chain4')!.hotkey).toBe(base.combos.find((x) => x.id === 'seed_chain4')!.hotkey);
  });

  it('update đọc-sửa-ghi không làm mất dữ liệu khác', async () => {
    const sm = new StorageManager();
    await sm.load();
    await sm.update((d) => { d.stats.totalRuns += 5; });
    await sm.update((d) => { d.stats.completed += 2; });
    const d = await sm.load();
    expect(d.stats.totalRuns).toBe(5);
    expect(d.stats.completed).toBe(2);
    expect(d.combos.length).toBeGreaterThan(0);
  });

  it('onChange báo khi dữ liệu thay đổi và hủy đăng ký được', async () => {
    const sm = new StorageManager();
    const cb = vi.fn();
    const off = sm.onChange(cb);
    await sm.save(defaultStore());
    expect(cb).toHaveBeenCalledTimes(1);
    off();
    await sm.save(defaultStore());
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('lỗi storage không làm sập: trả về dữ liệu mặc định', async () => {
    env.chromeStub.storage.local.get.mockRejectedValueOnce(new Error('hỏng'));
    const d = await new StorageManager().load();
    expect(d.combos.length).toBeGreaterThan(0);
  });
});
