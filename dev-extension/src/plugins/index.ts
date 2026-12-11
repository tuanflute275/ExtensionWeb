import type { DevLensPlugin, IPluginManager } from '@core/types';
import { apiInspectorPlugin } from './api-inspector';
import { base64Plugin } from './base64';
import { clipboardHistoryPlugin } from './clipboard-history';
import { colorPlugin } from './color';
import { cronPlugin } from './cron';
import { hashPlugin } from './hash';
import { httpStatusPlugin } from './http-status';
import { jsonPlugin } from './json';
import { jwtPlugin } from './jwt';
import { loremPlugin } from './lorem';
import { qrcodePlugin } from './qrcode';
import { regexPlugin } from './regex';
import { selectorPlugin } from './selector';
import { sqlPlugin } from './sql';
import { timestampPlugin } from './timestamp';
import { uuidPlugin } from './uuid';

/**
 * The only file that imports every plugin module. Core never imports this file —
 * each entry point (content script, popup, options page) is the one that calls
 * registerAllPlugins() during bootstrap, so adding a new plugin means adding one
 * line here and nothing in `core`.
 */
export const ALL_PLUGINS: readonly DevLensPlugin[] = [
  jsonPlugin,
  jwtPlugin,
  selectorPlugin,
  apiInspectorPlugin,
  base64Plugin,
  uuidPlugin,
  timestampPlugin,
  colorPlugin,
  hashPlugin,
  regexPlugin,
  sqlPlugin,
  cronPlugin,
  httpStatusPlugin,
  qrcodePlugin,
  loremPlugin,
  clipboardHistoryPlugin,
];

export function registerAllPlugins(pluginManager: IPluginManager): void {
  for (const plugin of ALL_PLUGINS) {
    pluginManager.register(plugin);
  }
}
