import { StrictMode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { it, beforeEach, afterEach, vi, expect } from 'vitest';
import type { SdSearch, SdSelectValue } from './select.types.js';
import { useSelectionSource } from './search.js';

type City = { id: number | string; info: { name: string } };
const city = (id: number | string, name: string): City => ({ id, info: { name } });
const first = city(0, 'First');
const second = city(1, 'Second');
const refreshed = city(0, 'New label');
function pending() {
  let resolve!: (value: City[]) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<City[]>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
type Props = {
  items: SdSearch<City>;
  model: SdSelectValue;
  open: boolean;
  query: string;
  cacheChecksum?: unknown;
  displayField?: string;
};
function setup(items: SdSearch<City>, model: SdSelectValue = 0, cacheChecksum?: unknown) {
  const initialProps: Props = { items, model, query: '', open: false, cacheChecksum };
  const hook = renderHook(
    ({ open, query, ...props }: Props) =>
      useSelectionSource({ valueField: 'id', displayField: 'info.name', ...props }, query, open),
    { initialProps, wrapper: StrictMode },
  );
  let state = initialProps;
  return {
    ...hook,
    change(next: Partial<Props>) {
      state = { ...state, ...next };
      hook.rerender(state);
    },
  };
}
const tick = async (ms = 0) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};
beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});
it.each(['empty', 'error'])('retains a SEARCH label after a late %s VALUE and close', async (outcome) => {
  const value = pending();
  const loader = vi.fn<SdSearch<City>>(async (req) => (req.type === 'VALUE' ? value.promise : [first]));
  const { change, result } = setup(loader);
  change({ open: true });
  await tick(500);
  expect(result.current.display).toBe('First');
  change({ open: false });
  await act(async () => {
    if (outcome === 'empty') value.resolve([]);
    else value.reject(Error('offline'));
  });
  expect(result.current.readState.channels.VALUE.status).toBe(outcome);
  expect(result.current.display).toBe('First');
  expect(result.current.selectedItems).toEqual([first]);
  expect(loader).toHaveBeenCalledTimes(2);
});
it('uses the most recent label across an empty page, a cached page and controlled reordering', async () => {
  const loader = vi.fn<SdSearch<City>>(async (req) => {
    if (req.type === 'VALUE') return [second];
    if (req.searchText === 'update') return [refreshed];
    if (req.searchText === 'nothing') return [];
    return [first, city('0', 'Text key')];
  });
  const { change, result } = setup(loader, [1, 0, 0, '0', 2]);
  change({ open: true });
  await tick(500);
  expect(result.current.display).toBe('Second, First, First, Text key, 2');
  change({ query: 'update' });
  await tick(500);
  change({ query: 'nothing' });
  await tick(500);
  expect(result.current.display).toBe('Second, New label, New label, Text key, 2');
  expect(result.current.rows.size).toBe(0);
  change({ query: '' });
  await tick(500);
  expect(result.current.display).toBe('Second, New label, New label, Text key, 2');
  change({ open: false, model: [0, 1] });
  await tick();
  expect(result.current.selectedItems).toEqual([refreshed, second]);
  expect(loader.mock.calls.filter(([req]) => req.type === 'VALUE')).toHaveLength(1);
  expect(loader).toHaveBeenCalledTimes(4);
});
it('does not refetch a newly chosen option and isolates the checksum even if its object is recreated', async () => {
  const loader = vi.fn<SdSearch<City>>(async (req) => (req.type === 'VALUE' ? [second] : [first, second]));
  const { change, result } = setup(loader, null, { order: 'a', page: 1 });
  change({ open: true });
  await tick(500);
  change({ open: false, model: 0, cacheChecksum: { page: 1, order: 'a' } });
  await tick();
  expect(result.current.display).toBe('First');
  expect(loader).toHaveBeenCalledTimes(1);
  change({ cacheChecksum: { page: 2, order: 'a' } });
  expect(result.current.display).toBe('0');
  await tick();
  expect(result.current.selectedItems).toEqual([]);
  expect(loader).toHaveBeenCalledTimes(2);
});
it('rejects stale queries before the next debounce, after loader replacement and after unmount', async () => {
  const old = pending(),
    next = pending(),
    third = pending();
  const loader = vi.fn<SdSearch<City>>(async (req) =>
    req.type === 'VALUE' ? [] : req.searchText === 'a' ? old.promise : next.promise,
  );
  const { change, result, unmount } = setup(loader);
  change({ open: true, query: 'a' });
  await tick(500);
  change({ query: 'b' });
  await act(async () => old.resolve([first]));
  expect(result.current.selectedItems).toEqual([]);
  await tick(499);
  expect(loader).toHaveBeenCalledTimes(2);
  await tick(1);
  change({ items: async (req) => (req.type === 'VALUE' ? [refreshed] : third.promise) });
  await tick(500);
  await act(async () => next.resolve([first]));
  expect(result.current.selectedItems).toEqual([refreshed]);
  expect(result.current.loading).toBe(true);
  unmount();
  await act(async () => third.reject(Error('obsolete')));
});
it('forces a VALUE retry after SEARCH supplies the missing label and preserves other channel results', async () => {
  const loader = vi
    .fn<SdSearch<City>>()
    .mockRejectedValueOnce(Error('offline'))
    .mockResolvedValueOnce([first])
    .mockResolvedValueOnce([refreshed]);
  const { change, result } = setup(loader);
  await tick();
  change({ open: true });
  await tick(500);
  expect(result.current.display).toBe('First');
  expect(result.current.readState.status).toBe('error');
  await act(async () => {
    await result.current.retryRead();
  });
  expect(loader.mock.calls[2]?.[0]).toEqual({ type: 'VALUE', value: 0 });
  expect(result.current.display).toBe('New label');
  expect(result.current.readState.channels.SEARCH.status).toBe('ready');
  expect(result.current.readState.channels.VALUE.status).toBe('ready');
});

it('does not let a saved retry replay a successful read or start a replacement request', async () => {
  const loader = vi.fn<SdSearch<City>>().mockRejectedValueOnce(Error('failure')).mockResolvedValue([first]);
  const { result, change } = setup(loader);
  await tick();
  const retry = result.current.retryRead;
  await act(async () => {
    await Promise.all([retry(), retry()]);
  });
  expect(result.current.readState.status).toBe('ready');
  await act(async () => {
    await retry();
  });
  expect(loader).toHaveBeenCalledTimes(2);
  const replacement = vi.fn<SdSearch<City>>(async () => [refreshed]);
  change({ items: replacement });
  await act(async () => {
    await retry();
  });
  expect(replacement).toHaveBeenCalledTimes(1);
  expect(result.current.display).toBe('New label');
});
it('keeps failure state immutable, retries simultaneous errors independently and caches empty results', async () => {
  const loader = vi
    .fn<SdSearch<City>>()
    .mockRejectedValueOnce(Error('value'))
    .mockRejectedValueOnce(Error('search'))
    .mockResolvedValueOnce([first])
    .mockResolvedValueOnce([]);
  const { result, change } = setup(loader);
  change({ open: true });
  await tick(500);
  const failure = result.current.readState;
  expect(failure.operation).toBe('VALUE');
  expect(failure.channels.SEARCH.status).toBe('error');
  expect(
    [failure, failure.channels, failure.channels.VALUE, failure.channels.SEARCH].every(Object.isFrozen),
  ).toBe(true);
  await act(async () => {
    await result.current.retryRead();
  });
  expect(result.current.display).toBe('First');
  expect(result.current.readState.operation).toBe('SEARCH');
  expect(result.current.readState.status).toBe('error');
  await act(async () => {
    await result.current.retryRead();
  });
  expect(result.current.readState.status).toBe('empty');
  change({ open: false });
  change({ open: true });
  await tick(500);
  expect(loader).toHaveBeenCalledTimes(4);
  expect(failure.channels.VALUE.status).toBe('error');
});
it('replaces labels when field mappings change, supports opaque checksums and snapshots request arrays', async () => {
  const marker = () => null;
  const values = [0, 1];
  const loader = vi.fn<SdSearch<City>>(async (req) => {
    if (Array.isArray(req.value)) req.value.length = 0;
    return [first, second];
  });
  const { result, change } = setup(loader, values, marker);
  await tick();
  expect(values).toEqual([0, 1]);
  expect(result.current.display).toBe('First, Second');
  change({ displayField: 'id' });
  expect(result.current.selectedItems).toEqual([]);
  await tick();
  expect(result.current.display).toBe('0, 1');
  change({ cacheChecksum: () => null });
  await tick();
  expect(loader).toHaveBeenCalledTimes(3);
});
