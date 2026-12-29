// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/permission), MIT.
// React differences: components hear of changes, calls at the same time share one request, and a request answered after
// `reset` or `invalidate` is dropped.
import { resolveMaybeAsync } from '@sdcorejs/utils/models';
import { SdCacheService } from '../../../services/cache/index.js';
import {
  SD_PERMISSION_PUBLIC,
  type ISdPermissionConfiguration,
  type SdPermissionInput,
  type SdPermissionRoute,
} from './permission.model.js';

type Key = string | undefined;
interface Answer {
  readonly codes: readonly string[];
  /** Came from the server, so it is worth keeping. */
  readonly fresh?: boolean;
}

/** What the components see. A new object after each change. */
export interface SdPermissionState {
  readonly service: SdPermissionService;
  /** True when the permissions of every source are loaded. */
  readonly loaded: boolean;
  /** Whether the user has the permission, or one of several. An empty value is refused. */
  readonly hasPermission: (permission: SdPermissionInput, key?: string) => boolean;
}

/**
 * Loads the permission codes of the user and answers questions about them. It decides what the page shows. The server has
 * to check every request itself.
 */
export class SdPermissionService {
  readonly #configurations: readonly ISdPermissionConfiguration[];
  readonly #codes = new Map<Key, ReadonlySet<string>>();
  readonly #pending = new Map<Key, Promise<Answer>>();
  readonly #listeners = new Set<() => void>();
  readonly #reported = new Set<string>();
  #cache?: SdCacheService;
  #state: SdPermissionState;

  /** @throws Error when two sources have the same key. */
  constructor(
    configuration: ISdPermissionConfiguration | readonly ISdPermissionConfiguration[],
    cache?: SdCacheService,
  ) {
    this.#configurations = 'loadPermissions' in configuration ? [configuration] : [...configuration];
    this.#cache = cache;
    const keys = this.#configurations.map(({ key }) => key);
    const twice = keys.findIndex((key, index) => keys.indexOf(key) !== index);
    if (twice >= 0) throw new Error(`[Permission] Duplicate permission configuration key: ${keys[twice]}`);
    this.#state = this.#read();
  }

  /** The current answers. */
  get state(): SdPermissionState {
    return this.#state;
  }

  /** Whether the codes of one source are there. `loaded` of the state asks this about every source. */
  readonly isLoaded = (key?: string): boolean => this.#codes.has(this.#resolve(key));

  /** Hear of loaded and forgotten permissions. */
  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  /** Load the codes of one source. A loaded source answers at once. A failed request counts as no permission. */
  readonly loadPermissions = async (key?: string): Promise<readonly string[]> => {
    const own = this.#resolve(key);
    const known = this.#codes.get(own);
    if (known) return [...known];
    let request = this.#pending.get(own);
    if (!request) {
      request = this.#request(own);
      this.#pending.set(own, request);
    }
    const { codes, fresh } = await request;
    const distinct = [...new Set(codes)];
    // After a reset during the request, the answer may belong to another user. Drop it.
    if (this.#pending.get(own) === request) {
      this.#pending.delete(own);
      this.#codes.set(own, new Set(distinct));
      if (fresh) this.#keep(own, distinct);
      this.#change();
    }
    return distinct;
  };

  /** Load the codes of every source. */
  readonly loadAllPermissions = async (): Promise<void> => {
    await Promise.all(this.#configurations.map(({ key }) => this.loadPermissions(key)));
  };

  /** Forget everything, also in `sessionStorage`. Call it on sign-out: the next user must not inherit these codes. */
  readonly reset = (): void => {
    for (const configuration of this.#configurations) this.#keep(configuration.key, null);
    this.#pending.clear();
    this.#codes.clear();
    this.#change();
  };

  /** Forget one source. The next `loadPermissions` for it asks the server again. */
  readonly invalidate = (key?: string): void => {
    const own = this.#resolve(key);
    this.#keep(own, null);
    this.#pending.delete(own);
    this.#codes.delete(own);
    this.#change();
  };

  /** Whether the user has the permission, or one of several. An empty value is refused. */
  readonly hasPermission = (permission: SdPermissionInput, key?: string): boolean => {
    const own = this.#resolve(key);
    if (this.#find(own)?.disabled) return true;
    const asked = (Array.isArray(permission) ? permission : [permission]).filter(
      (code): code is string => typeof code === 'string' && !!code.trim(),
    );
    if (asked.includes(SD_PERMISSION_PUBLIC)) return true;
    if (!asked.length) {
      this.#report(
        'empty',
        'Access denied: an empty permission was checked. Pass a permission code, or SD_PERMISSION_PUBLIC for a part that everyone may see.',
        { permission, key },
      );
      return false;
    }
    const codes = this.#codes.get(own);
    return asked.some((code) => codes?.has(code));
  };

  /** For the loader of the outer route: load everything, refuse nothing. */
  readonly canActivate = async (): Promise<true> => {
    await this.loadAllPermissions();
    return true;
  };

  /**
   * For the loader of a page. A page that does not say what it needs is refused without `onForbidden`, because the
   * "forbidden" page may be the one that forgot, and would then open itself again and again.
   */
  readonly canActivateChild = async (route: SdPermissionRoute, url = ''): Promise<boolean> => {
    await this.loadAllPermissions();
    if (!Object.hasOwn(route, 'permission')) {
      this.#report(
        'route:' + url,
        `Access denied for "${url}": the route has no "permission". Add a permission code, or SD_PERMISSION_PUBLIC for a page that everyone may open.`,
      );
      return false;
    }
    if (this.hasPermission(route.permission, route.permissionKey)) return true;
    this.forbid(route.permissionKey);
    return false;
  };

  /** Run `onForbidden` of the source, or of the source without a key. */
  readonly forbid = (key?: string): void => {
    const handler = this.#find(key)?.onForbidden ?? this.#find(undefined)?.onForbidden;
    handler?.();
  };

  /** @throws Error when the source has no `getToken`. */
  readonly getToken = async (key?: string): Promise<string | undefined> => {
    const read = this.#find(this.#resolve(key))?.getToken;
    if (!read) throw new Error('[Permission] getToken is not configured');
    return (await resolveMaybeAsync(read())) || undefined;
  };

  /**
   * Read the claims of the current token. Nobody has checked its signature or its expiry, and anyone can write such a
   * token. Use the claims to show a name, never to decide what is allowed. Null without a readable token.
   */
  readonly readUnverifiedTokenClaims = async <T>(key?: string): Promise<T | null> => {
    const token = await this.getToken(key);
    if (!token) return null;
    try {
      const payload = (token.split('.')[1] ?? '').replace(/-/g, '+').replace(/_/g, '/');
      const bytes = Uint8Array.from(atob(payload), (character) => character.charCodeAt(0));
      return JSON.parse(new TextDecoder().decode(bytes)) as T;
    } catch (error) {
      console.error('[Permission] The token is not readable', error);
      return null;
    }
  };

  #find(key: Key) {
    return this.#configurations.find((item) => item.key === key);
  }

  /** The source that answers for a key: its own, else the one without a key. */
  #resolve(key: Key): Key {
    return this.#find(key) || !this.#find(undefined) ? key : undefined;
  }

  /** Read the kept codes, replace them, or remove them with null. Only for a source with `persistCache`. */
  #keep(key: Key, codes?: string[] | null): readonly string[] {
    if (!this.#find(key)?.persistCache) return [];
    this.#cache ??= new SdCacheService();
    const entry = this.#cache.create<string[]>('sd-permission.codes.' + (key ?? '__undefined__'), {
      type: 'session',
      default: [],
    });
    if (codes) entry.set(codes);
    else if (codes === null) entry.remove();
    const kept = entry.get();
    entry.release();
    return kept;
  }

  async #request(key: Key): Promise<Answer> {
    const configuration = this.#find(key);
    if (!configuration) return { codes: [] };
    const kept = this.#keep(key);
    if (kept.length) return { codes: kept };
    try {
      return { codes: (await resolveMaybeAsync(configuration.loadPermissions())) ?? [], fresh: true };
    } catch (error) {
      console.error('[Permission] Loading the permissions failed', error);
      return { codes: [] };
    }
  }

  #read(): SdPermissionState {
    return {
      service: this,
      loaded: this.#configurations.every(({ key }) => this.#codes.has(key)),
      hasPermission: (permission, key) => this.hasPermission(permission, key),
    };
  }

  #change() {
    this.#state = this.#read();
    for (const listener of [...this.#listeners]) listener();
  }

  /** Once for each reason. A component would repeat the message each time it renders. */
  #report(reason: string, message: string, detail?: object) {
    if (this.#reported.has(reason)) return;
    this.#reported.add(reason);
    console.error('[Permission] ' + message, ...(detail ? [detail] : []));
  }
}
