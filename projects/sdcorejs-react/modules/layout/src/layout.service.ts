// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/services/layout.service.ts), MIT.
import { resolveMaybeAsync, type MaybeAsync } from '@sdcorejs/utils/models';
import { SdStorageService } from '../../../services/storage/index.js';
import { ValueChannel, type SdValueObserver } from '../../../services/subscription.js';
import { createSdLayoutContextBrowserRuntime } from './context/context.runtime.js';
import { SdLayoutContextService } from './context/context.service.js';
import type {
  ISdLayoutConfiguration,
  ISdSidebarConfiguration,
  SdLayoutUserInfo,
} from './layout.configuration.js';
import { SdLayoutNavigationStateService } from './navigation-state.service.js';
import { SdLayoutStorageService } from './storage.service.js';

/** The layout outside React. Make it before the first request to know the context, and give it to `SdLayoutProvider`. */
export class SdLayoutService {
  readonly configuration: ISdLayoutConfiguration;
  readonly homeUrl: string;
  readonly storage: SdLayoutStorageService;
  readonly navigation: SdLayoutNavigationStateService;
  readonly #userInfo: ValueChannel<SdLayoutUserInfo | undefined>;
  readonly #sidebar: ValueChannel<ISdSidebarConfiguration | undefined>;
  #context?: SdLayoutContextService;
  #asked = false;

  constructor(configuration: ISdLayoutConfiguration, storage: SdStorageService = new SdStorageService()) {
    const { homeUrl, userInfo, sidebar, storageNamespace } = configuration;
    this.configuration = configuration;
    this.homeUrl = homeUrl?.trim() || '/';
    this.storage = new SdLayoutStorageService(storage, storageNamespace);
    this.navigation = new SdLayoutNavigationStateService(this.storage);
    this.#userInfo = new ValueChannel(typeof userInfo === 'function' ? undefined : userInfo);
    this.#sidebar = new ValueChannel(typeof sidebar === 'function' ? undefined : sidebar);
  }

  /** Undefined until the application answers. The layout shows nothing until then. */
  get userInfo(): SdValueObserver<SdLayoutUserInfo | undefined> {
    return this.#userInfo;
  }
  get sidebar(): SdValueObserver<ISdSidebarConfiguration | undefined> {
    return this.#sidebar;
  }
  /** The store, the company or the like that the user works in. The choice is read at the first access. */
  get context(): SdLayoutContextService {
    this.#context ??= new SdLayoutContextService(
      this.storage,
      this.configuration.contextRuntime ??
        createSdLayoutContextBrowserRuntime(typeof window === 'undefined' ? null : window),
    );
    return this.#context;
  }

  /** Change the user on the page, for example after the profile was edited. */
  setUserInfo(userInfo: SdLayoutUserInfo): void {
    this.#userInfo.next(userInfo);
  }
  /** Change the sidebar, also to another version. The page stays as it is. */
  setSidebar(sidebar: ISdSidebarConfiguration): void {
    this.#sidebar.next(sidebar);
  }

  /** Ask the application for the user and the sidebar, once. `SdLayoutProvider` calls it. */
  load(): void {
    if (this.#asked) return;
    this.#asked = true;
    const { userInfo, sidebar } = this.configuration;
    if (typeof userInfo === 'function') void this.#ask('userInfo', userInfo, this.#userInfo);
    if (typeof sidebar === 'function') void this.#ask('sidebar', sidebar, this.#sidebar);
  }
  async #ask<T>(name: string, source: () => MaybeAsync<T>, channel: ValueChannel<T | undefined>) {
    try {
      const value = await resolveMaybeAsync<T>(source());
      // The application may have set one meanwhile.
      if (channel.value === undefined) channel.next(value);
    } catch (error) {
      console.error(`[SdLayoutService] \`${name}\` failed, so the layout stays empty.`, error);
    }
  }
}
