import {
  type SdPersistenceStorageAdapter,
  type SdPersistenceIdentityCanonicalizer,
  type SdPersistenceSerializer,
  type SdPersistenceStorageArea,
  SdGraphSerializer,
  SdGraphIdentityCanonicalizer,
  canonicalizeSdPersistenceValue,
  buildSdPersistenceKey,
  digestSdPersistenceKey,
  parseSdPersistenceEnvelope,
  readSdPersistenceStorageItem,
  stringifySdPersistenceTombstoneEnvelope,
  stringifySdPersistenceValueEnvelope,
} from './index.js';
import { Utilities } from '@sdcorejs/utils/fns';

export interface StorageEntry {
  data: unknown;
  createdOn: Date;
}
type EntryRead = { status: 'found'; entry: StorageEntry } | { status: 'absent' } | { status: 'unavailable' };
interface IdentityOptions {
  namespace?: string;
  version?: string | number;
  serializer?: SdPersistenceSerializer;
  identityCanonicalizer?: SdPersistenceIdentityCanonicalizer;
}
interface EntryOptions extends IdentityOptions {
  default?: unknown;
  args?: Readonly<Record<string, unknown>>;
}
interface EntryKey {
  area: SdPersistenceStorageArea | 'memory';
  storageKey: string;
  legacyStorageKey?: string;
  identityDigest: string;
  ownerDigest: string;
  serializer: SdPersistenceSerializer;
}

/** Private storage format and quarantine shared by cache and storage. */
export class EntryStore {
  readonly #failedOwners = new Map<string, true>();
  readonly #maxFailedOwners = 256;
  readonly #defaultSerializer = new SdGraphSerializer();
  readonly #defaultIdentityCanonicalizer = new SdGraphIdentityCanonicalizer();
  readonly #adapter: SdPersistenceStorageAdapter;
  constructor(adapter: SdPersistenceStorageAdapter) {
    this.#adapter = adapter;
  }
  clear() {
    this.#failedOwners.clear();
  }

  identify(
    kind: 'storage' | 'cache',
    key: string | object,
    area: EntryKey['area'],
    option: EntryOptions,
    defaults: IdentityOptions,
    convert?: (key: string) => string,
    ttlMs?: number,
  ): Omit<EntryKey, 'area'> {
    const serializer = option.serializer ?? defaults.serializer ?? this.#defaultSerializer;
    const canonicalizer =
      option.identityCanonicalizer ?? defaults.identityCanonicalizer ?? this.#defaultIdentityCanonicalizer;
    const canonical = (value: unknown, field: string) =>
      canonicalizeSdPersistenceValue(canonicalizer, value, kind + ' ' + field);
    const canonicalKey = canonical(key, 'key');
    const rewrite = (base: string) => {
      try {
        return convert?.(base) ?? base;
      } catch {
        return base;
      }
    };
    let legacyStorageKey: string | undefined;
    try {
      legacyStorageKey = rewrite(
        kind === 'cache' ? Utilities.hash({ key }) : typeof key === 'string' ? key : Utilities.hash(key),
      );
    } catch {
      /* Cyclic keys have no legacy representation. */
    }
    const namespace = option.namespace ?? defaults.namespace;
    const version = option.version ?? defaults.version;
    const optional = (tag: string, value: unknown, present = value !== undefined) => ({
      tag,
      value: present ? '1' + canonical(value, tag) : '0',
    });
    if (typeof serializer.format !== 'string' || !serializer.format)
      throw new Error('Persistence serializer format must be a non-empty string');
    if (typeof canonicalizer.format !== 'string' || !canonicalizer.format)
      throw new Error('Persistence identity canonicalizer format must be a non-empty string');
    const fields = [
      { tag: 'area', value: canonical(area, 'area') },
      optional('namespace', namespace),
      optional('version', version),
      ...(kind === 'cache' ? [optional('ttlMs', ttlMs)] : []),
      optional('args', option.args, Object.hasOwn(option, 'args')),
      optional('default', option.default, Object.hasOwn(option, 'default')),
      { tag: 'serializer', value: serializer.format },
      { tag: 'identityCanonicalizer', value: canonicalizer.format },
    ];
    const identityDigest = digestSdPersistenceKey(buildSdPersistenceKey(canonicalKey, fields));
    const storageKey = rewrite('sdcorejs.' + kind + '@1:' + identityDigest);
    const ownerDigest = digestSdPersistenceKey(
      buildSdPersistenceKey(storageKey, [{ tag: 'area', value: area }]),
    );
    return { storageKey, legacyStorageKey, ownerDigest, identityDigest, serializer };
  }
  readEntry(normalized: EntryKey): EntryRead {
    if (normalized.area === 'memory') throw new Error('Expected persistent storage');
    if (this.#failedOwners.has(normalized.ownerDigest)) return { status: 'unavailable' };
    const primary = readSdPersistenceStorageItem(this.#adapter, normalized.area, normalized.storageKey);
    if (primary.status === 'found') {
      let envelope: ReturnType<typeof parseSdPersistenceEnvelope>;
      try {
        envelope = parseSdPersistenceEnvelope(
          primary.value,
          normalized.identityDigest,
          normalized.serializer.format,
        );
      } catch {
        this.writeTombstone(normalized);
        return { status: 'absent' };
      }
      if (envelope?.kind === 'tombstone') return { status: 'absent' };
      const entry =
        envelope?.kind === 'value'
          ? this.#parseCurrentEntry(envelope.payload, normalized.serializer)
          : undefined;
      if (entry) return { status: 'found', entry };
      this.writeTombstone(normalized);
      return { status: 'absent' };
    }
    if (primary.status === 'unavailable') return { status: 'unavailable' };
    if (normalized.legacyStorageKey === undefined) return { status: 'absent' };
    const legacyRead = readSdPersistenceStorageItem(
      this.#adapter,
      normalized.area,
      normalized.legacyStorageKey,
    );
    if (legacyRead.status === 'unavailable') return { status: 'unavailable' };
    if (legacyRead.status === 'absent') return { status: 'absent' };
    const legacy = this.#parseLegacy(legacyRead.value);
    if (!legacy) {
      this.writeTombstone(normalized);
      return { status: 'absent' };
    }
    this.writePersistent(normalized, legacy);
    return { status: 'found', entry: legacy };
  }

  #parseCurrentEntry(payload: string, serializer: SdPersistenceSerializer): StorageEntry | undefined {
    try {
      return this.validateEntry(serializer.parse<unknown>(payload));
    } catch {
      return undefined;
    }
  }

  #parseLegacy(raw: string): StorageEntry | undefined {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!this.#hasExactEntryKeys(parsed)) return undefined;
      const createdOn = this.#toValidDate(parsed['createdOn']);
      return createdOn ? { data: parsed['data'], createdOn } : undefined;
    } catch {
      return undefined;
    }
  }

  validateEntry(value: unknown): StorageEntry | undefined {
    if (!this.#hasExactEntryKeys(value)) return undefined;
    const createdOn = this.#toValidDate(value['createdOn']);
    return createdOn ? { data: value['data'], createdOn } : undefined;
  }

  #toValidDate(value: unknown): Date | undefined {
    const date =
      value instanceof Date
        ? value
        : typeof value === 'string' || typeof value === 'number'
          ? new Date(value)
          : undefined;
    return date && Number.isFinite(date.getTime()) ? date : undefined;
  }

  writePersistent(normalized: EntryKey, entry: StorageEntry): boolean {
    if (normalized.area === 'memory') throw new Error('Expected persistent storage');
    try {
      const payload = normalized.serializer.stringify(entry);
      if (
        this.#adapter.setItem(
          normalized.area,
          normalized.storageKey,
          stringifySdPersistenceValueEnvelope(
            normalized.identityDigest,
            normalized.serializer.format,
            payload,
          ),
        )
      ) {
        this.#clearFailedOwner(normalized.ownerDigest);
        return true;
      }
    } catch {
      // Fall through to canonical quarantine.
    }
    this.#safeRemove(normalized.area, normalized.storageKey);
    if (this.#tryPersistTombstone(normalized)) {
      this.#clearFailedOwner(normalized.ownerDigest);
      return false;
    }
    this.#recordFailedOwner(normalized.ownerDigest);
    return false;
  }

  #safeRemove(area: SdPersistenceStorageArea, key: string): boolean {
    try {
      return this.#adapter.removeItem(area, key);
    } catch {
      return false;
    }
  }

  writeTombstone(normalized: EntryKey): boolean {
    if (normalized.area === 'memory') throw new Error('Expected persistent storage');
    if (this.#tryPersistTombstone(normalized)) {
      this.#clearFailedOwner(normalized.ownerDigest);
      return true;
    }
    this.#safeRemove(normalized.area, normalized.storageKey);
    this.#recordFailedOwner(normalized.ownerDigest);
    return false;
  }

  #tryPersistTombstone(normalized: EntryKey): boolean {
    if (normalized.area === 'memory') throw new Error('Expected persistent storage');
    try {
      return this.#adapter.setItem(
        normalized.area,
        normalized.storageKey,
        stringifySdPersistenceTombstoneEnvelope(normalized.identityDigest, normalized.serializer.format),
      );
    } catch {
      return false;
    }
  }

  #clearFailedOwner(ownerDigest: string): void {
    this.#failedOwners.delete(ownerDigest);
  }

  #recordFailedOwner(ownerDigest: string): void {
    this.#failedOwners.delete(ownerDigest);
    this.#failedOwners.set(ownerDigest, true);
    if (this.#failedOwners.size <= this.#maxFailedOwners) return;
    const oldest = this.#failedOwners.keys().next().value;
    if (oldest !== undefined) this.#failedOwners.delete(oldest);
  }

  cloneAs<T>(serializer: SdPersistenceSerializer, value: unknown): T {
    const entry = serializer.parse<{ data: T; createdOn: Date }>(this.stringifyData(serializer, value));
    return entry.data;
  }

  stringifyData(serializer: SdPersistenceSerializer, value: unknown): string {
    return serializer.stringify({ data: value, createdOn: new Date(0) });
  }

  #isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

  #hasExactEntryKeys(value: unknown): value is Record<string, unknown> {
    return (
      this.#isRecord(value) &&
      Reflect.ownKeys(value).length === 2 &&
      Object.prototype.hasOwnProperty.call(value, 'data') &&
      Object.prototype.hasOwnProperty.call(value, 'createdOn')
    );
  }
}
