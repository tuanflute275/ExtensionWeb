import type { GameStatus, InputTestResult, LogEntry, ToContent } from '../shared/types';

const MATCH = ['https://daichiennguoique.xyz/*', 'https://*.daichiennguoique.xyz/*'];

type Ack = { ok: boolean; error?: string };

/** Tìm tab game: ưu tiên tab đang active, nếu không lấy tab game đầu tiên. */
export async function findGameTab(): Promise<chrome.tabs.Tab | null> {
  const tabs = await chrome.tabs.query({ url: MATCH });
  return tabs.find((t) => t.active && t.windowId === chrome.windows.WINDOW_ID_CURRENT) ?? tabs.find((t) => t.active) ?? tabs[0] ?? null;
}

async function ensureInjected(tabId: number): Promise<void> {
  try {
    await chrome.tabs.sendMessage(tabId, { type: 'ping' } satisfies ToContent);
  } catch {
    // Tab mở trước khi cài/tải lại extension: chèn content script theo yêu cầu.
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
  }
}

export async function sendToGame<T = unknown>(msg: ToContent): Promise<T | null> {
  const tab = await findGameTab();
  if (!tab?.id) return null;
  try {
    await ensureInjected(tab.id);
    return (await chrome.tabs.sendMessage(tab.id, msg)) as T;
  } catch {
    return null;
  }
}

export async function focusGameTab(): Promise<void> {
  const tab = await findGameTab();
  if (tab?.id) {
    await chrome.tabs.update(tab.id, { active: true });
    if (tab.windowId) await chrome.windows.update(tab.windowId, { focused: true });
  }
}

/**
 * Gửi lệnh vào trang rồi mới chuyển focus sang tab game. Popup sẽ đóng khi mất focus,
 * nên lệnh phải được gửi TRƯỚC; trang tự chờ focus tối đa vài giây rồi mới chạy.
 */
async function queueOnGame(msg: ToContent): Promise<Ack | null> {
  const p = sendToGame<Ack>(msg);
  await new Promise((r) => setTimeout(r, 60));
  await focusGameTab();
  return p;
}

export const getStatus = (): Promise<GameStatus | null> => sendToGame<GameStatus>({ type: 'status' });
export const getLogs = async (): Promise<LogEntry[]> => (await sendToGame<LogEntry[]>({ type: 'logs' })) ?? [];
export const startOnGame = (comboId?: string) => queueOnGame({ type: 'play', comboId, waitFocus: true });
export const testJumpOnGame = () => queueOnGame({ type: 'play-test', waitFocus: true });
export const startRecordOnGame = () => queueOnGame({ type: 'record-start', waitFocus: true });
export const stopRecord = () => sendToGame<{ ok: boolean; name?: string; steps?: number }>({ type: 'record-stop' });
export const stopAll = () => sendToGame({ type: 'stop' });
export const pauseResume = (paused: boolean) => sendToGame({ type: paused ? 'resume' : 'pause' });
export const testInput = () => sendToGame<InputTestResult>({ type: 'test-input' });
