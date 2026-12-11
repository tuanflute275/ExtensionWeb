import type { DevLensPlugin } from '@core/types';
import { SelectorPopup } from './Popup';

export const selectorPlugin: DevLensPlugin = {
  metadata: {
    id: 'selector',
    name: 'Selector Generator',
    description:
      'Pick any element and get ranked CSS/XPath selectors with quality scores, plus Playwright, Cypress, Selenium and more snippets. Tip: Alt + right-click.',
    version: '1.0.0',
    category: 'testing',
    icon: 'mouse-pointer',
    keywords: ['selector', 'css', 'xpath', 'locator', 'playwright', 'cypress', 'selenium', 'qa'],
    enabledByDefault: true,
  },
  commands: [
    {
      id: 'selector-generate',
      title: 'Selector: Generate for element',
      keywords: ['selector', 'locator', 'xpath', 'css', 'pick'],
      icon: 'mouse-pointer',
      run: (ctx) => ctx.openPopup('selector'),
    },
  ],
  PopupComponent: SelectorPopup,
};
