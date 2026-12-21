// Adapted from SDCoreJS Angular v19 at 085d4788d (services/table-filter/table-filter-value.util.ts), MIT.
import { SdDateTimeService } from '../../../../services/date-time/index.js';

/** Dates used to compare filter values. Pass the provider's service to follow its time zone. */
export type FilterDates = Pick<SdDateTimeService, 'toFormat' | 'parse'>;
export const LOCAL_DATES = new SdDateTimeService();

export interface FilterValueComparison {
  /** Filter type. Date filters under columns, including datetime and time columns, compare by day: pass `'date'`. */
  type?: string;
  dates?: FilterDates;
}

/** Empty: null, undefined, '', an empty array, or an object (a range) without any value. */
export const isEmptyFilterValue = (value: unknown): boolean => isEmpty(value, new Set());

function isEmpty(value: unknown, seen: Set<unknown>): boolean {
  if (value === undefined || value === null || value === '') return true;
  if (Array.isArray(value)) return value.length === 0;
  if (value instanceof Date) return false;
  if (typeof value !== 'object') return false;
  if (seen.has(value)) return true;
  seen.add(value);
  const items = Object.values(value);
  // A File or a similar object has no readable key but still is a value.
  return items.length
    ? items.every((item) => isEmpty(item, seen))
    : Object.getPrototypeOf(value) === Object.prototype;
}

/** Deep copy of a filter value. Dates stay dates, class instances keep their reference, cycles keep their shape. */
export function cloneFilterValue<T>(value: T): T {
  return copy(value, new Map()) as T;
}

function copy(value: unknown, copies: Map<unknown, unknown>): unknown {
  if (value instanceof Date) return new Date(value.getTime());
  if (!value || typeof value !== 'object') return value;
  const existing = copies.get(value);
  if (existing) return existing;
  if (Array.isArray(value)) {
    const result: unknown[] = [];
    copies.set(value, result);
    for (const item of value) result.push(copy(item, copies));
    return result;
  }
  if (Object.getPrototypeOf(value) !== Object.prototype) return value;
  const result: Record<string, unknown> = {};
  copies.set(value, result);
  for (const key of Object.keys(value)) result[key] = copy((value as Record<string, unknown>)[key], copies);
  return result;
}

const toTime = (value: unknown): number =>
  value instanceof Date ? value.getTime() : typeof value === 'string' ? Date.parse(value) : Number.NaN;
const DATE_ONLY = /^\d{4}[-/]\d{2}[-/]\d{2}$/;
/** `2026-01-02` and `2026/01/02` are one day. Only the separator changes: the two forms parse differently. */
const normalizeDateOnly = (value: unknown): unknown =>
  typeof value === 'string' && DATE_ONLY.test(value) ? value.replaceAll('-', '/') : value;

function dateKey(value: unknown, { type, dates = LOCAL_DATES }: FilterValueComparison) {
  if (type === 'date' || type === 'daterange') return dates.toFormat(value, 'yyyy/MM/dd') || undefined;
  if (type === 'datetime') return dates.parse(value)?.getTime();
  return undefined;
}

/** Equal for filtering: every empty form is equal, arrays compare in order, objects key by key. */
export const sameFilterValue = (a: unknown, b: unknown, comparison: FilterValueComparison = {}): boolean =>
  same(a, b, comparison, new Map());

function same(
  a: unknown,
  b: unknown,
  comparison: FilterValueComparison,
  pairs: Map<unknown, Set<unknown>>,
): boolean {
  if (a === b) return true;
  const aEmpty = isEmptyFilterValue(a);
  const bEmpty = isEmptyFilterValue(b);
  if (aEmpty || bEmpty) return aEmpty && bEmpty;
  if (typeof a === 'object' && typeof b === 'object' && !(a instanceof Date) && !(b instanceof Date)) {
    if (pairs.get(a)?.has(b)) return true;
    pairs.set(a, (pairs.get(a) ?? new Set()).add(b));
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    if (Array.isArray(a) && a.length !== (b as unknown[]).length) return false;
    const left = a as Record<string, unknown>;
    const right = b as Record<string, unknown>;
    const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
    return keys.size > 0 && [...keys].every((key) => same(left[key], right[key], comparison, pairs));
  }
  const aKey = dateKey(a, comparison);
  const bKey = dateKey(b, comparison);
  if (aKey !== undefined && bKey !== undefined) return aKey === bKey;
  if (a instanceof Date || b instanceof Date) {
    const time = toTime(a);
    return !Number.isNaN(time) && time === toTime(b);
  }
  return normalizeDateOnly(a) === normalizeDateOnly(b);
}
