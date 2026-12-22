import { NumberUtilities } from '@sdcorejs/utils/fns';
import type { NestedKeyOf } from '@sdcorejs/utils/models';
import type {
  SdTableColumnNormal,
  SdTableFilterRequest,
  SdTableOption,
  SdTableServerHasMoreResult,
  SdTableServerTotalResult,
} from './table.types.js';
import {
  createSearchMatcher,
  fieldValue,
  matchesColumnFilter,
  type TableFilterDateTime,
} from './filter/filter-request.js';
import type { TableFilterState } from './filter/filter-fields.js';
import { leafColumns, tableLayout } from './table-layout.js';

export type TableRow<T> = { key: string; item: T; display: Map<string, string> };
export type TablePage<T> = { rows: TableRow<T>[]; total?: number; hasMore: boolean };
export const booleanText = <T>(column: SdTableColumnNormal<T>, value: boolean) => {
  const option = column.type === 'boolean' ? column.option : undefined;
  return value ? option?.displayOnTrue || 'True' : option?.displayOnFalse || 'False';
};
export { fieldValue };

/** Identity is local to a mounted table, never shared between roots. */
export function createRowKey() {
  const ids = new WeakMap<object, string>();
  let next = 0;
  return (item: object, field?: string) => {
    const value = field && fieldValue(item, field);
    if (
      value !== '' &&
      (typeof value === 'string' ||
        typeof value === 'number' ||
        typeof value === 'bigint' ||
        typeof value === 'boolean')
    )
      return 'key:' + String(value);
    const key = ids.get(item) ?? 'row:' + ++next;
    ids.set(item, key);
    return key;
  };
}

export async function prepareRows<T extends object>(
  items: T[],
  option: SdTableOption<T>,
  keyOf: ReturnType<typeof createRowKey>,
): Promise<TableRow<T>[]> {
  if (!Array.isArray(items)) throw new TypeError('Expected an array of rows.');
  const keys = new Set<string>();
  const transforms = leafColumns(option.columns).filter((c) => c.transform);
  const rows = items.map((item) => {
    const key = keyOf(item, option.rowKey);
    if (keys.has(key)) throw new Error('Duplicate table row key.');
    keys.add(key);
    return { key, item, display: new Map<string, string>() };
  });
  if (transforms.length)
    await Promise.all(
      rows.map((row) =>
        Promise.all(
          transforms.map(async (column) => {
            try {
              const value = await column.transform?.(fieldValue(row.item, column.field), row.item);
              if (value !== undefined) row.display.set(column.field, value);
            } catch {
              /* A failed cell transform falls back to the raw value. */
            }
          }),
        ),
      ),
    );
  return rows;
}
/** What a table opens with, or what a link asks for. */
export interface TableStart<T> {
  filters: TableFilterState;
  /** The columns on screen. Defaults to the ones of the option. */
  columns?: SdTableColumnNormal<T>[];
  sort?: { field: string; direction: 'asc' | 'desc' };
  pageNumber?: number;
  pageSize?: number;
}
export const defaultPageSizes: readonly number[] = [20, 50, 100, 200];
export function initialPageSize<T>({ paginate }: SdTableOption<T>) {
  const size = paginate?.pageSize;
  return size && Number.isSafeInteger(size) && size > 0 ? size : 20;
}
/** The first request: page size, no sort, and the filter values to start with. */
export function initialRequest<T>(
  option: SdTableOption<T>,
  filters: TableFilterState,
  start?: Omit<TableStart<T>, 'filters'>,
): SdTableFilterRequest<T> {
  const request: SdTableFilterRequest<T> = {
    pageSize: start?.pageSize ?? initialPageSize(option),
    pageNumber: start?.pageNumber ?? 0,
    orderBy: (start?.sort?.field ?? '') as SdTableFilterRequest<T>['orderBy'],
    ...(start?.sort ? { orderDirection: start.sort.direction === 'desc' ? 'DESC' : 'ASC' } : {}),
    columnOperator: { ...filters.columnOperator } as SdTableFilterRequest<T>['columnOperator'],
    rawColumnFilter: { ...filters.columnFilter } as SdTableFilterRequest<T>['rawColumnFilter'],
    visibledColumns: start?.columns ?? tableLayout(option.columns).shown,
  };
  if (option.filter?.search && !option.filter.disabled)
    request.search = { term: filters.search.term, filters: { ...filters.search.filters } };
  return request;
}
export function sortRequest<T>(
  request: SdTableFilterRequest<T>,
  field: NestedKeyOf<T>,
): SdTableFilterRequest<T> {
  const current = request.orderBy === field ? request.orderDirection : undefined;
  const orderDirection = current === 'DESC' ? undefined : current === 'ASC' ? 'DESC' : 'ASC';
  return { ...request, pageNumber: 0, orderDirection, orderBy: orderDirection ? field : '' };
}
function sortable(value: unknown, type: SdTableColumnNormal['type']) {
  if (value == null || value === '') return null;
  if (type === 'number') return NumberUtilities.parseFiniteNumber(value, { trim: true, allowBoolean: true });
  if (type === 'date' || type === 'datetime') {
    const time = value instanceof Date ? value.getTime() : Date.parse(String(value));
    return Number.isNaN(time) ? String(value) : time;
  }
  if (Array.isArray(value)) return value.join(', ');
  return String(value);
}
/** Filter, sort and slice a local collection with the same rules as the server request. */
export function localPage<T>(
  rows: TableRow<T>[],
  option: SdTableOption<T>,
  request: SdTableFilterRequest<T>,
  dateTime?: TableFilterDateTime,
): TablePage<T> {
  const { orderBy, orderDirection, pageNumber, pageSize } = request;
  const columns = leafColumns(option.columns);
  const filter = option.filter?.disabled ? undefined : option.filter;
  const matchesSearch = createSearchMatcher(filter?.search, request.search, dateTime);
  const result = rows.filter(
    (row) =>
      matchesColumnFilter(row.item, columns, request.rawColumnFilter, request.columnOperator, dateTime) &&
      (!matchesSearch || matchesSearch(row.item)),
  );
  const column = columns.find((c) => c.field === orderBy);
  if (column && orderDirection) {
    const values = new Map(
      result.map((row) => [row, sortable(fieldValue(row.item, column.field), column.type)]),
    );
    result.sort((a, b) => {
      const x = values.get(a),
        y = values.get(b);
      if (x == null) return y == null ? 0 : 1;
      if (y == null) return -1;
      const diff = x < y ? -1 : x > y ? 1 : 0;
      return orderDirection === 'DESC' ? -diff : diff;
    });
  }
  const start = pageNumber * pageSize;
  return {
    rows: result.slice(start, start + pageSize),
    total: result.length,
    hasMore: start + pageSize < result.length,
  };
}
export function serverPage<T>(
  result: SdTableServerHasMoreResult<T> | SdTableServerTotalResult<T>,
  request: SdTableFilterRequest<T>,
  unknownTotal: boolean,
) {
  if (!Array.isArray(result?.items)) throw new TypeError('Expected server items.');
  const { pageSize, pageNumber } = request;
  if (unknownTotal) {
    if (!('hasMore' in result) || typeof result.hasMore !== 'boolean')
      throw new TypeError('Expected hasMore.');
    return {
      items: result.items.slice(0, pageSize),
      hasMore: result.items.length > 0 && (result.hasMore || result.items.length > pageSize),
    };
  }
  if (!('total' in result) || !Number.isSafeInteger(result.total) || result.total < 0)
    throw new TypeError('Expected a nonnegative total.');
  return { items: result.items, total: result.total, hasMore: (pageNumber + 1) * pageSize < result.total };
}
