/**
 * Holds the element the user last right-clicked, so that by the time the
 * "DevLens: Generate Selector" context-menu click round-trips through the
 * background service worker and back, we still know which element to target
 * (chrome.contextMenus does not pass the clicked DOM node — only serializable
 * info like linkUrl/selectionText — so the content script must remember it).
 */
let lastTarget: Element | null = null;

export function setLastContextMenuTarget(element: Element | null): void {
  lastTarget = element;
}

export function getLastContextMenuTarget(): Element | null {
  return lastTarget;
}
