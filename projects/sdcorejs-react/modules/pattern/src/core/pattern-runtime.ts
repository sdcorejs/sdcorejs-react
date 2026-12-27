import { createContext, useContext } from 'react';
import { SdApiService } from '../../../../services/api/index.js';
import { useObserved } from '../../../../services/use-observed.js';
import type { SdPatternResolvedConfiguration } from '../configurations/pattern.configuration.js';
import { PatternMockApiState } from './mock-api/mock-api.state.js';
import {
  PatternSettingsStore,
  type PatternOrderSettings,
} from './pattern-shell/settings/pattern-settings.store.js';
import { PatternRoleStore } from './permission/pattern-role.store.js';

type ApiService<T> = new (api: SdApiService, baseUrl: string) => T;

/** What the pattern screens share below one `SdPatternProvider`. */
export class PatternRuntime {
  /** The mock API and its settings, or null when a real API answers. */
  readonly mock: PatternMockApiState | null;
  readonly api: SdApiService;
  readonly roles = new PatternRoleStore();
  readonly settings: PatternSettingsStore;
  readonly #services = new Map<ApiService<unknown>, unknown>();

  constructor(
    readonly configuration: SdPatternResolvedConfiguration,
    host: SdApiService,
    url?: string,
  ) {
    const { mockApi, apiBaseUrl } = configuration;
    this.mock = mockApi ? new PatternMockApiState(configuration) : null;
    // Its own transport: the requests of the host never pass the mock API, and the mock never waits in vain.
    this.api = this.mock
      ? new SdApiService({ fetch: this.mock.fetch, handlers: [{ hosts: [apiBaseUrl], timeout: 0 }] })
      : host;
    this.settings = new PatternSettingsStore(this.mock, url);
  }

  /** One instance of an API service of a feature. */
  service<T>(Service: ApiService<T>): T {
    let instance = this.#services.get(Service) as T | undefined;
    if (!instance) {
      instance = new Service(this.api, this.configuration.apiBaseUrl);
      this.#services.set(Service, instance);
    }
    return instance;
  }
}

export const PatternContext = createContext<PatternRuntime | null>(null);

export function usePatternRuntime(): PatternRuntime {
  const runtime = useContext(PatternContext);
  if (!runtime) throw new Error('The pattern screens require SdPatternProvider');
  return runtime;
}

/** What "Tuỳ chỉnh hiển thị" of the order list says. A real screen has one setup and needs no settings. */
export function usePatternSettings(): PatternOrderSettings {
  return useObserved(usePatternRuntime().settings.settings);
}

/** The API service of a feature. Its features share one instance, so a list hears of a change made on another screen. */
export function useApiService<T>(Service: ApiService<T>): T {
  return usePatternRuntime().service(Service);
}
