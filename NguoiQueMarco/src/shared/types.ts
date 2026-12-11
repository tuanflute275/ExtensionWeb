export type ActionId =
  | 'left' | 'right' | 'jump' | 'dash' | 'attack' | 'block'
  | 'skill1' | 'skill2' | 'ultimate' | 'charge' | 'tag' | 'lucky'
  | 'settings' | 'pause' | 'fullscreen' | 'mute' | 'guide';

/** Tham chiếu phím: `action:jump` (theo cài đặt phím) hoặc `code:KeyX` (phím cố định). */
export type KeyRef = string;

export type StepType = 'keyDown' | 'keyUp' | 'tap' | 'hold' | 'wait' | 'chord' | 'simultaneous' | 'combo';

export type ComboCategory = 'basic' | 'attack' | 'dash' | 'air' | 'skill' | 'ultimate' | 'defense' | 'chain' | 'custom';

export interface ComboStep {
  id: string;
  type: StepType;
  keys: KeyRef[];
  /** Chỉ dùng khi type = 'combo': ID combo được chạy ở bước này. */
  comboId?: string;
  holdMs: number;
  waitMs: number;
  enabled: boolean;
}

export interface Combo {
  id: string;
  name: string;
  description: string;
  category: ComboCategory;
  steps: ComboStep[];
  repeat: number;
  createdAt: number;
  updatedAt: number;
  /** Chỉ true khi người dùng đã tự thử trên game và xác nhận. */
  verified: boolean;
  /** Combo mẫu đi kèm extension. */
  sample: boolean;
  /** Phím tắt riêng của combo (vd. "F1", "Alt+Digit1"); chuỗi rỗng = chưa gán. */
  hotkey: string;
}

export interface KeyBinding {
  /** Phím duy nhất mà extension gửi đi (KeyboardEvent.code). */
  primary: string;
  /** Phím phụ của game — chỉ để hiển thị/lưu, KHÔNG bao giờ được gửi cùng lúc. */
  alt: string[];
}
export type KeyMap = Record<ActionId, KeyBinding>;

export type FighterId = 'fire' | 'water' | 'earth' | 'wood' | 'metal';

export type CompatState = 'unknown' | 'confirmed' | 'rejected';

export interface Settings {
  speed: number;
  extraDelayMs: number;
  holdScale: number;
  jitterPct: number;
  autoLoop: boolean;
  loopGapMs: number;
  maxLoopSeconds: number;
  minKeyIntervalMs: number;
  hotkeys: { stop: string; pause: string };
  selectedComboId: string | null;
  floatingControl: boolean;
  requireFocus: boolean;
  floating: { x: number | null; y: number | null; collapsed: boolean };
  compat: CompatState;
  /** Nhân vật đang chơi: F1/F2/F3 thuộc về ba combo của nhân vật này. */
  fighter: FighterId;
}

export interface Stats {
  totalRuns: number;
  completed: number;
  stopped: number;
  errors: number;
  totalMs: number;
  lastComboId: string | null;
  lastRunAt: number | null;
}

export interface StoreData {
  version: number;
  keyMap: KeyMap;
  settings: Settings;
  combos: Combo[];
  stats: Stats;
}

export type EngineState = 'ready' | 'running' | 'paused' | 'stopping' | 'completed' | 'error';

export type StopReason =
  | 'user' | 'hotkey' | 'blur' | 'hidden' | 'timeout' | 'error' | 'game-closed' | 'navigate';

export interface Progress {
  state: EngineState;
  comboId: string | null;
  comboName: string | null;
  stepIndex: number;
  stepTotal: number;
  iteration: number;
  iterationsTotal: number;
  startedAt: number | null;
  estimatedMs: number;
  currentType: StepType | null;
  currentCodes: string[];
  lastError: string | null;
  lastStopReason: StopReason | null;
}

export interface RunResult {
  outcome: 'completed' | 'stopped' | 'error';
  iterations: number;
  ms: number;
  error?: string;
  reason?: StopReason;
}

export interface GameStatus {
  connected: true;
  onSite: boolean;
  gameDetected: boolean;
  ready: boolean;
  focused: boolean;
  visible: boolean;
  typing: boolean;
  progress: Progress;
  recording: boolean;
  recordedEvents: number;
}

export interface LogEntry { t: number; level: 'debug' | 'info' | 'warn' | 'error'; msg: string }

export interface InputTestResult {
  sent: boolean;
  received: boolean;
  isTrusted: boolean | null;
  error?: string;
}

export type ToContent =
  | { type: 'ping' }
  | { type: 'status' }
  | { type: 'logs' }
  | { type: 'play'; comboId?: string; waitFocus?: boolean }
  | { type: 'play-test'; waitFocus?: boolean }
  | { type: 'stop' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'test-input' }
  | { type: 'record-start'; waitFocus?: boolean }
  | { type: 'record-stop' };

export type ToBackground =
  | { type: 'report'; progress: Progress; recording: boolean }
  | { type: 'get-states' }
  | { type: 'stop-all' };
