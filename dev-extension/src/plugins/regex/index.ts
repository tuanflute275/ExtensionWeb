import type { DevLensPlugin } from '@core/types';
import { regexDetector } from './detector';
import { RegexPopup } from './Popup';

export const regexPlugin: DevLensPlugin = {
  metadata: {
    id: 'regex',
    name: 'Regex Tester',
    description:
      'Test JavaScript regular expressions against sample text with live match highlighting and replace preview.',
    version: '1.0.0',
    category: 'data',
    icon: 'regex',
    keywords: ['regex', 'regexp', 'pattern', 'match', 'test', 'replace'],
    enabledByDefault: true,
  },
  detector: regexDetector,
  commands: [
    {
      id: 'regex-test',
      title: 'Regex: Test',
      keywords: ['regex', 'test', 'pattern'],
      icon: 'regex',
      run: (ctx) =>
        ctx.openPopup('regex', ctx.selectionText ? { value: ctx.selectionText } : undefined),
    },
    {
      id: 'regex-open-tester',
      title: 'Regex: Open Tester',
      keywords: ['regex', 'tester', 'open'],
      icon: 'regex',
      run: (ctx) => ctx.openPopup('regex'),
    },
  ],
  PopupComponent: RegexPopup,
};
