import { useState } from 'react';

const isPlain = (value: object) => {
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null || Array.isArray(value);
};

/** Whether two values have the same content: plain objects, lists and dates. Anything else has to be the same object. */
export function sameValue(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (left instanceof Date && right instanceof Date) return left.getTime() === right.getTime();
  if (!left || !right || typeof left !== 'object' || typeof right !== 'object') return false;
  if (!isPlain(left) || !isPlain(right) || Array.isArray(left) !== Array.isArray(right)) return false;
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every(
      (key) =>
        Object.hasOwn(right, key) &&
        sameValue((left as Record<string, unknown>)[key], (right as Record<string, unknown>)[key]),
    )
  );
}

/** The first object with this content. An owner may write `keys={['name']}` or copy a value on each render. */
export function useKept<T>(value: T, same: (left: T, right: T) => boolean = sameValue): T {
  const [kept, keep] = useState(value);
  if (Object.is(kept, value) || same(kept, value)) return kept;
  keep(value);
  return value;
}
