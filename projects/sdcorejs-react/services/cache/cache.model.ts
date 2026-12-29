import type { SdPersistenceIdentityCanonicalizer, SdPersistenceSerializer } from '../persistence/index.js';
import type { SdValueObserver } from '../subscription.js';

export interface SdCacheOption<T = unknown> {
  type?: 'memory' | 'session' | 'local';
  hours?: number;
  ttlMs?: number;
  default?: T;
  args?: Readonly<Record<string, unknown>>;
  namespace?: string;
  version?: string | number;
  serializer?: SdPersistenceSerializer;
  identityCanonicalizer?: SdPersistenceIdentityCanonicalizer;
}

export interface SdCache<T = unknown> {
  get: () => T | undefined;
  snapshot: () => SdCacheSnapshot<T>;
  set: (data: T) => void;
  has: () => boolean;
  remove: () => void;
  /** Releases only this facade while preserving its backing cache entry. */
  release: () => void;
  destroy: () => void;
  observer: SdValueObserver<T | undefined>;
  load: (callback: () => Promise<T>) => Promise<T>;
}

export type SdCacheSnapshot<T> = { present: false } | { present: true; value: T };

export interface SdCacheWithDefault<T> extends Omit<SdCache<T>, 'get' | 'observer'> {
  get: () => T;
  observer: SdValueObserver<T>;
}

export interface SdCacheStoredValue<T = unknown> {
  data: T;
  createdOn: Date;
}

export type SdCacheSetCallback = (
  key: string,
  value: SdCacheStoredValue<unknown>,
  option?: SdCacheOption<unknown>,
) => Promise<void> | void;

export type SdCacheGetCallback = (
  key: string,
  option?: SdCacheOption<unknown>,
) => Promise<SdCacheStoredValue<unknown> | undefined>;

export type SdCacheRemoveCallback = (key: string, option?: SdCacheOption<unknown>) => Promise<void> | void;

/** Maximum retained memory entries unless overridden per service. */
export const SD_CACHE_DEFAULT_MAX_MEMORY_ENTRIES = 500;

export interface ISdCacheConfiguration {
  convertKey?: (key: string) => string;
  namespace?: string;
  version?: string | number;
  serializer?: SdPersistenceSerializer;
  identityCanonicalizer?: SdPersistenceIdentityCanonicalizer;
  /** Maximum number of detached memory entries, default 500. */
  maxMemoryEntries?: number;
  set?: SdCacheSetCallback;
  get?: SdCacheGetCallback;
  remove?: SdCacheRemoveCallback;
}
