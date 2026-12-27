// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/services/navigation-state), MIT.
import type { ResolvedRecent } from './layout.configuration.js';
import type { SdLayoutMenu } from './menu/menu.model.js';
import { getMenuStableKey, resolveMenuKeys } from './menu/menu.utils.js';
import type { SdLayoutStorageService, SdLayoutVersion, SdLayoutVersionState } from './storage.service.js';

/** What the user did with the menu, as one value. */
export interface SdLayoutNavigationState {
  /** Pinned entries in the order they were pinned. See `getMenuStableKey`. */
  readonly pinnedKeys: readonly string[];
  /** Pages the user opened, the last one first. */
  readonly recentKeys: readonly string[];
  readonly versions: Readonly<Record<SdLayoutVersion, SdLayoutVersionState>>;
  /** Version 1: the panel stays open. */
  readonly locked: boolean;
  /** Version 1: id of the module that was open last. */
  readonly lastGroup: string;
}

/** Before the browser is known: on a server, and for the first render of its page. */
export const EMPTY_NAVIGATION_STATE: SdLayoutNavigationState = {
  pinnedKeys: [],
  recentKeys: [],
  versions: { 1: {}, 2: {}, 3: {} },
  locked: true,
  lastGroup: '',
};

/** Pinned pages, recent pages and the form of each sidebar. Every version shares the pins and the recent pages. */
export class SdLayoutNavigationStateService {
  readonly #storage: SdLayoutStorageService;
  readonly #listeners = new Set<() => void>();
  #state: SdLayoutNavigationState | undefined;
  #namespace: string | undefined;

  constructor(storage: SdLayoutStorageService) {
    this.#storage = storage;
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };
  /** The state now. It is read from the browser once, and again when the user is another one. */
  readonly snapshot = (): SdLayoutNavigationState => {
    const namespace = this.#storage.resolvedNamespace();
    if (this.#state && namespace === this.#namespace) return this.#state;
    // A component asks while it renders. The others hear of the new user afterwards.
    if (this.#state) queueMicrotask(this.#notify);
    this.#namespace = namespace;
    this.#state = {
      pinnedKeys: this.#storage.pinnedKeys,
      recentKeys: this.#storage.recentKeys,
      versions: {
        1: this.#storage.versionState(1),
        2: this.#storage.versionState(2),
        3: this.#storage.versionState(3),
      },
      locked: this.#storage.locked,
      lastGroup: this.#storage.lastGroup,
    };
    return this.#state;
  };

  /** Pin an entry, or let go of it. */
  togglePinned(menu: SdLayoutMenu): void {
    const key = getMenuStableKey(menu);
    if (!key) return;
    const { pinnedKeys } = this.snapshot();
    this.#storage.pinnedKeys = pinnedKeys.includes(key)
      ? pinnedKeys.filter((other) => other !== key)
      : [...pinnedKeys, key];
    this.#patch({ pinnedKeys: this.#storage.pinnedKeys });
  }

  /** Remember that the user opened a page. `menus` are the entries the user may see now. */
  recordRecent(
    menu: SdLayoutMenu,
    menus: readonly SdLayoutMenu[],
    { enabled, maxItems }: ResolvedRecent,
  ): void {
    const key = getMenuStableKey(menu);
    if (!enabled || !key) return;
    // An entry that is gone must not take the place of one that is there.
    const known = resolveMenuKeys(menus, this.snapshot().recentKeys).map((other) => getMenuStableKey(other));
    this.#storage.recentKeys = [key, ...known.filter((other) => other !== key)].slice(0, maxItems);
    this.#patch({ recentKeys: this.#storage.recentKeys });
  }

  patchVersion(version: SdLayoutVersion, patch: SdLayoutVersionState): void {
    const { versions } = this.snapshot();
    this.#storage.patchVersionState(version, patch);
    this.#patch({ versions: { ...versions, [version]: { ...versions[version], ...patch } } });
  }
  setLocked(locked: boolean): void {
    this.#storage.locked = locked;
    this.#patch({ locked });
  }
  setLastGroup(lastGroup: string): void {
    if (this.snapshot().lastGroup === lastGroup) return;
    this.#storage.lastGroup = lastGroup;
    this.#patch({ lastGroup });
  }

  #patch(patch: Partial<SdLayoutNavigationState>) {
    this.#state = { ...this.snapshot(), ...patch };
    this.#notify();
  }
  readonly #notify = () => {
    for (const listener of [...this.#listeners]) listener();
  };
}
