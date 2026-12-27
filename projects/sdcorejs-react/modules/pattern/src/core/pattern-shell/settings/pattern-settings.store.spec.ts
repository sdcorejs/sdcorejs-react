import { afterEach, describe, expect, it, vi } from 'vitest';
import { PATTERN_ORDER_SETTINGS_DEFAULTS, PatternSettingsStore } from './pattern-settings.store.js';

const KEY = 'sd-pattern.order.settings';
const create = (cfg?: unknown) => {
  const setReadOverride = vi.fn();
  const url =
    cfg === undefined ? '/pattern/order' : `/pattern/order?cfg=${encodeURIComponent(JSON.stringify(cfg))}#x`;
  return { store: new PatternSettingsStore({ setReadOverride }, url), setReadOverride };
};

describe('PatternSettingsStore', () => {
  afterEach(() => sessionStorage.removeItem(KEY));

  it('starts from the defaults and leaves the list of the mock API alone', () => {
    const { store, setReadOverride } = create();
    expect(store.settings.value).toEqual(PATTERN_ORDER_SETTINGS_DEFAULTS);
    expect(setReadOverride.mock.calls).toEqual([['orders', undefined]]);
  });

  it('reads what the tab kept, and a link over it', () => {
    sessionStorage.setItem(KEY, JSON.stringify({ tabs: true, records: 3 }));
    const { store, setReadOverride } = create();
    expect(store.settings.value).toEqual({ ...PATTERN_ORDER_SETTINGS_DEFAULTS, tabs: true, records: 3 });
    expect(setReadOverride.mock.calls).toEqual([['orders', { limit: 3, mode: 'normal' }]]);
    expect(create({ tabs: false, score: true, unknown: 1 }).store.settings.value).toEqual({
      ...PATTERN_ORDER_SETTINGS_DEFAULTS,
      score: true,
      records: 3,
    });
  });

  it('starts from the defaults when the kept value or the link is not an object', () => {
    for (const value of [null, 'search', 3, [{ tabs: true }]]) {
      sessionStorage.setItem(KEY, JSON.stringify(value));
      expect(create(value).store.settings.value, JSON.stringify(value)).toEqual(
        PATTERN_ORDER_SETTINGS_DEFAULTS,
      );
    }
    expect(new PatternSettingsStore(null, '/pattern/order?cfg={').settings.value).toEqual(
      PATTERN_ORDER_SETTINGS_DEFAULTS,
    );
  });

  it('keeps a change for the tab, forces the read on the mock API and goes back to the defaults', () => {
    const { store, setReadOverride } = create();
    store.set({ read: 'error', moreFilters: true });
    store.set({ applyOn: 'search' });
    expect(setReadOverride).toHaveBeenLastCalledWith('orders', { limit: 128, mode: 'error' });
    expect(JSON.parse(sessionStorage.getItem(KEY)!)).toMatchObject({
      read: 'error',
      moreFilters: true,
      applyOn: 'search',
    });
    store.reset();
    expect(store.settings.value).toEqual(PATTERN_ORDER_SETTINGS_DEFAULTS);
    expect(sessionStorage.getItem(KEY)).toBeNull();
    expect(setReadOverride).toHaveBeenLastCalledWith('orders', undefined);
  });
});
