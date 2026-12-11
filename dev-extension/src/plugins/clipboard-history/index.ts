import type { DevLensPlugin } from '@core/types';
import { clearClipboardHistory } from '@utils/clipboardHistory';
import { ClipboardHistoryPopup } from './Popup';

export const clipboardHistoryPlugin: DevLensPlugin = {
  metadata: {
    id: 'clipboard-history',
    name: 'Clipboard History',
    description: 'Browse, search, and manage everything DevLens has copied to your clipboard.',
    version: '1.0.0',
    category: 'productivity',
    icon: 'clipboard-list',
    keywords: ['clipboard', 'history', 'copy', 'paste'],
    enabledByDefault: true,
  },
  commands: [
    {
      id: 'open',
      title: 'Clipboard History: Open',
      keywords: ['clipboard', 'history', 'open'],
      icon: 'clipboard-list',
      run: (ctx) => ctx.openPopup('clipboard-history'),
    },
    {
      id: 'clear-all',
      title: 'Clipboard History: Clear All',
      keywords: ['clipboard', 'clear', 'delete', 'reset'],
      icon: 'clipboard-list',
      run: async (ctx) => {
        await clearClipboardHistory(ctx.services.storage);
      },
    },
  ],
  PopupComponent: ClipboardHistoryPopup,
};
