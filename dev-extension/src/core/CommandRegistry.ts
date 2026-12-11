import type { CommandContext, ICommandRegistry, IPluginManager, ResolvedCommand } from './types';

/**
 * Flattens every enabled plugin's commands into one searchable list for the
 * Command Palette (Ctrl+Shift+P).
 */
export class CommandRegistry implements ICommandRegistry {
  constructor(private readonly pluginManager: IPluginManager) {}

  getAllCommands(): readonly ResolvedCommand[] {
    const resolved: ResolvedCommand[] = [];
    for (const plugin of this.pluginManager.getEnabledPlugins()) {
      for (const command of plugin.commands) {
        resolved.push({
          ...command,
          pluginId: plugin.metadata.id,
          pluginName: plugin.metadata.name,
        });
      }
    }
    return resolved;
  }

  search(query: string): readonly ResolvedCommand[] {
    const trimmed = query.trim().toLowerCase();
    const all = this.getAllCommands();
    if (!trimmed) return all;

    const scored = all
      .map((command) => ({ command, score: CommandRegistry.score(command, trimmed) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score);

    return scored.map((entry) => entry.command);
  }

  runById(commandId: string, context: CommandContext): void | Promise<void> {
    const command = this.getAllCommands().find((c) => c.id === commandId);
    if (!command) {
      console.warn(`[DevLens] Unknown command id "${commandId}"`);
      return;
    }
    return command.run(context);
  }

  private static score(command: ResolvedCommand, query: string): number {
    const haystacks = [command.title, command.pluginName, ...(command.keywords ?? [])].map((s) =>
      s.toLowerCase(),
    );

    let best = 0;
    for (const haystack of haystacks) {
      if (haystack === query) best = Math.max(best, 100);
      else if (haystack.startsWith(query)) best = Math.max(best, 75);
      else if (haystack.includes(query)) best = Math.max(best, 50);
      else if (CommandRegistry.fuzzyIncludes(haystack, query)) best = Math.max(best, 25);
    }
    return best;
  }

  /** Very small fuzzy-subsequence matcher: "jwtd" matches "JWT Decode". */
  private static fuzzyIncludes(haystack: string, query: string): boolean {
    let i = 0;
    for (const char of haystack) {
      if (char === query[i]) i++;
      if (i === query.length) return true;
    }
    return false;
  }
}
