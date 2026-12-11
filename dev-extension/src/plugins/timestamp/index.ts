import type { DevLensPlugin } from '@core/types';
import { timestampDetector } from './detector';
import { TimestampPopup } from './Popup';

export const timestampPlugin: DevLensPlugin = {
  metadata: {
    id: 'timestamp',
    name: 'Timestamp',
    description:
      'Convert between Unix seconds, Unix milliseconds, ISO 8601, UTC, local time, and relative ("3 days ago") formats.',
    version: '1.0.0',
    category: 'time',
    icon: 'clock',
    keywords: ['timestamp', 'unix', 'epoch', 'date', 'time', 'iso', 'utc'],
    enabledByDefault: true,
  },
  detector: timestampDetector,
  commands: [
    {
      id: 'timestamp-now',
      title: 'Timestamp: Now',
      keywords: ['timestamp', 'now', 'epoch', 'current'],
      icon: 'clock',
      run: (ctx) => ctx.openPopup('timestamp', { value: String(Date.now()) }),
    },
    {
      id: 'timestamp-convert',
      title: 'Timestamp: Convert',
      keywords: ['timestamp', 'convert', 'unix', 'iso'],
      icon: 'clock',
      run: (ctx) =>
        ctx.openPopup('timestamp', ctx.selectionText ? { value: ctx.selectionText } : undefined),
    },
  ],
  PopupComponent: TimestampPopup,
};
