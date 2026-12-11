/**
 * DevLens Core Contracts
 * ----------------------
 * This is the ONLY file plugins and core services should treat as the source of truth
 * for cross-boundary shapes. Core modules (PluginManager, DetectorEngine, CommandRegistry,
 * StorageService) depend only on these types — never on a concrete plugin. Plugins depend
 * on these types plus the core service *interfaces* (IStorageService, IEventBus, ...),
 * never on a core service's concrete class. This is what keeps the dependency arrow
 * pointing one way: plugins -> core, never core -> plugins.
 */

import type { ComponentType } from 'react';

// ---------------------------------------------------------------------------
// Plugin identity & metadata
// ---------------------------------------------------------------------------

export type PluginCategory =
  | 'encoding'
  | 'data'
  | 'network'
  | 'security'
  | 'testing'
  | 'productivity'
  | 'devops'
  | 'integration'
  | 'time';

export interface PluginMetadata {
  /** Stable, unique, kebab-case identifier. Never change once shipped. */
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly version: string;
  readonly category: PluginCategory;
  /** Icon name from lucide-style icon set, or an inline SVG path id resolved by <PluginIcon/>. */
  readonly icon: string;
  readonly keywords?: readonly string[];
  /** If true, the plugin ships enabled by default on first install. */
  readonly enabledByDefault?: boolean;
}

// ---------------------------------------------------------------------------
// Detector Engine contracts
// ---------------------------------------------------------------------------

/** The well-known data types the Smart Detector can recognize across all plugins. */
export type DetectableDataType =
  | 'jwt'
  | 'uuid'
  | 'guid'
  | 'mongo-id'
  | 'nanoid'
  | 'email'
  | 'url'
  | 'ipv4'
  | 'ipv6'
  | 'mac-address'
  | 'hex-color'
  | 'rgb-color'
  | 'hsl-color'
  | 'base64'
  | 'json'
  | 'xml'
  | 'yaml'
  | 'sql'
  | 'regex-pattern'
  | 'unix-timestamp'
  | 'iso-date'
  | 'sha1'
  | 'sha256'
  | 'md5'
  | 'docker-image'
  | 'git-commit'
  | 'jira-ticket'
  | 'semver'
  | 'http-status'
  | 'mime-type'
  | 'cron-expression';

export interface DetectionInput {
  /** Raw text under the cursor / selected by the user. */
  text: string;
  /** Page URL the text was found on, when available (used by contextual detectors like Jira/GitHub). */
  pageUrl?: string;
}

export interface DetectionMatch {
  /** Id of the plugin that produced this match. */
  pluginId: string;
  dataType: DetectableDataType;
  /** The exact substring that matched. */
  value: string;
  /** Offsets into the original `DetectionInput.text`. */
  start: number;
  end: number;
  /** 0-1 confidence score, used to resolve overlapping matches (higher wins). */
  confidence: number;
  /** Optional pre-parsed payload the popup can render without re-parsing (e.g. decoded JWT). */
  payload?: unknown;
}

export interface PluginDetector {
  /**
   * Cheap pre-filter, e.g. `text.length < 4096 && /[.]/.test(text)`. Called before `detect`
   * so expensive detectors can skip obviously-non-matching input.
   */
  quickCheck(input: DetectionInput): boolean;
  /** Full detection pass. May return zero, one, or many matches (e.g. multiple emails in a blob). */
  detect(input: DetectionInput): DetectionMatch[];
}

// ---------------------------------------------------------------------------
// Command Palette contracts
// ---------------------------------------------------------------------------

export interface CommandContext {
  /** Text currently selected on the page, if any. */
  selectionText: string | null;
  /** The DOM element under the pointer/selection, if invoked from a content-script context. */
  targetElement: Element | null;
  /** The page URL the command was invoked from. */
  pageUrl: string;
  services: CoreServices;
  /** Opens a plugin's popup UI docked to the toolbar, seeded with the given match/value. */
  openPopup: (pluginId: string, seed?: { value?: string; match?: DetectionMatch }) => void;
}

export interface PluginCommand {
  id: string;
  title: string;
  /** Extra search terms so the Command Palette's fuzzy search can find this by synonym. */
  keywords?: readonly string[];
  icon?: string;
  /** Default keybinding, e.g. "ctrl+shift+j". Overridable per-user in Options. */
  shortcut?: string;
  run(context: CommandContext): void | Promise<void>;
}

// ---------------------------------------------------------------------------
// Plugin popup contract
// ---------------------------------------------------------------------------

export interface PluginPopupProps {
  /** The detection match that triggered this popup, when opened via hover/detector. */
  match?: DetectionMatch;
  /** Raw seed value when opened manually (e.g. from Command Palette or toolbar icon). */
  seedValue?: string;
  services: CoreServices;
  onClose: () => void;
}

export type PluginPopupComponent = ComponentType<PluginPopupProps>;

// ---------------------------------------------------------------------------
// The Plugin contract itself
// ---------------------------------------------------------------------------

export interface DevLensPlugin {
  readonly metadata: PluginMetadata;
  /** Omit for plugins that are action-only (e.g. Lorem Ipsum, QR Code) and never auto-detect. */
  readonly detector?: PluginDetector;
  /** Commands surfaced in the Command Palette and, optionally, bound to a shortcut. */
  readonly commands: readonly PluginCommand[];
  /** The popup UI shown when this plugin is invoked (hover match, command, or toolbar click). */
  readonly PopupComponent?: PluginPopupComponent;
  /** Called once when the plugin is registered (any context: background/content/popup/options). */
  onRegister?(services: CoreServices): void;
}

// ---------------------------------------------------------------------------
// Core service interfaces (plugins depend on these, never on concrete classes)
// ---------------------------------------------------------------------------

export type EventMap = {
  'plugin:registered': { pluginId: string };
  'plugin:enabled-changed': { pluginId: string; enabled: boolean };
  'detector:match-found': { matches: DetectionMatch[] };
  'toolbar:toggle': { visible: boolean };
  'toolbar:position-changed': { position: ToolbarPosition };
  'command-palette:toggle': { visible: boolean };
  'popup:open': { pluginId: string; seed?: { value?: string; match?: DetectionMatch } };
  'popup:close': Record<string, never>;
  'clipboard:history-added': { entry: ClipboardHistoryEntry };
  'settings:changed': { settings: ExtensionSettings };
  'api-inspector:request-captured': { entry: ApiCaptureEntry };
};

export type EventName = keyof EventMap;

export interface IEventBus {
  on<K extends EventName>(event: K, handler: (payload: EventMap[K]) => void): () => void;
  off<K extends EventName>(event: K, handler: (payload: EventMap[K]) => void): void;
  emit<K extends EventName>(event: K, payload: EventMap[K]): void;
}

export interface IStorageService {
  get<T>(key: string, fallback: T): Promise<T>;
  set<T>(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
  watch<T>(key: string, cb: (value: T | undefined) => void): () => void;
}

export interface IPluginManager {
  register(plugin: DevLensPlugin): void;
  getAll(): readonly DevLensPlugin[];
  get(pluginId: string): DevLensPlugin | undefined;
  isEnabled(pluginId: string): boolean;
  setEnabled(pluginId: string, enabled: boolean): Promise<void>;
  getEnabledPlugins(): readonly DevLensPlugin[];
}

export interface IDetectorEngine {
  scan(input: DetectionInput): DetectionMatch[];
  scanBest(input: DetectionInput): DetectionMatch | null;
}

export interface ICommandRegistry {
  getAllCommands(): readonly ResolvedCommand[];
  search(query: string): readonly ResolvedCommand[];
  runById(commandId: string, context: CommandContext): void | Promise<void>;
}

export interface ResolvedCommand extends PluginCommand {
  pluginId: string;
  pluginName: string;
}

export interface CoreServices {
  eventBus: IEventBus;
  storage: IStorageService;
  pluginManager: IPluginManager;
  detectorEngine: IDetectorEngine;
  commandRegistry: ICommandRegistry;
}

// ---------------------------------------------------------------------------
// Settings & shared domain models
// ---------------------------------------------------------------------------

export type ThemeMode = 'light' | 'dark' | 'system';
export type ToolbarPosition = 'left' | 'right' | 'top' | 'bottom';

export interface ExtensionSettings {
  theme: ThemeMode;
  toolbarPosition: ToolbarPosition;
  toolbarAutoHide: boolean;
  enabledPlugins: Record<string, boolean>;
  shortcuts: Record<string, string>;
  clipboardHistoryLimit: number;
  apiInspectorEnabled: boolean;
  apiInspectorMaxEntries: number;
}

export const DEFAULT_SETTINGS: ExtensionSettings = {
  theme: 'system',
  toolbarPosition: 'right',
  toolbarAutoHide: true,
  enabledPlugins: {},
  shortcuts: {},
  clipboardHistoryLimit: 100,
  apiInspectorEnabled: true,
  apiInspectorMaxEntries: 200,
};

export interface ClipboardHistoryEntry {
  id: string;
  value: string;
  dataType: DetectableDataType | 'text';
  pluginId?: string;
  createdAt: number;
  pageUrl?: string;
}

// ---------------------------------------------------------------------------
// API Inspector domain models
// ---------------------------------------------------------------------------

export type ApiRequestKind = 'fetch' | 'xhr';

export interface ApiCaptureEntry {
  id: string;
  kind: ApiRequestKind;
  method: string;
  url: string;
  status: number | null;
  statusText: string | null;
  startedAt: number;
  durationMs: number | null;
  requestHeaders: Record<string, string>;
  responseHeaders: Record<string, string>;
  requestBody: string | null;
  responseBody: string | null;
  error: string | null;
  pageUrl: string;
}

// ---------------------------------------------------------------------------
// Selector Generator domain models
// ---------------------------------------------------------------------------

export interface SelectorCandidate {
  strategy:
    | 'data-testid'
    | 'aria-label'
    | 'role'
    | 'name'
    | 'id-stable'
    | 'text'
    | 'css-path'
    | 'xpath-path';
  css?: string;
  xpath?: string;
  /** 0-100. Penalizes dynamic ids, nth-child chains, and generated css-module hashes. */
  qualityScore: number;
  warnings: string[];
}

export interface SelectorExport {
  css: string;
  xpath: string;
  javascript: string;
  playwright: string;
  cypress: string;
  puppeteer: string;
  seleniumJava: string;
  seleniumCSharp: string;
  robotFramework: string;
}
