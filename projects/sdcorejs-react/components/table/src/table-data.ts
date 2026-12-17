import { NumberUtilities, Utilities } from '@sdcorejs/utils/fns';
import type { NestedKeyOf, PagingReq } from '@sdcorejs/utils/models';
import type {
  SdTableColumn,
  SdTableFilterRequest,
  SdTableOption,
  SdTableOptionQuickSearch,
  SdTableServerHasMoreResult,
  SdTableServerTotalResult,
} from './table.types.js';

export type TableRow<T> = { key: string; item: T; display: Map<string, string> };
export type TablePage<T> = { rows: TableRow<T>[]; total?: number; hasMore: boolean };
export const columnLabel = <T>({ title }: SdTableColumn<T>) =>
  typeof title === 'string' ? title : title.title;
export const booleanText = <T>(column: SdTableColumn<T>, value: boolean) => {
  const option = column.type === 'boolean' ? column.option : undefined;
  return value ? option?.displayOnTrue || 'True' : option?.displayOnFalse || 'False';
};
export const isFiltered = (value: unknown) => value !== undefined && value !== null && value !== '';

export function fieldValue(item: unknown, field: string): unknown {
  try {
    return Utilities.getNestedValue(item, field);
  } catch {
    return undefined;
  }
}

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
  const transforms = option.columns.filter((c) => c.transform);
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
export function initialRequest<T>(option: SdTableOption<T>): SdTableFilterRequest<T> {
  const size = option.paginate?.pageSize;
  const request: SdTableFilterRequest<T> = {
    pageSize: size && Number.isSafeInteger(size) && size > 0 ? size : 20,
    pageNumber: 0,
    orderBy: '',
    columnOperator: {},
    rawColumnFilter: {},
    rawExternalFilter: {},
    visibledColumns: option.columns.filter((column) => !column.hidden && !column.invisible),
  };
  if (option.filter?.quickSearch && !option.filter.disabled) request.quickSearch = { term: '' };
  if (!option.filter?.disabled)
    for (const { field, filter } of option.columns) {
      if (filter?.disabled) continue;
      if (filter?.default !== undefined) request.rawColumnFilter[field] = filter.default;
      if (filter?.operator?.default) request.columnOperator[field] = filter.operator.default;
    }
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
export function pagingRequest<T>(
  request: SdTableFilterRequest<T>,
  columns: SdTableColumn<T>[],
  quickSearch?: SdTableOptionQuickSearch<T>,
): PagingReq<T> {
  const { pageNumber, pageSize, orderBy, orderDirection, rawColumnFilter, columnOperator } = request;
  const filters: NonNullable<PagingReq<T>['filters']> = [];
  for (const { field, type } of columns) {
    const data = rawColumnFilter[field];
    if (data === undefined || data === null || data === '') continue;
    if (type === 'boolean')
      filters.push({
        field,
        operator: 'EQUAL',
        data: data === true || data === 1 || data === 'true' || data === '1',
      });
    else
      filters.push({
        field,
        operator: columnOperator[field] ?? (type === 'string' ? 'CONTAIN' : 'EQUAL'),
        data,
      });
  }
  const term = request.quickSearch?.term.trim();
  const fields = [
    ...[...new Set(quickSearch?.containFields)].map((field) => ({ field, operator: 'CONTAIN' as const })),
    ...[...new Set(quickSearch?.equalFields)].map((field) => ({ field, operator: 'EQUAL' as const })),
  ];
  if (term && fields.length)
    filters.push({ operator: 'OR', data: fields.map((item) => ({ ...item, data: term })) });
  return {
    pageNumber,
    pageSize,
    orders: orderBy && orderDirection ? [{ field: orderBy, direction: orderDirection }] : [],
    filters,
  };
}
const prefixes = {
  '>=': 'GREATER_OR_EQUAL',
  '<=': 'LESS_OR_EQUAL',
  '>': 'GREATER_THAN',
  '<': 'LESS_THAN',
} as const;
function matches<T>(item: T, column: SdTableColumn<T>, request: SdTableFilterRequest<T>) {
  const { field, type } = column;
  const filter = request.rawColumnFilter[field];
  if (filter == null || filter === '') return true;
  const raw = fieldValue(item, field);
  if (raw == null || raw === '') return false;
  let operator = request.columnOperator[field];
  if (type === 'number') {
    const text = String(filter).trim();
    const prefix = Object.keys(prefixes).find((key) => text.startsWith(key));
    if (prefix) operator = prefixes[prefix as keyof typeof prefixes];
    const target = NumberUtilities.parseFiniteNumber(text.slice(prefix?.length ?? 0), { trim: true });
    if (target === null) return true;
    const value = NumberUtilities.parseFiniteNumber(raw, { trim: true });
    if (value === null) return false;
    switch (operator) {
      case 'NOT_EQUAL':
        return value !== target;
      case 'GREATER_THAN':
        return value > target;
      case 'LESS_THAN':
        return value < target;
      case 'GREATER_OR_EQUAL':
        return value >= target;
      case 'LESS_OR_EQUAL':
        return value <= target;
      default:
        return value === target;
    }
  }
  const target = String(filter).trim().toLowerCase();
  const value = String(raw).trim().toLowerCase();
  if (type === 'boolean')
    return target === 'true' || target === '1'
      ? value === 'true' || value === '1'
      : value === 'false' || value === '0';
  switch (operator) {
    case 'EQUAL':
      return value === target;
    case 'NOT_EQUAL':
      return value !== target;
    case 'NOT_CONTAIN':
      return !value.includes(target);
    case 'START_WITH':
      return value.startsWith(target);
    case 'END_WITH':
      return value.endsWith(target);
    default:
      return value.includes(target);
  }
}
function matchesQuickSearch<T>(
  item: T,
  quickSearch: SdTableOptionQuickSearch<T> | undefined,
  request: SdTableFilterRequest<T>,
) {
  const term = request.quickSearch?.term.trim().toLowerCase();
  const { containFields = [], equalFields = [] } = quickSearch ?? {};
  if (!term || !(containFields.length + equalFields.length)) return true;
  const text = (field: string) => String(fieldValue(item, field) ?? '').toLowerCase();
  return (
    containFields.some((field) => text(field).includes(term)) ||
    equalFields.some((field) => text(field) === term)
  );
}
function sortable(value: unknown, type: SdTableColumn['type']) {
  if (value == null || value === '') return null;
  return type === 'number'
    ? NumberUtilities.parseFiniteNumber(value, { trim: true, allowBoolean: true })
    : String(value);
}
export function localPage<T>(
  rows: TableRow<T>[],
  columns: SdTableColumn<T>[],
  request: SdTableFilterRequest<T>,
  quickSearch?: SdTableOptionQuickSearch<T>,
): TablePage<T> {
  const { orderBy, orderDirection, pageNumber, pageSize } = request;
  const active = columns.filter(
    ({ field }) => request.rawColumnFilter[field] != null && request.rawColumnFilter[field] !== '',
  );
  const result = rows.filter(
    (row) =>
      active.every((c) => matches(row.item, c, request)) &&
      matchesQuickSearch(row.item, quickSearch, request),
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
