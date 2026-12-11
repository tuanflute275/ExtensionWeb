import type { Progress, ToBackground, ToContent } from '../shared/types';

/**
 * Service worker: chỉ điều phối nhẹ. KHÔNG chạy bộ lập lịch combo (MV3 có thể tạm dừng service worker);
 * toàn bộ thời gian nhấn/nhả nằm trong content script.
 *  - Theo dõi trạng thái từng tab game (do content script báo về) và hiển thị trên biểu tượng.
 *  - Phím tắt toàn cục "Dừng khẩn cấp" (chrome.commands).
 *  - Chèn content script vào các tab game đã mở sẵn khi cài/cập nhật extension.
 */
const GAME_MATCH = ['https://daichiennguoique.xyz/*', 'https://*.daichiennguoique.xyz/*'];

interface TabState { progress: Progress; recording: boolean; at: number }
const states = new Map<number, TabState>();

function badge(tabId: number, s: TabState | undefined): void {
  let text = '';
  let color = '#22c55e';
  if (s?.recording) { text = 'REC'; color = '#f43f5e'; }
  else if (s?.progress.state === 'running') text = '▶';
  else if (s?.progress.state === 'paused') { text = '❚❚'; color = '#fbbf24'; }
  else if (s?.progress.state === 'stopping') { text = '…'; color = '#f43f5e'; }
  void chrome.action.setBadgeText({ tabId, text }).catch(() => undefined);
  void chrome.action.setBadgeBackgroundColor({ tabId, color }).catch(() => undefined);
}

async function gameTabs(): Promise<chrome.tabs.Tab[]> {
  return chrome.tabs.query({ url: GAME_MATCH });
}

async function stopAll(): Promise<void> {
  for (const tab of await gameTabs()) {
    if (tab.id !== undefined) void chrome.tabs.sendMessage(tab.id, { type: 'stop' } satisfies ToContent).catch(() => undefined);
  }
}

chrome.runtime.onMessage.addListener((msg: ToBackground, sender, sendResponse) => {
  if (msg.type === 'report' && sender.tab?.id !== undefined) {
    const s: TabState = { progress: msg.progress, recording: msg.recording, at: Date.now() };
    states.set(sender.tab.id, s);
    badge(sender.tab.id, s);
    return false;
  }
  if (msg.type === 'get-states') {
    sendResponse([...states.entries()].map(([tabId, s]) => ({ tabId, ...s })));
    return false;
  }
  if (msg.type === 'stop-all') {
    void stopAll().then(() => sendResponse({ ok: true }));
    return true;
  }
  return false;
});

chrome.commands.onCommand.addListener((cmd) => { if (cmd === 'stop-all') void stopAll(); });

chrome.runtime.onInstalled.addListener(async () => {
  for (const tab of await gameTabs()) {
    if (tab.id === undefined) continue;
    try { await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] }); } catch { /* tab không cho chèn */ }
  }
});

chrome.tabs.onRemoved.addListener((tabId) => { states.delete(tabId); });
chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status === 'loading') { states.delete(tabId); badge(tabId, undefined); } // điều hướng/tải lại: xóa trạng thái cũ
});
