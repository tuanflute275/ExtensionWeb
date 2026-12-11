import type { DevLensPlugin } from '@core/types';
import { QrcodePopup } from './Popup';

export const qrcodePlugin: DevLensPlugin = {
  metadata: {
    id: 'qrcode',
    name: 'QR Code',
    description:
      'Generate a scannable QR code for the current page, a text selection, or any custom content.',
    version: '1.0.0',
    category: 'productivity',
    icon: 'qr-code',
    keywords: ['qr', 'qrcode', 'barcode', 'scan', 'share'],
    enabledByDefault: true,
  },
  commands: [
    {
      id: 'generate-for-page',
      title: 'QR Code: Generate for this page',
      keywords: ['qr', 'page', 'url', 'link'],
      icon: 'qr-code',
      run: (ctx) => ctx.openPopup('qrcode', { value: ctx.pageUrl }),
    },
    {
      id: 'generate-for-selection',
      title: 'QR Code: Generate for selection',
      keywords: ['qr', 'selection', 'text'],
      icon: 'qr-code',
      run: (ctx) =>
        ctx.openPopup('qrcode', ctx.selectionText ? { value: ctx.selectionText } : undefined),
    },
  ],
  PopupComponent: QrcodePopup,
};
