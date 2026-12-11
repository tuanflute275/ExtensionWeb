import { defineManifest } from '@crxjs/vite-plugin';
import pkg from './package.json';

/**
 * Single source of truth for the extension manifest.
 * @crxjs/vite-plugin turns this into a fully-resolved manifest.json at build time
 * (content-script/background paths are rewritten to the built asset paths automatically).
 */
export default defineManifest({
  manifest_version: 3,
  name: 'DevLens — Developer Swiss Army Knife',
  description:
    'Universal inspector, selector generator, API inspector, JSON/JWT/SQL/Regex/Color/Hash tools and more — for engineers, QA, DevOps and Security.',
  version: pkg.version,
  icons: {
    16: 'public/icons/icon16.png',
    48: 'public/icons/icon48.png',
    128: 'public/icons/icon128.png',
  },
  action: {
    default_popup: 'src/popup/index.html',
    default_icon: {
      16: 'public/icons/icon16.png',
      48: 'public/icons/icon48.png',
      128: 'public/icons/icon128.png',
    },
  },
  options_page: 'src/options/index.html',
  background: {
    service_worker: 'src/background/index.ts',
    type: 'module',
  },
  content_scripts: [
    {
      matches: ['http://*/*', 'https://*/*', 'file:///*'],
      js: ['src/content/index.tsx'],
      run_at: 'document_idle',
      all_frames: false,
    },
    {
      // Runs in the page's own JS context (not the isolated content-script world) so it can
      // patch the page's real `window.fetch`/`XMLHttpRequest` for the API Inspector plugin.
      // Requires Chrome 111+ (see minimum_chrome_version below).
      matches: ['http://*/*', 'https://*/*'],
      js: ['src/content/injected/apiHook.ts'],
      run_at: 'document_start',
      all_frames: false,
      world: 'MAIN',
    },
  ],
  permissions: ['storage', 'clipboardWrite', 'contextMenus', 'activeTab', 'scripting'],
  optional_permissions: ['tabs'],
  host_permissions: ['http://*/*', 'https://*/*'],
  commands: {
    'toggle-command-palette': {
      suggested_key: { default: 'Ctrl+Shift+P', mac: 'Command+Shift+P' },
      description: 'Open the DevLens Command Palette',
    },
    'toggle-toolbar': {
      suggested_key: { default: 'Ctrl+Shift+L', mac: 'Command+Shift+L' },
      description: 'Show / hide the DevLens floating toolbar',
    },
  },
  content_security_policy: {
    extension_pages: "script-src 'self'; object-src 'self'",
  },
  minimum_chrome_version: '111',
});
