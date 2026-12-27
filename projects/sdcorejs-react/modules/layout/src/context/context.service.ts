// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/layout/services/context), MIT.
import { ValueChannel, type SdValueObserver } from '../../../../services/subscription.js';
import type { SdLayoutContext } from '../layout.configuration.js';
import { contextOf, type SdLayoutStorageService } from '../storage.service.js';
import type { SdLayoutContextRuntime } from './context.runtime.js';

/** The context and the state of the switch, as one value. */
export interface SdLayoutContextState {
  /** The context of this page. Its name and picture follow the items of the application. */
  readonly current: SdLayoutContext | null;
  /** The items without those that have no id or title, or repeat an id. */
  readonly items: readonly SdLayoutContext[];
  /** The context that the page is loading for. */
  readonly switchingId: string | null;
  /** The browser did not keep the last choice, so nothing changed. */
  readonly switchFailed: boolean;
  /** Another tab works in another context. This one stays in its own until it loads again. */
  readonly changedElsewhere: boolean;
}

const same = (a: SdLayoutContext, b: SdLayoutContext | null) =>
  a.id === b?.id && a.title === b.title && a.subtitle === b.subtitle && a.avatar === b.avatar;

/**
 * What the user works in, such as a store. The choice is read once, when the service is made. A change loads the page
 * again, so requests never mix two contexts.
 */
export class SdLayoutContextService {
  readonly #storage: SdLayoutStorageService;
  readonly #runtime: SdLayoutContextRuntime;
  readonly #state: ValueChannel<SdLayoutContextState>;
  /** The context that the page loaded with. */
  readonly #loadedId: string | undefined;
  #namespace: string | undefined;
  #reloading = false;
  #warned = false;

  constructor(storage: SdLayoutStorageService, runtime: SdLayoutContextRuntime) {
    this.#storage = storage;
    this.#runtime = runtime;
    const current = storage.readContext();
    this.#loadedId = current?.id;
    this.#namespace = storage.resolvedNamespace();
    this.#state = new ValueChannel<SdLayoutContextState>({
      current,
      items: [],
      switchingId: null,
      switchFailed: false,
      changedElsewhere: false,
    });
  }

  get state(): SdValueObserver<SdLayoutContextState> {
    return this.#state;
  }

  /** The context to send with requests. Null until the first one is chosen. */
  getCurrentContext(): SdLayoutContext | null {
    const { current } = this.#state.value;
    return current && { ...current };
  }

  /** Change to an item, then load the page again. Nothing happens for the open context and for unknown ids. */
  setCurrentContext(id: string): void {
    const { current, items } = this.#state.value;
    const item = items.find((entry) => entry.id === id);
    if (this.#reloading || !item || id === current?.id) return;
    if (!this.#keep(item)) {
      this.#patch({ switchingId: null, switchFailed: true });
      return;
    }
    this.#patch({ switchingId: id, switchFailed: false });
    // With a user who is known late, the next page would load once more for the same context.
    this.#runtime.writeMarker(id);
    this.reload();
  }

  /**
   * Compare the stored choice with the items. A choice that is no longer among them becomes the first item, and the page
   * loads again, at most once for one context. The layout calls this when its items change.
   */
  syncItems(items: readonly SdLayoutContext[] | null | undefined): void {
    if (this.#reloading) return;
    const known = new Map<string, SdLayoutContext>();
    for (const item of Array.isArray(items) ? items : []) {
      const context = contextOf(item);
      if (context && !known.has(context.id)) known.set(context.id, context);
    }
    const valid = [...known.values()];
    this.#patch({ items: valid });
    const [first] = valid;
    if (!first) return;

    const namespace = this.#storage.resolvedNamespace();
    const otherUser = namespace !== this.#namespace;
    if (otherUser) this.#recapture(namespace);
    const stored = this.#storage.refreshContext();
    const { current } = this.#state.value;
    const own = !otherUser && current ? known.get(current.id) : undefined;
    // The context of this page stays as long as it exists. A different stored one comes from another tab.
    if (own && stored?.id !== own.id) {
      this.#patch(stored ? { changedElsewhere: true } : { current: own });
      return;
    }
    const target = (stored && known.get(stored.id)) ?? first;
    const kept = same(target, stored) || this.#keep(target);
    this.#patch({ current: target });
    if (!kept) {
      this.#warn(
        'The browser did not keep the context. It is used for this page only, and the page is not loaded again.',
      );
      return;
    }
    if (target.id === this.#loadedId) {
      this.#runtime.writeMarker(null);
      return;
    }
    // Requests may already have gone out for another context. The note of the tab stops an endless loop when the user is
    // known too late on every page.
    const marker = this.#runtime.readMarker();
    if (marker !== undefined && marker !== target.id && this.#runtime.writeMarker(target.id)) {
      this.reload();
      return;
    }
    if (this.#warned) return;
    this.#warned = true;
    this.#warn(
      'The page was not loaded again for the context, because it has just been, or because the browser keeps no note of that. Make `storageNamespace` answer before the layout service is made.',
    );
  }

  /** Load the page again, for example to follow another tab. */
  readonly reload = (): void => {
    if (this.#reloading) return;
    this.#reloading = true;
    this.#runtime.reload();
  };

  /** @internal Follow the other tabs while the layout is on the page. */
  listen(): () => void {
    return this.#runtime.onStorage(() => {
      if (this.#reloading) return;
      const namespace = this.#storage.resolvedNamespace();
      if (namespace !== this.#namespace) {
        this.#recapture(namespace);
        return;
      }
      const stored = this.#storage.refreshContext();
      // A sign-out elsewhere removes the entry. That is no other context.
      if (stored) this.#patch({ changedElsewhere: stored.id !== this.#state.value.current?.id });
    });
  }

  #recapture(namespace: string | undefined) {
    this.#namespace = namespace;
    this.#patch({ current: this.#storage.refreshContext(), changedElsewhere: false });
  }
  #keep(context: SdLayoutContext) {
    this.#storage.writeContext(context);
    return this.#storage.refreshContext()?.id === context.id;
  }
  #patch(patch: Partial<SdLayoutContextState>) {
    const { value } = this.#state;
    const changed = (Object.keys(patch) as (keyof SdLayoutContextState)[]).some(
      (key) => value[key] !== patch[key],
    );
    if (changed) this.#state.next({ ...value, ...patch });
  }
  #warn(message: string) {
    console.warn('[SdLayoutContextService] ' + message);
  }
}
