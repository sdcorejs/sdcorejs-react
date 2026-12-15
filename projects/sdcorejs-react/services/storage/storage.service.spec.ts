import { describe, it, expect, expectTypeOf, vi } from 'vitest';
import { SdStorageService } from './index.js';
import {
  SdBrowserStorageAdapter,
  readSdPersistenceStorageItem,
  type SdPersistenceStorageAdapter,
} from '../persistence/index.js';
import { SdCacheService } from '../cache/index.js';

function fixture() {
  const entries = new Map<string, string>();
  const adapter: SdPersistenceStorageAdapter = {
    getItem: (area, key) => entries.get(area + '/' + key) ?? null,
    setItem: (area, key, value) => {
      entries.set(area + '/' + key, value);
      return true;
    },
    removeItem: (area, key) => entries.delete(area + '/' + key),
  };
  return { adapter, entries };
}

describe('SdStorageService', () => {
  it('clones defaults and values, persists silent updates and emits only changed refresh snapshots', () => {
    const { adapter } = fixture();
    const first = new SdStorageService({}, adapter),
      second = new SdStorageService({}, adapter);
    const options = { default: { page: 1 } };
    const a = first.create('preferences', options);
    const b = first.create('preferences', options);
    const external = second.create('preferences', options);
    expectTypeOf(a.refresh()).toEqualTypeOf<{ page: number }>();
    const events = vi.fn();
    const detach = b.observer.subscribe(events);
    options.default.page = 8;
    expect(a.get().page).toBe(1);
    a.setSilent({ page: 2 });
    expect(b.get().page).toBe(2);
    expect(events).toHaveBeenCalledTimes(1);
    expect(external.refresh()).toEqual({ page: 2 });
    external.set({ page: 3 });
    expect(a.get().page).toBe(2);
    expect(a.refresh().page).toBe(3);
    b.refresh();
    expect(events).toHaveBeenCalledTimes(2);
    expect(events).toHaveBeenLastCalledWith({ page: 3 });
    detach();
    b.remove();
    expect(a.get()).toEqual({ page: 1 });
    first.destroy();
    expect(a.subject.closed).toBe(true);
    expect(a.refresh).toThrow(/destroyed/);
    expect(a.get).toThrow(/destroyed/);
    second.destroy();
  });

  it('isolates namespaces, area and version while restoring graph values across instances', () => {
    const { adapter, entries } = fixture();
    const caller = new SdStorageService({ namespace: 'one', version: 2 }, adapter);
    const options = { namespace: 'one', version: 2 };
    const key = { report: 'monthly' };
    const stored = new Map([['when', new Set([new Date(0)])]]);
    const handle = caller.create<typeof stored>(key);
    handle.set(stored);
    stored.clear();
    handle.destroy();
    const next = new SdStorageService({}, adapter);
    expect(next.create(key, options).get()).toEqual(new Map([['when', new Set([new Date(0)])]]));
    expect(next.create(key, { ...options, namespace: 'two' }).has()).toBe(false);
    expect(next.create(key, { ...options, version: 3 }).has()).toBe(false);
    expect(next.create(key, { ...options, type: 'session' }).has()).toBe(false);
    expect([...entries.keys()]).toEqual([expect.stringMatching(/^local\/sdcorejs\.storage@1:[a-f0-9]{64}$/)]);
  });

  it('migrates legacy JSON, ignores corrupt data, and prevents resurrection after removal', () => {
    const { adapter, entries } = fixture();
    entries.set('local/legacy', JSON.stringify({ data: 7, createdOn: new Date(0) }));
    const service = new SdStorageService({}, adapter);
    const handle = service.create<number>('legacy');
    expect(handle.get()).toBe(7);
    const primary = [...entries.keys()].find((key) => key.startsWith('local/sdcorejs.storage'))!;
    expect(JSON.parse(entries.get(primary)!)).toMatchObject({ kind: 'value', version: 1 });
    entries.set(primary, 'broken');
    expect(handle.refresh()).toBeUndefined();
    expect(JSON.parse(entries.get(primary)!)).toMatchObject({ kind: 'tombstone' });
    handle.set(9);
    handle.remove();
    handle.destroy();
    expect(service.create('legacy').get()).toBeUndefined();
  });

  it('contains unavailable and throwing stores while retaining a write until refresh', () => {
    const adapter = new SdBrowserStorageAdapter(null);
    expect(adapter.readItem('local', 'k')).toEqual({ status: 'unavailable' });
    expect(adapter.setItem('session', 'k', 'v')).toBe(false);
    expect(adapter.removeItem('local', 'k')).toBe(false);
    const denied = () => {
      throw new Error('denied');
    };
    const broken = { getItem: denied, setItem: denied, removeItem: denied };
    expect(readSdPersistenceStorageItem(broken, 'local', 'k')).toEqual({ status: 'unavailable' });
    const storage = new SdStorageService({}, broken);
    const handle = storage.create<number>('x');
    handle.set(5);
    expect(handle.get()).toBe(5);
    expect(handle.refresh()).toBeUndefined();
    expect(() => storage.create('')).toThrow('Key is required');
  });

  it('persists cache records independently from storage with the same key', () => {
    const { adapter } = fixture();
    const cache = new SdCacheService({}, adapter);
    const handle = cache.create('k', { type: 'session' });
    handle.set(5);
    handle.release();
    cache.destroy();
    expect(new SdCacheService({}, adapter).create('k', { type: 'session' }).get()).toBe(5);
    expect(new SdStorageService({}, adapter).create('k', { type: 'session' }).has()).toBe(false);
  });
});
