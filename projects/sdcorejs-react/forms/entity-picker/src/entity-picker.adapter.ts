// Adapted from SDCoreJS Angular v19 at 085d4788d (forms/entity-picker), MIT.
import type { SdEntityPickerModel } from './entity-picker.types.js';

/** Copy the keys of a value. In single mode only the first key counts. */
export function normalizePickerKeys<TKey>(value: SdEntityPickerModel<TKey>, multiple: boolean): TKey[] {
  if (value == null) return [];
  if (Array.isArray(value)) return multiple ? [...value] : value.slice(0, 1);
  return [value];
}

export type Same<K> = (left: K, right: K) => boolean;
export const hasKey = <K>(keys: readonly K[], key: K, same: Same<K>) => keys.some((own) => same(own, key));

/** Each key once, in the order they came. */
export function uniqueKeys<K>(keys: readonly K[], same: Same<K>): K[] {
  const next: K[] = [];
  for (const key of keys) if (!hasKey(next, key, same)) next.push(key);
  return next;
}
/** The newest object of each entity. */
export function mergeEntities<T, K>(
  known: readonly T[],
  items: readonly T[],
  keyOf: (item: T) => K,
  same: Same<K>,
): readonly T[] {
  if (!items.length) return known;
  const next = [...known];
  for (const item of items) {
    const key = keyOf(item);
    const index = next.findIndex((own) => same(keyOf(own), key));
    if (index === -1) next.push(item);
    else next[index] = item;
  }
  return next;
}
/** A page was selected or cleared: keys of other pages stay. */
export function pickPage<K>(
  picked: readonly K[],
  page: readonly K[],
  selected: readonly K[],
  same: Same<K>,
): K[] {
  return uniqueKeys([...picked.filter((key) => !hasKey(page, key, same)), ...selected], same);
}

/**
 * What is picked in the open dialog. The table asks for it whenever it brings a page to the screen, so it lives next to
 * React and not in the options of the table: other options read the page again.
 */
export function createPicks<K>(keys: readonly K[]) {
  let picked = keys;
  const listeners = new Set<() => void>();
  return {
    keys: () => picked,
    set(next: readonly K[]) {
      picked = next;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
export type Picks<K> = ReturnType<typeof createPicks<K>>;

export const isAbort = (error: unknown) => error instanceof DOMException && error.name === 'AbortError';
