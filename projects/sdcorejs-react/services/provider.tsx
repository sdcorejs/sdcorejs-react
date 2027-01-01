import { createContext, useContext, useEffect, useLayoutEffect, useMemo, type ReactNode } from 'react';
import { useSdI18n } from '../core/index.js';
import type { SdI18n } from '../i18n/index.js';
import {
  SdApiService,
  type ISdApiConfiguration,
  type SdApiFetch,
  type SdApiInterceptorContext,
  type SdApiInterceptorFactory,
} from './api/index.js';
import { SdCacheService, type ISdCacheConfiguration } from './cache/index.js';
import { SdStorageService, type ISdStorageConfiguration } from './storage/index.js';
import { SdLoadingService } from './loading/index.js';
import { SdTaskService } from './task/task.service.js';
import type { ISdTaskConfiguration } from './task/task.model.js';
import { SdViewportService } from './viewport/viewport.service.js';
import type { ISdViewportConfiguration } from './viewport/viewport.model.js';
import { SdNotifyService } from './notify/notify.service.js';
import { NotifyHost } from './notify/notify-host.js';
import type { ISdNotifyConfiguration } from './notify/notify.model.js';
import { SdConfirmService } from './confirm/confirm.service.js';
import { ConfirmHost } from './confirm/confirm-host.js';
import { SdUnsavedChangesService } from './unsaved-changes/unsaved-changes.service.js';
import type { ISdUnsavedChangesConfiguration } from './unsaved-changes/unsaved-changes.model.js';
import { SdBrowserStorageAdapter, type SdPersistenceStorageAdapter } from './persistence/index.js';

export interface SdServicesConfiguration {
  readonly api?: Omit<ISdApiConfiguration, 'cache' | 'loading'>;
  readonly cache?: ISdCacheConfiguration;
  readonly storage?: ISdStorageConfiguration;
  readonly task?: ISdTaskConfiguration;
  readonly viewport?: ISdViewportConfiguration;
  /** Where the messages appear. An inner provider uses the messages of the outer one, and their place. */
  readonly notify?: ISdNotifyConfiguration;
  readonly unsavedChanges?: ISdUnsavedChangesConfiguration;
  readonly adapter?: SdPersistenceStorageAdapter;
  readonly fetch?: SdApiFetch;
  /** Run around every request of `api`. The first one is the outermost. */
  readonly interceptors?: readonly SdApiInterceptorFactory[];
  /** Explicit null disables browser access for overlays and built-in persistence. */
  readonly document?: Document | null;
}

export interface SdServices {
  readonly api: SdApiService;
  readonly cache: SdCacheService;
  readonly storage: SdStorageService;
  readonly loading: SdLoadingService;
  readonly task: SdTaskService;
  readonly viewport: SdViewportService;
  readonly notify: SdNotifyService;
  readonly confirm: SdConfirmService;
  readonly unsavedChanges: SdUnsavedChangesService;
}
export interface SdServicesProviderProps {
  readonly configuration?: SdServicesConfiguration;
  readonly children?: ReactNode;
}

const ServicesContext = createContext<SdServices | null>(null);

function createScope(configuration: SdServicesConfiguration = {}, outer: SdServices | null) {
  const adapter = configuration.adapter ?? new SdBrowserStorageAdapter(configuration.document);
  const cache = new SdCacheService(configuration.cache, adapter);
  const storage = new SdStorageService(configuration.storage, adapter);
  const loading = new SdLoadingService(configuration.document);
  const task = new SdTaskService(configuration.task, configuration.document);
  // One page has one set of messages and questions, so an inner provider uses those of the outer one.
  const confirm = outer?.confirm ?? new SdConfirmService();
  const { viewport, notify, unsavedChanges } = outer ?? {
    viewport: new SdViewportService(configuration.viewport, configuration.document),
    notify: new SdNotifyService(),
    unsavedChanges: new SdUnsavedChangesService(
      configuration.unsavedChanges,
      configuration.document,
      confirm,
    ),
  };
  const fetch: SdApiFetch =
    configuration.api?.fetch ?? configuration.fetch ?? ((url, init) => globalThis.fetch(url, init));
  let translate: SdI18n['t'] = (key) => key;
  const context: SdApiInterceptorContext = { notify, fetch, t: (key, params) => translate(key, params) };
  const interceptors = (configuration.interceptors ?? []).map((create) => create(context));
  const api = new SdApiService({
    ...configuration.api,
    fetch: interceptors.reduceRight<SdApiFetch>(
      (next, item) => (url, init) => item.intercept(url, init, next),
      fetch,
    ),
    cache,
    loading,
  });
  let mounted = false;
  return {
    translate(t: SdI18n['t']) {
      translate = t;
    },
    services: { api, cache, storage, loading, task, viewport, notify, confirm, unsavedChanges },
    mount() {
      mounted = true;
      return () => {
        mounted = false;
        api.cancelAll();
        // React StrictMode immediately reattaches effects on the same instance.
        queueMicrotask(() => {
          if (mounted) return;
          api.destroy();
          for (const item of interceptors) item.destroy?.();
          cache.destroy();
          storage.destroy();
          loading.destroy();
          task.destroy();
          if (outer) return;
          viewport.destroy();
          notify.destroy();
          confirm.destroy();
          unsavedChanges.destroy();
        });
      };
    },
  };
}

/** Replacing configuration establishes a fresh scope and tears down the old one. */
export function SdServicesProvider({ configuration, children }: SdServicesProviderProps) {
  const outer = useOptionalSdServices();
  const scope = useMemo(() => createScope(configuration, outer), [configuration, outer]);
  const { services } = scope;
  const { t } = useSdI18n();
  useEffect(() => scope.mount(), [scope]);
  useLayoutEffect(() => {
    scope.translate(t);
    if (!outer) services.unsavedChanges.translate((name) => t(`core.service.unsaved-changes.${name}`));
  }, [outer, scope, services, t]);
  return (
    <ServicesContext.Provider value={services}>
      {children}
      {!outer && (
        <>
          <ConfirmHost service={services.confirm} />
          <NotifyHost
            service={services.notify}
            viewport={services.viewport}
            configuration={configuration?.notify}
            document={configuration?.document}
          />
        </>
      )}
    </ServicesContext.Provider>
  );
}

/** The nearest service scope, or null. Components use it for a feature that is off without a provider. */
export function useOptionalSdServices(): SdServices | null {
  return useContext(ServicesContext);
}
/** Access the nearest service scope. No process-wide instance is created. */
export function useSdServices(): SdServices {
  const scope = useOptionalSdServices();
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
