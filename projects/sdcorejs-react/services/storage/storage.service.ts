import {
  SdBrowserStorageAdapter,
  type SdPersistenceStorageAdapter,
  type SdPersistenceSerializer,
  type SdPersistenceStorageArea,
} from '../persistence/index.js';
import { EntryStore } from '../persistence/entries.js';
import { ValueChannel } from '../subscription.js';
import type {
  ISdStorageConfiguration,
  SdStorage,
  SdStorageOption,
  SdStorageWithDefault,
} from './storage.model.js';
import type { StorageEntry } from '../persistence/entries.js';
interface StorageHandleFacade {
  emit: (present: boolean, value: unknown) => void;
  complete: () => void;
}

interface StorageState {
  entry?: StorageEntry;
  hydrated: boolean;
  handles: Set<StorageHandleFacade>;
  disposed: boolean;
}

interface NormalizedStorageOption {
  area: SdPersistenceStorageArea;
  storageKey: string;
  legacyStorageKey?: string;
  ownerDigest: string;
  identityDigest: string;
  serializer: SdPersistenceSerializer;
}

interface StorageHandleOperations<T, TRead extends T | undefined> {
  get: () => TRead;
  set: (data: T) => void;
  setSilent: (data: T) => void;
  has: () => boolean;
  remove: () => void;
  destroy: () => void;
  refresh: () => TRead;
}

/** Create reactive handles for local or session storage. Values are cloned at the service boundary. */
export class SdStorageService {
  readonly #configuration: ISdStorageConfiguration;
  readonly #entries: EntryStore;
  readonly #states = new Map<string, StorageState>();
  #destroyed = false;

  constructor(
    configuration: ISdStorageConfiguration = {},
    adapter: SdPersistenceStorageAdapter = new SdBrowserStorageAdapter(),
  ) {
    this.#configuration = configuration;
    this.#entries = new EntryStore(adapter);
  }
  destroy() {
    if (this.#destroyed) return;
    this.#destroyed = true;
    for (const state of this.#states.values()) {
      state.disposed = true;
      state.entry = undefined;
      for (const handle of state.handles) handle.complete();
      state.handles.clear();
    }
    this.#states.clear();

    this.#entries.clear();
  }
  create<T>(key: string | object, option: SdStorageOption<T> & { default: T }): SdStorageWithDefault<T>;
  create<T = unknown>(key: string | object, option?: SdStorageOption<unknown>): SdStorage<T>;
  create<T = unknown>(
    key: string | object,
    option: SdStorageOption<T> = {},
  ): SdStorage<T> | SdStorageWithDefault<T> {
    if (this.#destroyed) throw new Error('Storage service has been destroyed');
    if (!key) throw new Error('Key is required');
    const normalized = this.#normalize(key, option);
    const state = this.#getOrCreateState(normalized);
    if (Object.prototype.hasOwnProperty.call(option, 'default')) {
      return this.#createDefaultHandle(
        state,
        normalized,
        this.#entries.cloneAs<T>(normalized.serializer, option.default),
      );
    }
    return this.#createOptionalHandle<T>(state, normalized);
  }

  #getOrCreateState(normalized: NormalizedStorageOption): StorageState {
    const existing = this.#states.get(normalized.ownerDigest);
    if (existing) return existing;
    const state: StorageState = {
      hydrated: false,
      handles: new Set<StorageHandleFacade>(),
      disposed: false,
    };
    this.#states.set(normalized.ownerDigest, state);
    this.#hydrateState(state, normalized);
    return state;
  }

  #createOptionalHandle<T>(state: StorageState, normalized: NormalizedStorageOption): SdStorage<T> {
    const read = (): T | undefined => this.#readOptional<T>(state, normalized);
    const project = (entry: StorageEntry | undefined): T | undefined =>
      this.#projectOptional<T>(normalized, entry);
    const subject = new ValueChannel<T | undefined>(read());
    const facade: StorageHandleFacade = {
      emit: (present, value) =>
        subject.next(present ? this.#entries.cloneAs<T>(normalized.serializer, value) : undefined),
      complete: () => subject.complete(),
    };
    const operations = this.#attachHandle<T, T | undefined>(state, normalized, facade, read, project);
    return { ...operations, subject, observer: subject };
  }

  #createDefaultHandle<T>(
    state: StorageState,
    normalized: NormalizedStorageOption,
    defaultSnapshot: T,
  ): SdStorageWithDefault<T> {
    const read = (): T => this.#readWithDefault(state, normalized, defaultSnapshot);
    const project = (entry: StorageEntry | undefined): T =>
      this.#projectWithDefault(normalized, entry, defaultSnapshot);
    const subject = new ValueChannel<T>(read());
    const facade: StorageHandleFacade = {
      emit: (present, value) => {
        const next = present
          ? this.#entries.cloneAs<T>(normalized.serializer, value)
          : this.#entries.cloneAs<T>(normalized.serializer, defaultSnapshot);
        subject.next(this.#entries.cloneAs<T>(normalized.serializer, next));
      },
      complete: () => subject.complete(),
    };
    const operations = this.#attachHandle<T, T>(state, normalized, facade, read, project);
    return { ...operations, subject, observer: subject };
  }

  #attachHandle<T, TRead extends T | undefined>(
    state: StorageState,
    normalized: NormalizedStorageOption,
    facade: StorageHandleFacade,
    read: () => TRead,
    project: (entry: StorageEntry | undefined) => TRead,
  ): StorageHandleOperations<T, TRead> {
    state.handles.add(facade);
    let active = true;
    const assertActive = (): void => {
      if (!active || state.disposed || this.#destroyed) throw new Error('Storage handle has been destroyed');
    };
    const get = (): TRead => {
      assertActive();
      return read();
    };
    const write = (data: T, emit: boolean): void => {
      assertActive();
      const entry: StorageEntry = { data: normalized.serializer.clone(data), createdOn: new Date() };
      state.entry = entry;
      state.hydrated = true;
      this.#entries.writePersistent(normalized, entry);
      if (emit) this.#broadcast(state);
    };
    const set = (data: T): void => write(data, true);
    const setSilent = (data: T): void => write(data, false);
    const has = (): boolean => {
      assertActive();
      return this.#ensureEntry(state, normalized) !== undefined;
    };
    const remove = (): void => {
      assertActive();
      state.entry = undefined;
      state.hydrated = true;
      this.#entries.writeTombstone(normalized);
      this.#broadcast(state);
    };
    const destroy = (): void => {
      if (!active) return;
      active = false;
      state.handles.delete(facade);
      facade.complete();
      if (state.handles.size > 0) return;
      state.disposed = true;
      state.entry = undefined;
      this.#states.delete(normalized.ownerDigest);
    };
    const refresh = (): TRead => {
      assertActive();
      // Use the exact adapter read that determined the notification.
      return project(this.#refreshState(state, normalized));
    };
    return { get, set, setSilent, has, remove, destroy, refresh };
  }

  #normalize<T>(key: string | object, option: SdStorageOption<T>): NormalizedStorageOption {
    const area = option.type ?? 'local';
    return {
      area,
      ...this.#entries.identify('storage', key, area, option, this.#configuration, this.#configuration.key),
    };
  }
  #readOptional<T>(state: StorageState, normalized: NormalizedStorageOption): T | undefined {
    return this.#projectOptional<T>(normalized, this.#ensureEntry(state, normalized));
  }

  #readWithDefault<T>(state: StorageState, normalized: NormalizedStorageOption, defaultSnapshot: T): T {
    return this.#projectWithDefault(normalized, this.#ensureEntry(state, normalized), defaultSnapshot);
  }

  #projectOptional<T>(normalized: NormalizedStorageOption, entry: StorageEntry | undefined): T | undefined {
    return entry ? this.#entries.cloneAs<T>(normalized.serializer, entry.data) : undefined;
  }

  #projectWithDefault<T>(
    normalized: NormalizedStorageOption,
    entry: StorageEntry | undefined,
    defaultSnapshot: T,
  ): T {
    return entry
      ? this.#entries.cloneAs<T>(normalized.serializer, entry.data)
      : this.#entries.cloneAs<T>(normalized.serializer, defaultSnapshot);
  }

  #ensureEntry(state: StorageState, normalized: NormalizedStorageOption): StorageEntry | undefined {
    if (!state.hydrated) {
      this.#hydrateState(state, normalized);
    }
    return state.entry;
  }

  #hydrateState(state: StorageState, normalized: NormalizedStorageOption): void {
    const read = this.#entries.readEntry(normalized);
    state.entry = read.status === 'found' ? read.entry : undefined;
    state.hydrated = read.status !== 'unavailable';
  }

  #refreshState(state: StorageState, normalized: NormalizedStorageOption): StorageEntry | undefined {
    const previous = state.entry;
    this.#hydrateState(state, normalized);
    if (!this.#sameEntryData(normalized.serializer, previous, state.entry)) this.#broadcast(state);
    return state.entry;
  }

  #sameEntryData(
    serializer: SdPersistenceSerializer,
    left: StorageEntry | undefined,
    right: StorageEntry | undefined,
  ): boolean {
    if (left === undefined || right === undefined) return left === right;
    try {
      return (
        this.#entries.stringifyData(serializer, left.data) ===
        this.#entries.stringifyData(serializer, right.data)
      );
    } catch {
      return false;
    }
  }

  #broadcast(state: StorageState): void {
    const present = state.entry !== undefined;
    const value = state.entry?.data;
    for (const handle of state.handles) handle.emit(present, value);
  }
}
