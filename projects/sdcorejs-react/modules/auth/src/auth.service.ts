// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/auth), MIT.
import {
  normalizeSubscribable,
  resolveMaybeAsync,
  type MaybeAsync,
  type SubscribableLike,
} from '@sdcorejs/utils/models';
import { ValueChannel, type SdValueObserver } from '../../../services/subscription.js';
import type { ISdAuthConfiguration, SdAuthInfo } from './auth.model.js';

/** One place for the page to read the user and to sign out, whatever signs users in. */
export class SdAuthService<T = unknown> {
  readonly #configuration: ISdAuthConfiguration<T>;
  readonly #info = new ValueChannel<SdAuthInfo<T> | undefined>(undefined);
  readonly #signout = new Set<() => void>();
  readonly #changePassword = new Set<() => void>();
  #users = 0;
  #stop?: () => void;

  constructor(configuration: ISdAuthConfiguration<T> = {}) {
    this.#configuration = configuration;
  }

  /** The signed-in user. Undefined until the application answers, and without a user. */
  get authInfo(): SdValueObserver<SdAuthInfo<T> | undefined> {
    return this.#info;
  }

  /** Follow the user. `SdAuthProvider` does this. Call the result to stop. */
  readonly connect = (): (() => void) => {
    this.#users++;
    this.#stop ??= this.#follow();
    let connected = true;
    return () => {
      if (!connected) return;
      connected = false;
      this.#users--;
      // React StrictMode connects again at once. The application is asked only once.
      queueMicrotask(() => {
        if (this.#users) return;
        this.#stop?.();
        this.#stop = undefined;
      });
    };
  };

  /** Sign out through the application, then tell the listeners. Does nothing without an action. */
  readonly signout = (): Promise<void> => run(this.#configuration.action?.signout, this.#signout);

  /** Start the change of password of the application, then tell the listeners. Does nothing without an action. */
  readonly changePassword = (): Promise<void> =>
    run(this.#configuration.action?.changePassword, this.#changePassword);

  /** Hear of a finished sign-out, for example to forget the permissions of the user. */
  readonly onSignout = (listener: () => void): (() => void) => listen(this.#signout, listener);

  readonly onChangePassword = (listener: () => void): (() => void) => listen(this.#changePassword, listener);

  /** Whether the address may be opened. For route loaders. The answer is no when the application has no such check. */
  readonly canActivate = async (guard: 'auth' | 'portal', url: string): Promise<boolean> => {
    const check = this.#configuration.guard?.[guard];
    if (check) return (await resolveMaybeAsync(check(url))) === true;
    console.error(
      `[SdAuthService] "${url}" was refused: guard.${guard} is not configured. Add it to the configuration of SdAuthProvider, or remove the guard from a page that everyone may open.`,
    );
    return false;
  };

  #follow() {
    const read = this.#configuration.guard?.authInfo;
    if (!read) return () => {};
    let source: SubscribableLike<SdAuthInfo<T> | undefined>;
    const fail = (error: unknown) => {
      // Nobody is signed in as long as the application cannot say who it is.
      this.#info.next(undefined);
      console.error('[SdAuthService] Reading the user failed', error);
    };
    try {
      source = normalizeSubscribable<SdAuthInfo<T> | undefined>(read());
    } catch (error) {
      fail(error);
      return () => {};
    }
    const subscription = source.subscribe({
      next: (info) => this.#info.next(info ?? undefined),
      error: fail,
    });
    return () => {
      if (typeof subscription === 'function') subscription();
      else subscription?.unsubscribe();
    };
  }
}

async function run(action: (() => MaybeAsync<unknown>) | undefined, listeners: Set<() => void>) {
  if (!action) return;
  await resolveMaybeAsync(action());
  for (const listener of [...listeners]) listener();
}

function listen(listeners: Set<() => void>, listener: () => void) {
  const relay = () => listener();
  listeners.add(relay);
  return () => {
    listeners.delete(relay);
  };
}
