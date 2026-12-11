import { CommandRegistry } from './CommandRegistry';
import { DetectorEngine } from './DetectorEngine';
import { EventBus } from './EventBus';
import { PluginManager } from './PluginManager';
import { StorageService } from './StorageService';
import type { CoreServices } from './types';

/**
 * Builds one fully-wired CoreServices bundle. Each execution context (background
 * service worker, content script, popup, options page) calls this exactly once and
 * treats the result as that context's singleton — see the `bootstrap*` helpers in
 * each entry point.
 */
export function createCoreServices(): CoreServices {
  const eventBus = new EventBus();
  const storage = new StorageService();
  const pluginManager = new PluginManager(storage, eventBus);
  const detectorEngine = new DetectorEngine(pluginManager);
  const commandRegistry = new CommandRegistry(pluginManager);

  pluginManager.bindDetectorEngine(detectorEngine);
  pluginManager.bindCommandRegistry(commandRegistry);

  return { eventBus, storage, pluginManager, detectorEngine, commandRegistry };
}

/** Awaits plugin-enabled-state hydration from chrome.storage. Call before first render. */
export async function initCoreServices(services: CoreServices): Promise<void> {
  await (services.pluginManager as PluginManager).init();
}
