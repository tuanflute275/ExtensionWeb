import type { DevLensPlugin } from '@core/types';
import { jsonDetector } from './detector';
import { JsonPopup } from './Popup';

export const jsonPlugin: DevLensPlugin = {
  metadata: {
    id: 'json',
    name: 'JSON / XML / YAML Viewer',
    description:
      'Detects and validates JSON, XML, and YAML in page text. Beautify, minify, explore as an interactive tree, and export.',
    version: '1.0.0',
    category: 'data',
    icon: 'braces',
    keywords: ['json', 'xml', 'yaml', 'yml', 'tree', 'formatter', 'beautify', 'minify', 'viewer'],
    enabledByDefault: true,
  },
  detector: jsonDetector,
  commands: [
    {
      id: 'json-format',
      title: 'JSON: Format / Beautify',
      keywords: ['json', 'beautify', 'pretty', 'format'],
      icon: 'braces',
      run: (ctx) =>
        ctx.openPopup('json', ctx.selectionText ? { value: ctx.selectionText } : undefined),
    },
    {
      id: 'json-minify',
      title: 'JSON: Minify',
      keywords: ['json', 'minify', 'compact'],
      icon: 'braces',
      run: (ctx) =>
        ctx.openPopup('json', ctx.selectionText ? { value: ctx.selectionText } : undefined),
    },
    {
      id: 'json-open-viewer',
      title: 'JSON: Open Viewer',
      keywords: ['json', 'viewer', 'tree', 'paste'],
      icon: 'braces',
      run: (ctx) => ctx.openPopup('json'),
    },
  ],
  PopupComponent: JsonPopup,
};
