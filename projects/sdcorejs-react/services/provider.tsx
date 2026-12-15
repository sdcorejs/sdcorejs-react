import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { SdApiService, type ISdApiConfiguration, type SdApiFetch } from './api/index.js';
import { SdCacheService, type ISdCacheConfiguration } from './cache/index.js';
import { SdStorageService, type ISdStorageConfiguration } from './storage/index.js';
import { SdLoadingService } from './loading/index.js';
import { SdBrowserStorageAdapter, type SdPersistenceStorageAdapter } from './persistence/index.js';

export interface SdServicesConfiguration {
  readonly api?: Omit<ISdApiConfiguration, 'cache' | 'loading'>;
  readonly cache?: ISdCacheConfiguration;
  readonly storage?: ISdStorageConfiguration;
  readonly adapter?: SdPersistenceStorageAdapter;
  readonly fetch?: SdApiFetch;
  /** Explicit null disables browser access for overlays and built-in persistence. */
  readonly document?: Document | null;
}

export interface SdServices {
  readonly api: SdApiService;
  readonly cache: SdCacheService;
  readonly storage: SdStorageService;
  readonly loading: SdLoadingService;
}
export interface SdServicesProviderProps {
  readonly configuration?: SdServicesConfiguration;
  readonly children?: ReactNode;
}

const ServicesContext = createContext<SdServices | null>(null);

function createScope(configuration: SdServicesConfiguration = {}) {
  const adapter = configuration.adapter ?? new SdBrowserStorageAdapter(configuration.document);
  const cache = new SdCacheService(configuration.cache, adapter);
  const storage = new SdStorageService(configuration.storage, adapter);
  const loading = new SdLoadingService(configuration.document);
  const api = new SdApiService({
    ...configuration.api,
    fetch: configuration.api?.fetch ?? configuration.fetch,
    cache,
    loading,
  });
  let mounted = false;
  return {
    services: { api, cache, storage, loading },
    mount() {
      mounted = true;
      return () => {
        mounted = false;
        api.cancelAll();
        // React StrictMode immediately reattaches effects on the same instance.
        queueMicrotask(() => {
          if (mounted) return;
          api.destroy();
          cache.destroy();
          storage.destroy();
          loading.destroy();
        });
      };
    },
  };
}

/** Replacing configuration establishes a fresh scope and tears down the old one. */
export function SdServicesProvider({ configuration, children }: SdServicesProviderProps) {
  const scope = useMemo(() => createScope(configuration), [configuration]);
  useEffect(() => scope.mount(), [scope]);
  return <ServicesContext.Provider value={scope.services}>{children}</ServicesContext.Provider>;
}

/** Access the nearest service scope. No process-wide instance is created. */
export function useSdServices(): SdServices {
  const scope = useContext(ServicesContext);
  if (!scope) throw new Error('Service hooks require SdServicesProvider');
  return scope;
}
export function useSdApi() {
  return useSdServices().api;
}
export function useSdCache() {
  return useSdServices().cache;
}
export function useSdStorage() {
  return useSdServices().storage;
}
export function useSdLoading() {
  return useSdServices().loading;
}
