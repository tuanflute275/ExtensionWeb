import type { DevLensPlugin } from '@core/types';
import { LoremPopup } from './Popup';

export const loremPlugin: DevLensPlugin = {
  metadata: {
    id: 'lorem',
    name: 'Lorem Ipsum',
    description:
      'Generate classic Lorem Ipsum placeholder text as words, sentences, or paragraphs.',
    version: '1.0.0',
    category: 'productivity',
    icon: 'type',
    keywords: ['lorem', 'ipsum', 'placeholder', 'filler', 'dummy text'],
    enabledByDefault: true,
  },
  commands: [
    {
      id: 'generate-paragraphs',
      title: 'Lorem Ipsum: Generate Paragraphs',
      keywords: ['lorem', 'paragraphs', 'placeholder'],
      icon: 'type',
      run: (ctx) => ctx.openPopup('lorem', { value: 'paragraphs' }),
    },
    {
      id: 'generate-sentences',
      title: 'Lorem Ipsum: Generate Sentences',
      keywords: ['lorem', 'sentences', 'placeholder'],
      icon: 'type',
      run: (ctx) => ctx.openPopup('lorem', { value: 'sentences' }),
    },
    {
      id: 'generate-words',
      title: 'Lorem Ipsum: Generate Words',
      keywords: ['lorem', 'words', 'placeholder'],
      icon: 'type',
      run: (ctx) => ctx.openPopup('lorem', { value: 'words' }),
    },
  ],
  PopupComponent: LoremPopup,
};
