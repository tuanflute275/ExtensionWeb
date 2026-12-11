/**
 * The MV3 service worker. Deliberately thin: it never imports the plugin system or React —
 * plugins run inside the content script / popup / options page, not here. This file only
 * owns things that require a background context: context menus, the extension's global
 * keyboard commands, cross-tab message routing, and first-install setup.
 */
import { DEFAULT_SETTINGS, SETTINGS_KEY } from '@core/settings';
import { StorageService } from '@core/StorageService';
import { onRuntimeMessage, sendTabMessage } from '@core/Messaging';

const storage = new StorageService();

const MENU_ROOT = 'devlens-root';
const MENU_GENERATE_SELECTOR = 'devlens-generate-selector';
const MENU_TOGGLE_TOOLBAR = 'devlens-toggle-toolbar';
const MENU_OPEN_PALETTE = 'devlens-open-palette';

chrome.runtime.onInstalled.addListener((details) => {
  void initializeDefaultSettings();
  createContextMenus();
  if (details.reason === 'install') {
    void chrome.runtime.openOptionsPage();
  }
});

async function initializeDefaultSettings(): Promise<void> {
  const existing = await storage.get<typeof DEFAULT_SETTINGS | undefined>(SETTINGS_KEY, undefined);
  if (!existing) {
    await storage.set(SETTINGS_KEY, DEFAULT_SETTINGS);
  }
}

function createContextMenus(): void {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: MENU_ROOT, title: 'DevLens', contexts: ['all'] });
    chrome.contextMenus.create({
      id: MENU_GENERATE_SELECTOR,
      parentId: MENU_ROOT,
      title: 'Generate Selector for this element',
      contexts: ['all'],
    });
    chrome.contextMenus.create({
      id: MENU_OPEN_PALETTE,
      parentId: MENU_ROOT,
      title: 'Open Command Palette',
      contexts: ['all'],
    });
    chrome.contextMenus.create({
      id: MENU_TOGGLE_TOOLBAR,
      parentId: MENU_ROOT,
      title: 'Show / Hide Toolbar',
      contexts: ['all'],
    });
  });
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab?.id) return;
  switch (info.menuItemId) {
    case MENU_GENERATE_SELECTOR:
      void sendTabMessage(tab.id, {
        type: 'devlens/context-menu/generate-selector',
        targetSelectorId: '',
      });
      break;
    case MENU_OPEN_PALETTE:
      void sendTabMessage(tab.id, { type: 'devlens/command-palette/toggle' });
      break;
    case MENU_TOGGLE_TOOLBAR:
      void sendTabMessage(tab.id, { type: 'devlens/toolbar/toggle' });
      break;
    default:
      break;
  }
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (!tab?.id) return;
  if (command === 'toggle-command-palette') {
    void sendTabMessage(tab.id, { type: 'devlens/command-palette/toggle' });
  } else if (command === 'toggle-toolbar') {
    void sendTabMessage(tab.id, { type: 'devlens/toolbar/toggle' });
  }
});

onRuntimeMessage((message, _sender, sendResponse) => {
  if (message.type === 'devlens/settings/open') {
    void chrome.runtime.openOptionsPage();
    sendResponse({ ok: true, data: undefined });
    return true;
  }
  if (message.type === 'devlens/ping') {
    sendResponse({ ok: true, data: 'pong' });
    return true;
  }
  return false;
});
