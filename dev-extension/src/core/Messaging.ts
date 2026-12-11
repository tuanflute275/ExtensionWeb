import type { ApiCaptureEntry, ClipboardHistoryEntry } from './types';

/**
 * Typed message envelope for chrome.runtime cross-context messaging
 * (content-script <-> background <-> popup/options). Keeping this as a single
 * discriminated union means adding a new message never risks colliding tags.
 */
export type RuntimeMessage =
  | { type: 'devlens/api-inspector/capture'; entry: ApiCaptureEntry }
  | { type: 'devlens/clipboard/write'; text: string }
  | { type: 'devlens/clipboard-history/add'; entry: ClipboardHistoryEntry }
  | { type: 'devlens/clipboard-history/get' }
  | { type: 'devlens/clipboard-history/clear' }
  | { type: 'devlens/context-menu/generate-selector'; targetSelectorId: string }
  | { type: 'devlens/command/run'; commandId: string }
  | { type: 'devlens/toolbar/toggle' }
  | { type: 'devlens/command-palette/toggle' }
  | { type: 'devlens/settings/open' }
  | { type: 'devlens/ping' };

export type RuntimeResponse<T = unknown> = { ok: true; data: T } | { ok: false; error: string };

export function sendRuntimeMessage<T = unknown>(
  message: RuntimeMessage,
): Promise<RuntimeResponse<T>> {
  return new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage(message, (response: RuntimeResponse<T> | undefined) => {
        const err = chrome.runtime.lastError;
        if (err) {
          resolve({ ok: false, error: err.message ?? 'Unknown messaging error' });
          return;
        }
        resolve(response ?? { ok: true, data: undefined as T });
      });
    } catch (error) {
      resolve({ ok: false, error: error instanceof Error ? error.message : String(error) });
    }
  });
}

export function sendTabMessage<T = unknown>(
  tabId: number,
  message: RuntimeMessage,
): Promise<RuntimeResponse<T>> {
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, message, (response: RuntimeResponse<T> | undefined) => {
      const err = chrome.runtime.lastError;
      if (err) {
        resolve({ ok: false, error: err.message ?? 'Unknown messaging error' });
        return;
      }
      resolve(response ?? { ok: true, data: undefined as T });
    });
  });
}

export type RuntimeMessageHandler = (
  message: RuntimeMessage,
  sender: chrome.runtime.MessageSender,
  sendResponse: (response: RuntimeResponse) => void,
) => boolean | void;

/** Registers a handler and returns the unsubscribe function. */
export function onRuntimeMessage(handler: RuntimeMessageHandler): () => void {
  const listener: Parameters<typeof chrome.runtime.onMessage.addListener>[0] = (
    message,
    sender,
    sendResponse,
  ) => handler(message as RuntimeMessage, sender, sendResponse);
  chrome.runtime.onMessage.addListener(listener);
  return () => chrome.runtime.onMessage.removeListener(listener);
}
