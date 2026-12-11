import { sendTabMessage } from '@core/Messaging';
import type { RuntimeMessage } from '@core/Messaging';

async function getActiveTabId(): Promise<number | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab?.id ?? null;
}

/** Relays a message to the active tab's content script — used by the popup, which has no
 *  content script of its own to talk to directly. */
export async function sendToActiveTab(message: RuntimeMessage): Promise<void> {
  const tabId = await getActiveTabId();
  if (tabId === null) return;
  await sendTabMessage(tabId, message);
}
