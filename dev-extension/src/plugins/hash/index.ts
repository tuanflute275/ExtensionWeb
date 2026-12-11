import type { DevLensPlugin } from '@core/types';
import { hashDetector } from './detector';
import { HashPopup } from './Popup';

export const hashPlugin: DevLensPlugin = {
  metadata: {
    id: 'hash',
    name: 'Hash',
    description:
      'Generate MD5, SHA-1, and SHA-256 digests from any text, and detect hash-looking hex strings on the page.',
    version: '1.0.0',
    category: 'security',
    icon: 'hash',
    keywords: ['md5', 'sha1', 'sha256', 'hash', 'checksum', 'digest'],
    enabledByDefault: true,
  },
  detector: hashDetector,
  commands: [
    {
      id: 'hash-md5',
      title: 'Hash: MD5',
      keywords: ['md5', 'hash', 'checksum'],
      icon: 'hash',
      run: (ctx) =>
        ctx.openPopup('hash', ctx.selectionText ? { value: ctx.selectionText } : undefined),
    },
    {
      id: 'hash-sha1',
      title: 'Hash: SHA-1',
      keywords: ['sha1', 'hash', 'checksum'],
      icon: 'hash',
      run: (ctx) =>
        ctx.openPopup('hash', ctx.selectionText ? { value: ctx.selectionText } : undefined),
    },
    {
      id: 'hash-sha256',
      title: 'Hash: SHA-256',
      keywords: ['sha256', 'hash', 'checksum'],
      icon: 'hash',
      run: (ctx) =>
        ctx.openPopup('hash', ctx.selectionText ? { value: ctx.selectionText } : undefined),
    },
    {
      id: 'hash-open-tool',
      title: 'Hash: Open Tool',
      keywords: ['hash', 'tool', 'digest'],
      icon: 'hash',
      run: (ctx) => ctx.openPopup('hash'),
    },
  ],
  PopupComponent: HashPopup,
};
