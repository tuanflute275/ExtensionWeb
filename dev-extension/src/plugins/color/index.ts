import type { DevLensPlugin } from '@core/types';
import { colorDetector } from './detector';
import { ColorPopup } from './Popup';

export const colorPlugin: DevLensPlugin = {
  metadata: {
    id: 'color',
    name: 'Color',
    description:
      'Inspect HEX/RGB/HSL/HSV values, preview swatches, and find the nearest Tailwind color on the page.',
    version: '1.0.0',
    category: 'productivity',
    icon: 'palette',
    keywords: ['color', 'hex', 'rgb', 'hsl', 'hsv', 'tailwind', 'palette', 'swatch'],
    enabledByDefault: true,
  },
  detector: colorDetector,
  commands: [
    {
      id: 'color-picker',
      title: 'Color: Picker',
      keywords: ['color', 'picker', 'swatch'],
      icon: 'palette',
      run: (ctx) => ctx.openPopup('color'),
    },
  ],
  PopupComponent: ColorPopup,
};
