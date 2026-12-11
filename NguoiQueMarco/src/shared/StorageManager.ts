import { defaultStore, HOTKEY_POOL, REVISED_SEEDS, SEED_HOTKEYS, seedCombos, STORE_VERSION } from './defaults';
import { applyFighter } from './fighters';
import { log } from './logger';
import { parseCombo } from './ComboValidator';
import { parseKeyMap, SettingsSchema, StatsSchema } from './schemas';
import type { Combo, Settings, StoreData, Stats } from './types';

const KEY = 'sfca_store';

/** Đọc/ghi chrome.storage.local, luôn kiểm tra bằng Zod; dữ liệu hỏng được thay bằng mặc định. */
export class StorageManager {
  /** Chuẩn hóa dữ liệu thô thành StoreData hợp lệ (hàm thuần, dễ kiểm thử). */
  static sanitize(raw: unknown): StoreData {
    const base = defaultStore();
    if (!raw || typeof raw !== 'object') return base;
    const r = raw as Record<string, unknown>;
    // Bản 2–4 → 5 giữ nguyên combo/cài đặt của người dùng; bản cũ hơn có cấu trúc khác nên dùng mặc định.
    const version = r.version;
    const upgrade = version === 2 || version === 3 || version === 4;
    if (version !== STORE_VERSION && !upgrade) return base;
    let combos: Combo[] = [];
    const legacy = new Set<string>(); // combo lưu từ bản chưa có phím tắt riêng
    if (Array.isArray(r.combos)) {
      for (const c of r.combos) {
        const p = parseCombo(c);
        if (p.ok) {
          combos.push(p.value);
          if (c && typeof c === 'object' && !('hotkey' in c)) legacy.add(p.value.id);
        } else log.warn(`Bỏ qua combo hỏng: ${p.errors[0]}`);
      }
    }
    const settings = SettingsSchema.parse(r.settings ?? {}) as Settings;
    if (upgrade) {
      if (version === 2 || version === 3) {
        // Thay các combo mẫu đã thiết kế lại; giữ phím tắt nếu người dùng đã đặt.
        for (const id of REVISED_SEEDS) {
          const fresh = seedCombos().find((c) => c.id === id);
          if (!fresh) continue;
          const i = combos.findIndex((c) => c.id === id);
          if (i >= 0) combos[i] = { ...fresh, hotkey: combos[i].hotkey };
          else combos.push({ ...fresh, hotkey: SEED_HOTKEYS[id] ?? '' });
        }
      }
      if (version === 2) for (const c of combos) if (c.sample) c.hotkey = SEED_HOTKEYS[c.id] ?? '';
      // Thêm các combo mẫu mới còn thiếu (vd. combo theo từng nhân vật).
      for (const seed of seedCombos()) {
        if (!combos.some((c) => c.id === seed.id)) combos.push({ ...seed, hotkey: SEED_HOTKEYS[seed.id] ?? '' });
      }
      // F1/F2/F3 thuộc về nhân vật đang chọn.
      combos = applyFighter(combos, settings.fighter);
    }
    StorageManager.fixHotkeys(combos, settings, legacy);
    return {
      version: STORE_VERSION,
      keyMap: parseKeyMap(r.keyMap),
      settings,
      combos,
      stats: StatsSchema.parse(r.stats ?? {}) as Stats,
    };
  }

  /**
   * Đảm bảo phím tắt không trùng nhau (giữ cái đứng trước) và không trùng phím Tạm dừng/Dừng;
   * combo cũ chưa có phím tắt được tự gán F1, F2, F3...
   */
  static fixHotkeys(combos: Combo[], settings: Settings, legacy: Set<string>): void {
    const used = new Set<string>([settings.hotkeys.stop, settings.hotkeys.pause]);
    for (const c of combos) {
      if (c.hotkey && used.has(c.hotkey)) c.hotkey = '';
      if (c.hotkey) used.add(c.hotkey);
    }
    for (const c of combos) {
      if (!c.hotkey && legacy.has(c.id)) {
        const free = HOTKEY_POOL.find((h) => !used.has(h));
        if (free) { c.hotkey = free; used.add(free); }
      }
    }
  }

  async load(): Promise<StoreData> {
    try {
      const raw = (await chrome.storage.local.get(KEY))[KEY];
      if (raw === undefined) {
        const fresh = defaultStore();
        await this.save(fresh);
        return fresh;
      }
      return StorageManager.sanitize(raw);
    } catch (e) {
      if (String(e).includes('Extension context invalidated')) log.warn('Tiện ích vừa được tải lại — hãy tải lại trang game (F5).');
      else log.error(`Không đọc được dữ liệu: ${String(e)}`);
      return defaultStore();
    }
  }

  async save(data: StoreData): Promise<void> {
    try {
      await chrome.storage.local.set({ [KEY]: data });
    } catch (e) {
      if (String(e).includes('Extension context invalidated')) log.warn('Tiện ích vừa được tải lại — hãy tải lại trang game (F5).');
      else log.error(`Không lưu được dữ liệu: ${String(e)}`);
    }
  }

  /** Đọc-sửa-ghi để cập nhật một phần (vd. thống kê) mà không đè dữ liệu khác. */
  async update(fn: (d: StoreData) => void): Promise<StoreData> {
    const d = await this.load();
    fn(d);
    await this.save(d);
    return d;
  }

  onChange(cb: () => void): () => void {
    const h = (c: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && c[KEY]) cb();
    };
    chrome.storage.onChanged.addListener(h);
    return () => chrome.storage.onChanged.removeListener(h);
  }
}
