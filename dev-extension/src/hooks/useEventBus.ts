import { useEffect } from 'react';
import type { EventMap, EventName } from '@core/types';
import { useCoreServices } from './CoreServicesContext';

/** Subscribes to a core event for the lifetime of the component. */
export function useEventBus<K extends EventName>(
  event: K,
  handler: (payload: EventMap[K]) => void,
): void {
  const { eventBus } = useCoreServices();
  useEffect(() => eventBus.on(event, handler), [eventBus, event, handler]);
}
