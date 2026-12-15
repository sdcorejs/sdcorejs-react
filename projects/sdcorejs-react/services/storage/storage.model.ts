import type { SdPersistenceIdentityCanonicalizer, SdPersistenceSerializer } from '../persistence/index.js';
import type { SdValueObserver } from '../subscription.js';

export interface SdStorageOption<T = unknown> {
  type?: 'local' | 'session';
  default?: T;
  args?: Readonly<Record<string, unknown>>;
  namespace?: string;
  version?: string | number;
  serializer?: SdPersistenceSerializer;
  identityCanonicalizer?: SdPersistenceIdentityCanonicalizer;
}

export interface SdStorage<T = unknown> {
  get: () => T | undefined;
  set: (data: T) => void;
  setSilent: (data: T) => void;
  has: () => boolean;
  remove: () => void;
  destroy: () => void;
  /**
   * Re-reads the persisted value, bypassing the in-memory entry shared by every live handle of the key.
   * Notifies subscribers only when the value changed and returns the value from that same read.
   */
  refresh: () => T | undefined;
  subject: SdValueObserver<T | undefined>;
  observer: SdValueObserver<T | undefined>;
}

export interface SdStorageWithDefault<T> extends Omit<
  SdStorage<T>,
  'get' | 'refresh' | 'subject' | 'observer'
> {
  get: () => T;
  /** Same as `SdStorage.refresh()`, returning the default when nothing is stored. */
  refresh: () => T;
  subject: SdValueObserver<T>;
  observer: SdValueObserver<T>;
}

export interface ISdStorageConfiguration {
  key?: (key: string) => string;
  namespace?: string;
  version?: string | number;
  serializer?: SdPersistenceSerializer;
  identityCanonicalizer?: SdPersistenceIdentityCanonicalizer;
}
