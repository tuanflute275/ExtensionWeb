import { useEffect } from 'react';

/**
 * Parses combos like "ctrl+shift+p" or "mod+k" ("mod" = Cmd on macOS, Ctrl elsewhere)
 * and invokes `callback` on keydown, calling preventDefault so the page/browser default
 * doesn't fire alongside DevLens's own shortcut.
 */
export function useHotkey(combo: string, callback: (event: KeyboardEvent) => void): void {
  useEffect(() => {
    const parts = combo
      .toLowerCase()
      .split('+')
      .map((p) => p.trim());
    const key = parts[parts.length - 1];
    const isMac = /mac/i.test(navigator.platform);
    const isMod = parts.includes('mod');
    const needsCtrl = isMod ? !isMac : parts.includes('ctrl');
    const needsMeta = isMod ? isMac : parts.includes('meta') || parts.includes('cmd');
    const needsShift = parts.includes('shift');
    const needsAlt = parts.includes('alt');

    function handler(event: KeyboardEvent): void {
      if (event.key.toLowerCase() !== key) return;
      if (
        event.ctrlKey === needsCtrl &&
        event.metaKey === needsMeta &&
        event.shiftKey === needsShift &&
        event.altKey === needsAlt
      ) {
        event.preventDefault();
        callback(event);
      }
    }

    window.addEventListener('keydown', handler, true);
    return () => window.removeEventListener('keydown', handler, true);
  }, [combo, callback]);
}
