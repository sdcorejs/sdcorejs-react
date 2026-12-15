import { describe, it, expect, vi, expectTypeOf } from 'vitest';
import { SdCacheService, adaptLegacySdCacheCallbacks } from './index.js';

describe('SdCacheService', () => {
  it('distinguishes absence, defaults, null and stored undefined through release and removal', () => {
    const service = new SdCacheService();
    const handle = service.create<number | null | undefined>('count');
    const events: (number | null | undefined)[] = [];
    const unsubscribe = handle.observer.subscribe((value) => events.push(value));
    expect(handle.snapshot()).toEqual({ present: false });
    handle.set(null);
    handle.set(undefined);
    expect(handle.snapshot()).toEqual({ present: true, value: undefined });
    unsubscribe();
    handle.release();
    expect(events).toEqual([undefined, null, undefined]);
    expect(handle.observer.closed).toBe(true);
    expect(handle.get).toThrow(/destroyed/);
    const another = service.create('count');
    expect(another.has()).toBe(true);
    another.remove();
    another.release();
    expect(service.create('count').has()).toBe(false);
    const fallback = service.create('count', { default: 1 });
    expectTypeOf(fallback.get()).toEqualTypeOf<number>();
    expect(fallback.get()).toBe(1);
    expect(fallback.has()).toBe(false);
    service.destroy();
    expect(fallback.get).toThrow(/destroyed/);
    expect(() => service.create('count')).toThrow(/destroyed/);
  });

  it('expires at the exact TTL boundary and gives ttlMs precedence over hours', async () => {
    // Fake only the clock read. The graph codec requires native Date instances without extra fields.
    const clock = vi.spyOn(Date, 'now').mockReturnValue(0);
    const service = new SdCacheService({ get: async () => ({ data: 1, createdOn: new Date(0) }) });
    const hot = service.create<number>('a', { ttlMs: 100, hours: 1 });
    await expect(hot.load(async () => 2)).resolves.toBe(1);
    clock.mockReturnValue(99);
    expect(hot.get()).toBe(1);
    clock.mockReturnValue(100);
    expect(hot.has()).toBe(false);
    hot.release();
    // Moving the clock back detects an expired value accidentally retained in the backing map.
    clock.mockReturnValue(99);
    expect(service.create('a', { ttlMs: 100 }).has()).toBe(false);
    service.destroy();
  });

  it('refreshes LRU recency on reads through an open handle', () => {
    const service = new SdCacheService({ maxMemoryEntries: 2 });
    const hot = service.create('a');
    const cold = service.create('b');
    hot.set(1);
    cold.set(2);
    cold.release();
    expect(hot.get()).toBe(1);
    service.create('c').set(3);
    expect(service.create('b').has()).toBe(false);
    hot.release();
    expect(service.create('a').get()).toBe(1);
    service.destroy();
  });

  it('coalesces concurrent misses and prevents a late result from replacing newer data', async () => {
    const service = new SdCacheService();
    const a = service.create<number>({ x: 1, y: 2 }),
      b = service.create<number>({ y: 2, x: 1 });
    let resolve!: (value: number) => void;
    const pending = new Promise<number>((finish) => {
      resolve = finish;
    });
    const loader = vi.fn(() => pending);
    const p = a.load(loader),
      q = b.load(loader);
    a.remove();
    b.set(7);
    resolve(3);
    await expect(Promise.all([p, q])).resolves.toEqual([3, 3]);
    expect(loader).toHaveBeenCalledTimes(1);
    expect(a.get()).toBe(7);
    await expect(a.load(loader)).resolves.toBe(7);
    expect(loader).toHaveBeenCalledTimes(1);
    a.destroy();
    expect(b.has()).toBe(false);
    service.destroy();
  });

  it('recovers after remote and local failures and clones results across handles', async () => {
    const service = new SdCacheService({
      get: async () => {
        throw new Error('offline');
      },
    });
    const a = service.create<{ rows: string[] }>('rows');
    await expect(
      a.load(async () => {
        throw new Error('failed');
      }),
    ).rejects.toThrow('failed');
    const result = await a.load(async () => ({ rows: ['A'] }));
    result.rows.push('B');
    expect(a.get()).toEqual({ rows: ['A'] });
    service.destroy();
    await expect(a.load(async () => result)).rejects.toThrow(/destroyed/);
  });

  it('guards narrow legacy callbacks', () => {
    const set = vi.fn();
    const config = adaptLegacySdCacheCallbacks({
      matches: (key) => key === 'a',
      isValue: (value): value is number => typeof value === 'number',
      set,
    });
    config.set?.('b', { data: 1, createdOn: new Date(0) });
    expect(set).not.toHaveBeenCalled();
    expect(() => config.set?.('a', { data: '1', createdOn: new Date(0) })).toThrow(TypeError);
    config.set?.('a', { data: 1, createdOn: new Date(0) });
    expect(set).toHaveBeenCalledTimes(1);
  });
});
