import {
  SdBrowserStorageAdapter,
  type SdPersistenceStorageAdapter,
  type SdPersistenceSerializer,
  type SdPersistenceStorageArea,
} from '../persistence/index.js';
import { EntryStore } from '../persistence/entries.js';
import { ValueChannel } from '../subscription.js';
import type { ISdCacheConfiguration, SdCache, SdCacheOption, SdCacheWithDefault } from './cache.model.js';
import {
  SD_CACHE_DEFAULT_MAX_MEMORY_ENTRIES,
  type SdCacheSnapshot,
  type SdCacheStoredValue,
} from './cache.model.js';
interface CacheHandleFacade {
  emit: (present: boolean, value: unknown) => void;
  complete: () => void;
}

interface CacheState {
  entry?: SdCacheStoredValue<unknown>;
  hydrated: boolean;
  handles: Set<CacheHandleFacade>;
  generation: number;
  inFlight?: { generation: number; promise: Promise<unknown> };
  disposed: boolean;
}

type CacheEntryRead =
  { status: 'found'; entry: SdCacheStoredValue<unknown> } | { status: 'absent' } | { status: 'unavailable' };

interface NormalizedCacheOption {
  publicOption: SdCacheOption<unknown>;
  area: SdPersistenceStorageArea | 'memory';
  storageKey: string;
  legacyStorageKey?: string;
  ownerDigest: string;
  identityDigest: string;
  ttlMs?: number;
  serializer: SdPersistenceSerializer;
}

interface CacheHandleOperations<T, TRead> {
  get: () => TRead;
  snapshot: () => SdCacheSnapshot<T>;
  set: (data: T) => void;
  has: () => boolean;
  remove: () => void;
  release: () => void;
  destroy: () => void;
  load: (callback: () => Promise<T>) => Promise<T>;
}

/** Create shared, versioned cache handles with bounded in-memory retention. */
export class SdCacheService {
  readonly #configuration: ISdCacheConfiguration;
  readonly #entries: EntryStore;
  readonly #maxMemoryEntries: number;
  #destroyed = false;
  readonly #states = new Map<string, CacheState>();
  readonly #remoteQueues = new Map<string, Promise<void>>();
  readonly #memoryEntries = new Map<string, SdCacheStoredValue<unknown>>();

  constructor(
    configuration: ISdCacheConfiguration = {},
    adapter: SdPersistenceStorageAdapter = new SdBrowserStorageAdapter(),
  ) {
    this.#configuration = configuration;
    this.#entries = new EntryStore(adapter);
    this.#maxMemoryEntries = this.#normalizeMaxMemoryEntries(configuration.maxMemoryEntries);
  }

  destroy() {
    if (this.#destroyed) return;
    this.#destroyed = true;
    for (const state of this.#states.values()) {
      state.disposed = true;
      state.generation += 1;
      state.entry = undefined;
      state.inFlight = undefined;
      for (const handle of state.handles) handle.complete();
      state.handles.clear();
    }
    this.#states.clear();
    this.#remoteQueues.clear();
    this.#memoryEntries.clear();

    this.#entries.clear();
  }
  create<T>(key: string | object, option: SdCacheOption<T> & { default: T }): SdCacheWithDefault<T>;
  create<T = unknown>(key: string | object, option?: SdCacheOption<unknown>): SdCache<T>;
  create<T = unknown>(
    key: string | object,
    option: SdCacheOption<T> = {},
  ): SdCache<T> | SdCacheWithDefault<T> {
    if (this.#destroyed) throw new Error('Cache service has been destroyed');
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

  #getOrCreateState(normalized: NormalizedCacheOption): CacheState {
    const existing = this.#states.get(normalized.ownerDigest);
    if (existing) return existing;
    const state: CacheState = {
      hydrated: false,
      handles: new Set<CacheHandleFacade>(),
      generation: 0,
      disposed: false,
    };
    this.#states.set(normalized.ownerDigest, state);
    this.#hydrateState(state, normalized);
    return state;
  }

  #createOptionalHandle<T>(state: CacheState, normalized: NormalizedCacheOption): SdCache<T> {
    const initial = this.#readOptional<T>(state, normalized);
    const subject = new ValueChannel<T | undefined>(initial);
    const facade: CacheHandleFacade = {
      emit: (present, value) =>
        subject.next(present ? this.#entries.cloneAs<T>(normalized.serializer, value) : undefined),
      complete: () => subject.complete(),
    };
    const operations = this.#attachHandle<T, T | undefined>(state, normalized, facade, () =>
      this.#readOptional<T>(state, normalized),
    );
    return { ...operations, observer: subject };
  }

  #createDefaultHandle<T>(
    state: CacheState,
    normalized: NormalizedCacheOption,
    defaultSnapshot: T,
  ): SdCacheWithDefault<T> {
    const read = (): T => this.#readWithDefault(state, normalized, defaultSnapshot);
    const subject = new ValueChannel<T>(read());
    const facade: CacheHandleFacade = {
      emit: (present, value) =>
        subject.next(
          present
            ? this.#entries.cloneAs<T>(normalized.serializer, value)
            : this.#entries.cloneAs<T>(normalized.serializer, defaultSnapshot),
        ),
      complete: () => subject.complete(),
    };
    const operations = this.#attachHandle<T, T>(state, normalized, facade, read);
    return { ...operations, observer: subject };
  }

  #attachHandle<T, TRead extends T | undefined>(
    state: CacheState,
    normalized: NormalizedCacheOption,
    facade: CacheHandleFacade,
    read: () => TRead,
  ): CacheHandleOperations<T, TRead> {
    state.handles.add(facade);
    let active = true;
    const assertActive = (): void => {
      if (!active || state.disposed || this.#destroyed) throw new Error('Cache handle has been destroyed');
    };
    const get = (): TRead => {
      assertActive();
      return read();
    };
    const snapshot = (): SdCacheSnapshot<T> => {
      assertActive();
      const entry = this.#getValidEntry(state, normalized);
      return entry === undefined
        ? { present: false }
        : { present: true, value: this.#entries.cloneAs<T>(normalized.serializer, entry.data) };
    };
    const set = (data: T): void => {
      assertActive();
      this.#setEntry(state, normalized, data, true);
      this.#broadcast(state);
    };
    const has = (): boolean => {
      assertActive();
      return this.#getValidEntry(state, normalized) !== undefined;
    };
    const remove = (): void => {
      assertActive();
      this.#removeEntry(state, normalized, true);
      this.#broadcast(state);
    };
    const releaseFacade = (): void => {
      if (!active) return;
      active = false;
      state.handles.delete(facade);
      facade.complete();
      if (state.handles.size > 0) return;
      state.disposed = true;
      state.generation += 1;
      state.entry = undefined;
      state.inFlight = undefined;
      this.#states.delete(normalized.ownerDigest);
    };
    const release = (): void => releaseFacade();
    const destroy = (): void => {
      if (!active) return;
      releaseFacade();
      if (normalized.area !== 'memory') return;
      this.#memoryEntries.delete(normalized.ownerDigest);
      if (state.disposed) return;
      state.generation += 1;
      state.entry = undefined;
      state.hydrated = true;
      this.#broadcast(state);
    };
    const load = (callback: () => Promise<T>): Promise<T> => {
      try {
        assertActive();
      } catch (error: unknown) {
        return Promise.reject(error);
      }
      const entry = this.#getValidEntry(state, normalized);
      if (entry) return Promise.resolve(this.#entries.cloneAs<T>(normalized.serializer, entry.data));
      const generation = state.generation;
      if (state.inFlight?.generation === generation) {
        return state.inFlight.promise.then((value) => this.#entries.cloneAs<T>(normalized.serializer, value));
      }
      const promise = this.#loadMiss(state, normalized, callback, generation);
      state.inFlight = { generation, promise };
      void promise
        .finally(() => {
          if (state.inFlight?.promise === promise) state.inFlight = undefined;
        })
        .catch(() => undefined);
      return promise;
    };
    return { get, snapshot, set, has, remove, release, destroy, load };
  }

  async #loadMiss<T>(
    state: CacheState,
    normalized: NormalizedCacheOption,
    callback: () => Promise<T>,
    generation: number,
  ): Promise<T> {
    const remote = await this.#readRemote(normalized);
    if (remote) {
      if (!state.disposed && state.generation === generation) {
        state.entry = this.#cloneEntry(remote, normalized.serializer);
        state.hydrated = true;
        state.generation += 1;
        this.#writePersistent(normalized, state.entry);
        this.#broadcast(state);
      }
      return this.#entries.cloneAs<T>(normalized.serializer, remote.data);
    }

    if (this.#destroyed) throw new Error('Cache service has been destroyed');
    const result = await callback();
    if (result !== null && result !== undefined && !state.disposed && state.generation === generation) {
      this.#setEntry(state, normalized, result, true);
      this.#broadcast(state);
    }
    if (result === null || result === undefined) return result;
    return this.#entries.cloneAs<T>(normalized.serializer, result);
  }

  #normalize<T>(key: string | object, option: SdCacheOption<T>): NormalizedCacheOption {
    const area = option.type ?? 'memory';
    const ttlMs = this.#normalizeTtl(option);
    return {
      area,
      ttlMs,
      publicOption: option,
      ...this.#entries.identify(
        'cache',
        key,
        area,
        option,
        this.#configuration,
        this.#configuration.convertKey,
        ttlMs,
      ),
    };
  }
  #normalizeTtl<T>(option: SdCacheOption<T>): number | undefined {
    const candidate = option.ttlMs ?? (option.hours === undefined ? undefined : option.hours * 3_600_000);
    if (candidate === undefined || !Number.isFinite(candidate) || candidate <= 0) return undefined;
    return Math.min(candidate, Number.MAX_SAFE_INTEGER);
  }

  #readOptional<T>(state: CacheState, normalized: NormalizedCacheOption): T | undefined {
    const entry = this.#getValidEntry(state, normalized);
    return entry ? this.#entries.cloneAs<T>(normalized.serializer, entry.data) : undefined;
  }

  #readWithDefault<T>(state: CacheState, normalized: NormalizedCacheOption, defaultSnapshot: T): T {
    const entry = this.#getValidEntry(state, normalized);
    return entry
      ? this.#entries.cloneAs<T>(normalized.serializer, entry.data)
      : this.#entries.cloneAs<T>(normalized.serializer, defaultSnapshot);
  }

  #getValidEntry(
    state: CacheState,
    normalized: NormalizedCacheOption,
  ): SdCacheStoredValue<unknown> | undefined {
    if (!state.hydrated) {
      this.#hydrateState(state, normalized);
    }
    if (!state.entry) return undefined;
    if (this.#isExpired(state.entry, normalized.ttlMs)) {
      this.#removeEntry(state, normalized, true);
      this.#broadcast(state);
      return undefined;
    }
    if (normalized.area === 'memory') this.#refreshMemoryRecency(normalized.ownerDigest);
    return state.entry;
  }

  #isExpired(entry: SdCacheStoredValue<unknown>, ttlMs: number | undefined): boolean {
    return ttlMs !== undefined && entry.createdOn.getTime() + ttlMs <= Date.now();
  }

  #hydrateState(state: CacheState, normalized: NormalizedCacheOption): void {
    const read = this.#readEntry(normalized);
    state.entry = read.status === 'found' ? read.entry : undefined;
    state.hydrated = read.status !== 'unavailable';
  }

  #setEntry(
    state: CacheState,
    normalized: NormalizedCacheOption,
    data: unknown,
    notifyRemote: boolean,
  ): void {
    const entry: SdCacheStoredValue<unknown> = {
      data: normalized.serializer.clone(data),
      createdOn: new Date(),
    };
    state.entry = entry;
    state.hydrated = true;
    state.generation += 1;
    this.#writePersistent(normalized, entry);
    if (notifyRemote) this.#safeRemoteSet(normalized, entry);
  }

  #removeEntry(state: CacheState, normalized: NormalizedCacheOption, notifyRemote: boolean): void {
    state.entry = undefined;
    state.hydrated = true;
    state.generation += 1;
    if (normalized.area === 'memory') this.#memoryEntries.delete(normalized.ownerDigest);
    else this.#entries.writeTombstone(normalized);
    if (notifyRemote) void this.#safeRemoteRemove(normalized);
  }

  #broadcast(state: CacheState): void {
    const present = state.entry !== undefined;
    const value = state.entry?.data;
    for (const handle of state.handles) handle.emit(present, value);
  }

  #readEntry(normalized: NormalizedCacheOption): CacheEntryRead {
    if (normalized.area === 'memory') {
      const entry = this.#memoryEntries.get(normalized.ownerDigest);
      if (!entry) return { status: 'absent' };
      this.#touchMemoryEntry(normalized.ownerDigest, entry);
      return { status: 'found', entry: this.#cloneEntry(entry, normalized.serializer) };
    }

    return this.#entries.readEntry(normalized);
  }
  #writePersistent(normalized: NormalizedCacheOption, entry: SdCacheStoredValue<unknown>): boolean {
    if (normalized.area === 'memory') {
      this.#touchMemoryEntry(normalized.ownerDigest, this.#cloneEntry(entry, normalized.serializer));
      this.#evictMemoryOverflow();
      return true;
    }

    return this.#entries.writePersistent(normalized, entry);
  }
  #readRemote(normalized: NormalizedCacheOption): Promise<SdCacheStoredValue<unknown> | undefined> {
    return this.#enqueueRemote(normalized, async () => {
      const get = this.#configuration?.get;
      if (!get) return undefined;
      const entry = this.#entries.validateEntry(await get(normalized.storageKey, normalized.publicOption));
      if (!entry || !this.#isExpired(entry, normalized.ttlMs)) return entry;
      const remove = this.#configuration?.remove;
      if (remove) await remove(normalized.storageKey, normalized.publicOption);
      return undefined;
    });
  }

  #safeRemoteSet(normalized: NormalizedCacheOption, entry: SdCacheStoredValue<unknown>): void {
    const set = this.#configuration?.set;
    if (!set) return;
    void this.#enqueueRemote(normalized, () =>
      set(normalized.storageKey, this.#cloneEntry(entry, normalized.serializer), normalized.publicOption),
    );
  }

  #safeRemoteRemove(normalized: NormalizedCacheOption): Promise<void | undefined> {
    const remove = this.#configuration?.remove;
    if (!remove) return Promise.resolve();
    return this.#enqueueRemote(normalized, () => remove(normalized.storageKey, normalized.publicOption));
  }

  #enqueueRemote<T>(
    normalized: NormalizedCacheOption,
    operation: () => Promise<T> | T,
  ): Promise<T | undefined> {
    const previous = this.#remoteQueues.get(normalized.ownerDigest) ?? Promise.resolve();
    const result = previous.then(async () => {
      try {
        if (this.#destroyed) return undefined;
        return await operation();
      } catch {
        // A failed remote operation cannot poison later work for this identity.
        return undefined;
      }
    });
    const tail = result.then(() => undefined);
    this.#remoteQueues.set(normalized.ownerDigest, tail);
    void tail.then(() => {
      if (this.#remoteQueues.get(normalized.ownerDigest) === tail)
        this.#remoteQueues.delete(normalized.ownerDigest);
    });
    return result;
  }

  #normalizeMaxMemoryEntries(value: number | undefined): number {
    if (value === undefined || !Number.isFinite(value) || value < 1)
      return SD_CACHE_DEFAULT_MAX_MEMORY_ENTRIES;
    return Math.floor(value);
  }

  // why: Map giữ thứ tự chèn, nên delete-rồi-set đẩy key về cuối = "vừa dùng gần nhất".
  // Đây là toàn bộ cơ chế recency của LRU, không cần cấu trúc dữ liệu phụ.
  #touchMemoryEntry(ownerDigest: string, entry: SdCacheStoredValue<unknown>): void {
    this.#memoryEntries.delete(ownerDigest);
    this.#memoryEntries.set(ownerDigest, entry);
  }

  // why: bản chỉ-đọc của #touchMemoryEntry — KHÔNG ghi lại value. Handle còn mở đọc từ
  // state.entry (bản clone riêng), nên nếu key đã bị evict thì đọc không được phép hồi sinh nó:
  // "handle còn mở vẫn phục vụ giá trị của chính nó dù entry chung đã bị evict" là hành vi đã
  // ghi trong sd-cache.md.
  #refreshMemoryRecency(ownerDigest: string): void {
    const entry = this.#memoryEntries.get(ownerDigest);
    if (entry === undefined) return;
    this.#touchMemoryEntry(ownerDigest, entry);
  }

  #evictMemoryOverflow(): void {
    while (this.#memoryEntries.size > this.#maxMemoryEntries) {
      const oldest = this.#memoryEntries.keys().next().value;
      if (oldest === undefined) return;
      this.#memoryEntries.delete(oldest);
    }
  }

  #cloneEntry(
    entry: SdCacheStoredValue<unknown>,
    serializer: SdPersistenceSerializer,
  ): SdCacheStoredValue<unknown> {
    return { data: serializer.clone(entry.data), createdOn: new Date(entry.createdOn) };
  }
}
