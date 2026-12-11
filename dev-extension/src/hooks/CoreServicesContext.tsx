import { createContext, useContext } from 'react';
import type { CoreServices } from '@core/types';

const CoreServicesContext = createContext<CoreServices | null>(null);

export const CoreServicesProvider = CoreServicesContext.Provider;

/** Every component under a bootstrapped root (content/popup/options) can reach core services. */
export function useCoreServices(): CoreServices {
  const services = useContext(CoreServicesContext);
  if (!services) {
    throw new Error('useCoreServices() called outside a <CoreServicesProvider>.');
  }
  return services;
}
