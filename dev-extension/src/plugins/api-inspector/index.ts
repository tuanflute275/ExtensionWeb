import type { DevLensPlugin } from '@core/types';
import { ApiInspectorPopup } from './Popup';
import { clearApiCaptures } from './store';

export const apiInspectorPlugin: DevLensPlugin = {
  metadata: {
    id: 'api-inspector',
    name: 'API Inspector',
    description:
      'Captures fetch/XHR requests made by the page. Inspect headers and bodies, replay, copy as cURL/fetch/axios, export HAR.',
    version: '1.0.0',
    category: 'network',
    icon: 'activity',
    keywords: ['api', 'network', 'fetch', 'xhr', 'request', 'har', 'curl', 'replay'],
    enabledByDefault: true,
  },
  commands: [
    {
      id: 'api-inspector-open',
      title: 'API Inspector: Open',
      keywords: ['api', 'network', 'requests', 'har'],
      icon: 'activity',
      run: (ctx) => ctx.openPopup('api-inspector'),
    },
    {
      id: 'api-inspector-clear',
      title: 'API Inspector: Clear captured requests',
      keywords: ['api', 'clear', 'reset'],
      icon: 'activity',
      run: async (ctx) => {
        await clearApiCaptures(ctx.services.storage);
      },
    },
  ],
  PopupComponent: ApiInspectorPopup,
};
