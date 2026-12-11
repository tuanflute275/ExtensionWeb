import type { DevLensPlugin } from '@core/types';
import { httpStatusDetector } from './detector';
import { HttpStatusPopup } from './Popup';

export const httpStatusPlugin: DevLensPlugin = {
  metadata: {
    id: 'http-status',
    name: 'HTTP Status',
    description: 'Explains HTTP status codes with a full reference table and a searchable browser.',
    version: '1.0.0',
    category: 'network',
    icon: 'alert-circle',
    keywords: ['http', 'status', 'code', 'error', 'response', 'network'],
    enabledByDefault: true,
  },
  detector: httpStatusDetector,
  commands: [
    {
      id: 'http-status-lookup',
      title: 'HTTP Status: Lookup',
      keywords: ['http', 'status', 'code', 'lookup', 'error'],
      icon: 'alert-circle',
      run: (ctx) =>
        ctx.openPopup('http-status', ctx.selectionText ? { value: ctx.selectionText } : undefined),
    },
  ],
  PopupComponent: HttpStatusPopup,
};
