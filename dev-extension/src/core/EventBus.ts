import type { EventMap, EventName, IEventBus } from './types';

type Handler<K extends EventName> = (payload: EventMap[K]) => void;

/**
 * Minimal typed pub/sub used for all cross-component communication inside a single
 * JS execution context (content script, background worker, popup, or options page each
 * get their own instance — see core/index.ts). Cross-context communication goes through
 * chrome.runtime messaging (see core/Messaging.ts), not this bus.
 */
export class EventBus implements IEventBus {
  private readonly handlers = new Map<EventName, Set<Handler<EventName>>>();

  on<K extends EventName>(event: K, handler: Handler<K>): () => void {
    const set = this.handlers.get(event) ?? new Set();
    set.add(handler as Handler<EventName>);
    this.handlers.set(event, set);
    return () => this.off(event, handler);
  }

  off<K extends EventName>(event: K, handler: Handler<K>): void {
    this.handlers.get(event)?.delete(handler as Handler<EventName>);
  }

  emit<K extends EventName>(event: K, payload: EventMap[K]): void {
    const set = this.handlers.get(event);
    if (!set) return;
    for (const handler of Array.from(set)) {
      (handler as Handler<K>)(payload);
    }
  }
}
