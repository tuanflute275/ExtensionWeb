import type { DevLensPlugin } from '@core/types';
import { base64Detector } from './detector';
import { Base64Popup } from './Popup';

export const base64Plugin: DevLensPlugin = {
  metadata: {
    id: 'base64',
    name: 'Base64',
    description:
      'Encode and decode Base64 text, with automatic image preview for embedded image payloads.',
    version: '1.0.0',
    category: 'encoding',
    icon: 'type',
    keywords: ['base64', 'encode', 'decode', 'atob', 'btoa', 'data uri'],
    enabledByDefault: true,
  },
  detector: base64Detector,
  commands: [
    {
      id: 'base64-encode',
      title: 'Base64: Encode',
      keywords: ['base64', 'encode', 'btoa'],
      icon: 'type',
      run: (ctx) =>
        ctx.openPopup('base64', ctx.selectionText ? { value: ctx.selectionText } : undefined),
    },
    {
      id: 'base64-decode',
      title: 'Base64: Decode',
      keywords: ['base64', 'decode', 'atob'],
      icon: 'type',
      run: (ctx) =>
        ctx.openPopup('base64', ctx.selectionText ? { value: ctx.selectionText } : undefined),
    },
  ],
  PopupComponent: Base64Popup,
};
