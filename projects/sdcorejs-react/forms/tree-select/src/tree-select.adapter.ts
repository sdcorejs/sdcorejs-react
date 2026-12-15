import type { SdTreeSelectModel } from './tree-select.types.js';

/** Copy the selected keys. In single mode only the first key can be active. */
export function normalizeTreeSelectKeys<TKey>(value: SdTreeSelectModel<TKey>, multiple: boolean): TKey[] {
  if (value == null) return [];
  if (Array.isArray(value)) return multiple ? [...value] : value.slice(0, 1);
  return [value];
}
export function sameKeys<K>(left: K[], right: K[], equals: (a: K, b: K) => boolean) {
  return left.length === right.length && left.every((k, i) => i in right && equals(k, right[i]!));
}
/** Keep unexpanded or unavailable keys, then include the latest loaded selection in tree order. */
export function mergeTreeKeys<K>(previous: K[], loaded: K[], selected: K[], equals: (a: K, b: K) => boolean) {
  const hidden = previous.filter((key) => !loaded.some((candidate) => equals(candidate, key)));
  const keys: K[] = [];
  for (const key of [...hidden, ...selected])
    if (!keys.some((candidate) => equals(candidate, key))) keys.push(key);
  return keys;
}
