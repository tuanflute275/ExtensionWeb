import type { DevLensPlugin } from '@core/types';
import { uuidDetector } from './detector';
import { UuidPopup } from './Popup';

export const uuidPlugin: DevLensPlugin = {
  metadata: {
    id: 'uuid',
    name: 'UUID / NanoID',
    description:
      'Generate UUID v4, time-ordered UUID v7, and NanoID. Detects UUID, GUID, MongoDB ObjectId.',
    version: '1.0.0',
    category: 'data',
    icon: 'fingerprint',
    keywords: ['uuid', 'guid', 'nanoid', 'mongo', 'objectid', 'identifier'],
    enabledByDefault: true,
  },
  detector: uuidDetector,
  commands: [
    {
      id: 'generate-uuid-v4',
      title: 'Generate UUID v4',
      keywords: ['uuid', 'random', 'guid'],
      icon: 'fingerprint',
      run: (ctx) => ctx.openPopup('uuid'),
    },
    {
      id: 'generate-uuid-v7',
      title: 'Generate UUID v7 (time-ordered)',
      keywords: ['uuid', 'sortable', 'time-ordered'],
      icon: 'fingerprint',
      run: (ctx) => ctx.openPopup('uuid'),
    },
    {
      id: 'generate-nanoid',
      title: 'Generate NanoID',
      keywords: ['nanoid', 'short id'],
      icon: 'fingerprint',
      run: (ctx) => ctx.openPopup('uuid'),
    },
  ],
  PopupComponent: UuidPopup,
};
