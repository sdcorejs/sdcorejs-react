import { beforeEach, expect, it, vi } from 'vitest';
import type { SdQuery } from '../../query-bar/index.js';
import {
  sdLocalViewStore,
  sdViewQueryEquals,
  sdViewsFromSavedFilters,
  SdViewTabStoreError,
  type SdViewTab,
} from '../index.js';
import { ViewTabCountQueue } from './view-tabs.count-queue.js';
import { compactCount, fullCount } from './view-tabs.format.js';
import { splitViewTabs } from './view-tabs.overflow.js';

const q = (query: Partial<SdQuery>) => ({ filters: [], ...query }) as SdQuery;
const status = (data: unknown, operator = 'EQUAL') =>
  ({ field: 'status', operator, data }) as SdQuery['filters'][number];
const carrier = { field: 'carrier', operator: 'IN', data: ['b', 'a'] } as SdQuery['filters'][number];

it('compares queries by the records they select', () => {
  const same: [SdQuery | null, SdQuery | null][] = [
    [
      q({ filters: [status('new'), carrier] }),
      q({ filters: [{ ...carrier, data: ['a', 'b'] } as never, status('new')] }),
    ],
    [q({ filters: [status('new'), status('')] }), q({ filters: [status('new')], logic: 'OR', search: '  ' })],
    [null, q({ filters: [status(null), status([], 'IN'), status({ from: '', to: null }, 'BETWEEN')] })],
    [q({ filters: [status('x', 'NULL')] }), q({ filters: [status(undefined, 'NULL')] })],
    [
      q({ filters: [status(new Date('2026-01-01T00:00:00Z'))] }),
      q({ filters: [status(new Date(Date.UTC(2026, 0, 1)))] }),
    ],
    [
      q({ filters: [status({ from: 1, to: 2 }, 'BETWEEN')] }),
      q({ filters: [status({ to: 2, from: 1 }, 'BETWEEN')] }),
    ],
    [
      q({ filters: [{ operator: 'OR', data: [status('a'), status('')] } as never] }),
      q({ filters: [{ operator: 'OR', data: [status('a')] } as never] }),
    ],
    [q({ filters: [{ operator: 'AND', data: [status('')] } as never] }), q({})],
  ];
  for (const [a, b] of same) expect(sdViewQueryEquals(a, b)).toBe(true);
  const different: [SdQuery | null, SdQuery | null][] = [
    [q({ filters: [status('new')] }), q({ filters: [status('old')] })],
    [q({ filters: [status('new')] }), q({ filters: [status('new', 'NOT_EQUAL')] })],
    [q({ filters: [status('new'), carrier] }), q({ filters: [status('new'), carrier], logic: 'OR' })],
    [q({ search: 'a' }), q({ search: 'b' })],
    [null, q({ filters: [status(undefined, 'NULL')] })],
  ];
  for (const [a, b] of different) expect(sdViewQueryEquals(a, b)).toBe(false);
});

it('formats counts for the language', () => {
  expect(compactCount(18, 'en')).toBe('18');
  expect(compactCount(1234, 'en')).toBe('1.2K');
  expect(compactCount(1234, 'vi')).toMatch(/^1,2\sN$/);
  expect(fullCount(1234, 'vi')).toBe('1.234');
  expect(fullCount(1234, 'not a locale')).toMatch(/1.?234/);
});

it('decides which tabs fit', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'];
  const at = (extra: object) => splitViewTabs({ ids, selectedId: null, maxVisible: 3, ...extra });
  expect(at({})).toEqual({ visible: ['a', 'b', 'c'], hidden: ['d', 'e'] });
  expect(at({ selectedId: 'e' })).toEqual({ visible: ['a', 'b', 'e'], hidden: ['c', 'd'] });
  const widths = new Map(ids.map((id) => [id, 100]));
  expect(at({ maxVisible: 9, widths, available: 500 }).hidden).toEqual([]);
  // Four tabs of 100 fit in 480 alone, not beside "More".
  expect(at({ maxVisible: 9, widths, available: 480, moreWidth: 90, selectedId: 'd' })).toEqual({
    visible: ['a', 'b', 'd'],
    hidden: ['c', 'e'],
  });
  expect(at({ widths, available: 10, selectedId: 'c' }).visible).toEqual(['c']);
  expect(at({ maxVisible: 0 }).visible).toEqual(['a']);
});

it('counts at most three views at a time and drops cancelled answers', async () => {
  const results: unknown[] = [];
  const answers = new Map<string, (value: number) => void>();
  const signals: AbortSignal[] = [];
  const queue = new ViewTabCountQueue((id, value) => results.push([id, value]));
  const run = (id: string) => ({
    id,
    run: (signal: AbortSignal) => {
      signals.push(signal);
      return new Promise<number>((resolve) => answers.set(id, resolve));
    },
  });
  queue.add(['a', 'b', 'c', 'd', 'e'].map(run));
  expect([...answers.keys()]).toEqual(['a', 'b', 'c']);
  answers.get('a')!(1);
  answers.get('b')!(NaN);
  await vi.waitFor(() => expect([...answers.keys()]).toEqual(['a', 'b', 'c', 'd', 'e']));
  expect(results).toEqual([
    ['a', 1],
    ['b', 'error'],
  ]);
  queue.abort();
  expect(signals.every((signal) => signal.aborted)).toBe(true);
  answers.get('c')!(3);
  queue.add([
    {
      id: 'f',
      run: () => {
        throw new Error('broken');
      },
    },
  ]);
  await vi.waitFor(() => expect(results).toHaveLength(3));
  expect(results.at(-1)).toEqual(['f', 'error']);
  expect(queue.pending).toBe(0);
});

const view = (id: string, label: string, extra: Partial<SdViewTab> = {}): SdViewTab => ({
  id,
  label,
  query: { filters: [status(id)] },
  scope: 'personal',
  ...extra,
});
beforeEach(() => localStorage.clear());

it('keeps views in the storage of the application', async () => {
  const store = sdLocalViewStore({ storage: () => localStorage });
  expect(await store.list('orders')).toEqual([]);
  const date = new Date('2026-02-03T04:05:06.000Z');
  const dated = view('a', 'Late', {
    query: { filters: [status(date)], logic: 'OR', search: 'x' },
    meta: { by: 'An' },
  });
  await store.save('orders', dated);
  await store.save('orders', view('b', 'New', { default: true }));
  expect(await store.list('orders')).toEqual([dated, view('b', 'New', { default: true })]);
  expect(await store.list('customers')).toEqual([]);
  await store.save('orders', view('a', 'Late', { default: true }));
  expect((await store.list('orders')).map((item) => item.default)).toEqual([true, false]);
  await expect(store.save('orders', view('c', ' new '))).rejects.toMatchObject({ code: 'name-taken' });
  await store.remove('orders', 'a');
  await store.remove('orders', 'unknown');
  expect((await store.list('orders')).map((item) => item.id)).toEqual(['b']);
});

it('ignores what it cannot read and reports what it cannot write', async () => {
  const store = sdLocalViewStore({ storage: () => localStorage });
  localStorage.setItem('sd-view-tabs:views:orders', '{broken');
  expect(await store.list('orders')).toEqual([]);
  localStorage.setItem(
    'sd-view-tabs:views:orders',
    JSON.stringify([
      null,
      1,
      view('', 'x'),
      view('s', 'System', { scope: 'system' }),
      { id: 'n' },
      view('a', 'Kept'),
    ]),
  );
  expect((await store.list('orders')).map((item) => item.id)).toEqual(['a']);
  const full = {
    getItem: () => null,
    setItem: () => {
      throw new Error('full');
    },
  };
  await expect(sdLocalViewStore({ storage: () => full }).save('orders', view('a', 'A'))).rejects.toThrow(
    'full',
  );
  const none = sdLocalViewStore({ storage: () => null });
  expect(await none.list('orders')).toEqual([]);
  await expect(none.save('orders', view('a', 'A'))).rejects.toBeInstanceOf(SdViewTabStoreError);
  // jsdom has no IndexedDB. An old list still reads.
  localStorage.setItem('sd-view-tabs:views:orders', JSON.stringify([view('old', 'Old')]));
  expect((await sdLocalViewStore().list('orders')).map((item) => item.id)).toEqual(['old']);
  await expect(sdLocalViewStore().save('orders', view('a', 'A'))).rejects.toMatchObject({ code: 'unknown' });
});

it('reads the saved filters of a query bar as views', () => {
  const query = { filters: [status('new')] };
  const raw = JSON.stringify([
    { id: '1', name: 'New', query },
    { id: '2', name: 'Broken', query: { filters: 1 } },
    3,
  ]);
  localStorage.setItem('sd-query-bar:savedFilters:orders', raw);
  expect(sdViewsFromSavedFilters('orders')).toEqual([{ id: 'qb:1', label: 'New', query, scope: 'personal' }]);
  expect(localStorage.getItem('sd-query-bar:savedFilters:orders')).toBe(raw);
  expect(sdViewsFromSavedFilters('customers')).toEqual([]);
  expect(sdViewsFromSavedFilters('orders', () => null)).toEqual([]);
});
