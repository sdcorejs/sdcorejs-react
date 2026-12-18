import { EMPTY_STR } from '@sdcorejs/utils/constants';

/** Show `--` for null, undefined and empty text. Every other value is returned as it is. */
export function sdEmpty<T>(value: T): NonNullable<T> | string {
  return value === undefined || value === null || value === '' ? EMPTY_STR : value;
}

/** Text for a read-only value. Missing values and NaN show `--`. A list is joined with commas. */
export function sdView(value: unknown): string {
  if (Array.isArray(value)) return value.length ? value.map(sdView).join(', ') : EMPTY_STR;
  return Number.isNaN(value) ? EMPTY_STR : String(sdEmpty(value));
}
