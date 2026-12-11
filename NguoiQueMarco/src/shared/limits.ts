/** Giới hạn an toàn cứng, người dùng không thể vượt qua. */
export const LIMITS = {
  /** Không bao giờ giữ một phím lâu hơn mức này (kể cả bước "Nhấn phím" không có bước nhả). */
  MAX_HOLD_MS: 3500, // Lucky (phím 7) cần giữ ~3 giây theo Hướng dẫn của game
  /** Game đọc phím theo khung hình (~16ms); giữ ngắn hơn có thể bị bỏ sót. */
  MIN_HOLD_MS: 25,
  MAX_WAIT_MS: 5000,
  MAX_STEPS: 100,
  MAX_RUN_SECONDS: 300,
  ABS_MIN_KEY_INTERVAL_MS: 20,
  MAX_REPEAT: 99,
  MAX_COMBOS: 200,
  MAX_IMPORT_BYTES: 1_000_000,
  MAX_RECORD_EVENTS: 400,
  MAX_RECORD_SECONDS: 60,
  /** Khoảng cách giữa các phím khi nhấn tổ hợp. */
  CHORD_GAP_MS: 20,
} as const;

export const clamp = (v: number, lo: number, hi: number): number =>
  Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo;
