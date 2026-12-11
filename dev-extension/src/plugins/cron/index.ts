import type { DevLensPlugin } from '@core/types';
import { cronDetector } from './detector';
import { CronPopup } from './Popup';

export const cronPlugin: DevLensPlugin = {
  metadata: {
    id: 'cron',
    name: 'Cron',
    description:
      'Explain cron expressions in plain English and preview their next scheduled run times.',
    version: '1.0.0',
    category: 'time',
    icon: 'calendar-clock',
    keywords: ['cron', 'crontab', 'schedule', 'job', 'scheduler'],
    enabledByDefault: true,
  },
  detector: cronDetector,
  commands: [
    {
      id: 'cron-explain',
      title: 'Cron: Explain',
      keywords: ['cron', 'schedule', 'explain', 'crontab'],
      icon: 'calendar-clock',
      run: (ctx) =>
        ctx.openPopup('cron', ctx.selectionText ? { value: ctx.selectionText } : undefined),
    },
  ],
  PopupComponent: CronPopup,
};
