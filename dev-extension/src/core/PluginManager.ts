import { SETTINGS_KEY } from './settings';
import { DEFAULT_SETTINGS } from './types';
import type {
  DevLensPlugin,
  ICommandRegistry,
  IDetectorEngine,
  IEventBus,
  IPluginManager,
  IStorageService,
} from './types';

/**
 * The single registry plugins join at startup. Core code only ever talks to plugins
 * through this class (and the DevLensPlugin contract) — it never imports a concrete
 * plugin module, which is what keeps `core` independent of `plugins`.
 */
export class PluginManager implements IPluginManager {
  private readonly plugins = new Map<string, DevLensPlugin>();
  private readonly order: string[] = [];
  private enabledOverrides: Record<string, boolean> = {};
  private ready = false;

  constructor(
    private readonly storage: IStorageService,
    private readonly eventBus: IEventBus,
  ) {}

  /** Must be awaited once at app bootstrap, before any UI reads enabled state. */
  async init(): Promise<void> {
    const settings = await this.storage.get(SETTINGS_KEY, DEFAULT_SETTINGS);
    this.enabledOverrides = settings.enabledPlugins;
    this.ready = true;
    this.storage.watch<typeof DEFAULT_SETTINGS>(SETTINGS_KEY, (value) => {
      this.enabledOverrides = value?.enabledPlugins ?? {};
    });
  }

  register(plugin: DevLensPlugin): void {
    if (this.plugins.has(plugin.metadata.id)) {
      console.warn(`[DevLens] Plugin "${plugin.metadata.id}" already registered — skipping.`);
      return;
    }
    this.plugins.set(plugin.metadata.id, plugin);
    this.order.push(plugin.metadata.id);
    plugin.onRegister?.({
      eventBus: this.eventBus,
      storage: this.storage,
      pluginManager: this,
      // Wired up lazily by core/index.ts to avoid a circular constructor dependency.
      detectorEngine: this.lateBoundDetectorEngine,
      commandRegistry: this.lateBoundCommandRegistry,
    });
    this.eventBus.emit('plugin:registered', { pluginId: plugin.metadata.id });
  }

  getAll(): readonly DevLensPlugin[] {
    return this.order.map((id) => this.plugins.get(id)).filter((p): p is DevLensPlugin => !!p);
  }

  get(pluginId: string): DevLensPlugin | undefined {
    return this.plugins.get(pluginId);
  }

  isEnabled(pluginId: string): boolean {
    const plugin = this.plugins.get(pluginId);
    if (!plugin) return false;
    const override = this.enabledOverrides[pluginId];
    if (override !== undefined) return override;
    return plugin.metadata.enabledByDefault !== false;
  }

  async setEnabled(pluginId: string, enabled: boolean): Promise<void> {
    if (!this.ready) await this.init();
    this.enabledOverrides = { ...this.enabledOverrides, [pluginId]: enabled };
    const current = await this.storage.get(SETTINGS_KEY, DEFAULT_SETTINGS);
    await this.storage.set(SETTINGS_KEY, {
      ...current,
      enabledPlugins: this.enabledOverrides,
    });
    this.eventBus.emit('plugin:enabled-changed', { pluginId, enabled });
  }

  getEnabledPlugins(): readonly DevLensPlugin[] {
    return this.getAll().filter((p) => this.isEnabled(p.metadata.id));
  }

  // -- late-bound services -----------------------------------------------
  // detectorEngine/commandRegistry are constructed *after* PluginManager (they both
  // read from it), so onRegister() is handed thin proxies that forward to whatever
  // is bound in by the time a plugin actually calls them at runtime.
  private lateBoundDetectorEngineRef: IDetectorEngine | null = null;
  private lateBoundCommandRegistryRef: ICommandRegistry | null = null;

  bindDetectorEngine(engine: IDetectorEngine): void {
    this.lateBoundDetectorEngineRef = engine;
  }

  bindCommandRegistry(registry: ICommandRegistry): void {
    this.lateBoundCommandRegistryRef = registry;
  }

  private readonly lateBoundDetectorEngine: IDetectorEngine = {
    scan: (input) => this.lateBoundDetectorEngineRef?.scan(input) ?? [],
    scanBest: (input) => this.lateBoundDetectorEngineRef?.scanBest(input) ?? null,
  };

  private readonly lateBoundCommandRegistry: ICommandRegistry = {
    getAllCommands: () => this.lateBoundCommandRegistryRef?.getAllCommands() ?? [],
    search: (query) => this.lateBoundCommandRegistryRef?.search(query) ?? [],
    runById: (id, ctx) => this.lateBoundCommandRegistryRef?.runById(id, ctx),
  };
}
