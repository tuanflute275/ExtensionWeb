import { useCallback } from 'react';
import type { DetectableDataType } from '@core/types';
import { addClipboardHistoryEntry } from '@utils/clipboardHistory';
import { useToast } from '@components/ui/Toast';
import { useCoreServices } from './CoreServicesContext';

/** Copies text to the clipboard, shows a toast, and records the value in Clipboard History. */
export function useClipboard(): {
  copy: (
    text: string,
    meta?: { dataType?: DetectableDataType; pluginId?: string },
  ) => Promise<void>;
} {
  const { storage } = useCoreServices();
  const { show } = useToast();

  const copy = useCallback(
    async (text: string, meta?: { dataType?: DetectableDataType; pluginId?: string }) => {
      try {
        await navigator.clipboard.writeText(text);
        show('Copied to clipboard', 'success');
      } catch {
        show('Copy failed — clipboard permission denied', 'danger');
        return;
      }
      void addClipboardHistoryEntry(storage, {
        value: text,
        dataType: meta?.dataType ?? 'text',
        pluginId: meta?.pluginId,
        pageUrl: window.location.href,
      });
    },
    [storage, show],
  );

  return { copy };
}
