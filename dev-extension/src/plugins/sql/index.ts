import type { DevLensPlugin } from '@core/types';
import { sqlDetector } from './detector';
import { SqlPopup } from './Popup';

export const sqlPlugin: DevLensPlugin = {
  metadata: {
    id: 'sql',
    name: 'SQL Formatter',
    description:
      'Beautify, minify, and uppercase keywords of SQL statements. Detects SQL on the page.',
    version: '1.0.0',
    category: 'data',
    icon: 'database',
    keywords: ['sql', 'query', 'format', 'beautify', 'database'],
    enabledByDefault: true,
  },
  detector: sqlDetector,
  commands: [
    {
      id: 'sql-format',
      title: 'SQL: Format',
      keywords: ['sql', 'beautify', 'format'],
      icon: 'database',
      run: (ctx) =>
        ctx.openPopup('sql', ctx.selectionText ? { value: ctx.selectionText } : undefined),
    },
  ],
  PopupComponent: SqlPopup,
};
