import type { DevLensPlugin } from '@core/types';
import { jwtDetector } from './detector';
import { JwtPopup } from './Popup';

export const jwtPlugin: DevLensPlugin = {
  metadata: {
    id: 'jwt',
    name: 'JWT Decoder',
    description:
      'Decode JSON Web Tokens (header, payload, expiry). Detects JWTs on the page. Never verifies or sends the token anywhere.',
    version: '1.0.0',
    category: 'security',
    icon: 'key',
    keywords: ['jwt', 'token', 'bearer', 'auth', 'decode', 'claims'],
    enabledByDefault: true,
  },
  detector: jwtDetector,
  commands: [
    {
      id: 'jwt-decode',
      title: 'JWT: Decode',
      keywords: ['jwt', 'decode', 'token'],
      icon: 'key',
      run: (ctx) =>
        ctx.openPopup('jwt', ctx.selectionText ? { value: ctx.selectionText } : undefined),
    },
  ],
  PopupComponent: JwtPopup,
};
