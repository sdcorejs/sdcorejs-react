// Adapted from SDCoreJS Angular v19 at 085d4788d (components/query-bar/src/saved-filters-storage.ts), MIT.

/** localStorage key of a standalone bar's saved filters, unchanged since the first release. */
export const sdSavedFiltersStorageKey = (key: string): string => `sd-query-bar:savedFilters:${key}`;
/** Most saved filters in one list. A longer old list still reads, it only accepts no more. */
export const SD_SAVED_FILTERS_MAX = 10;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
/** Only the `Date#toJSON` form becomes a Date again; a typed day such as `2026-11-09` stays text. */
export const reviveDate = (_: string, value: unknown): unknown =>
  typeof value === 'string' && ISO_DATE.test(value) ? new Date(value) : value;

export interface SavedFilterRecord {
  id: string;
  name: string;
}

export const isSavedQuery = (record: Record<string, unknown>): boolean => {
  const query = record['query'];
  if (!query || typeof query !== 'object') return false;
  const { filters } = query as { filters?: unknown };
  return filters === undefined || Array.isArray(filters);
};

/** Parse a stored list. Entries without `id` or `name`, or refused by `isRecord`, are dropped one by one. */
export function readSavedFilters<T extends SavedFilterRecord>(
  raw: string | null,
  isRecord: (record: SavedFilterRecord & Record<string, unknown>) => boolean,
): { filters: T[]; error: boolean } {
  if (raw === null || raw === '') return { filters: [], error: false };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw, reviveDate);
  } catch {
    return { filters: [], error: true };
  }
  if (!Array.isArray(parsed)) return { filters: [], error: true };
  const filters = parsed.filter((value: unknown) => {
    if (!value || typeof value !== 'object') return false;
    const record = value as SavedFilterRecord & Record<string, unknown>;
    return (
      typeof record.id === 'string' && !!record.id && typeof record.name === 'string' && isRecord(record)
    );
  });
  return { filters: filters as T[], error: false };
}
