// Adapted from SDCoreJS Angular v19 at 085d4788d (services/table-query-params/table-query-params.util.ts), MIT.
import type { Operator } from '@sdcorejs/utils/models';
import { reviveDate } from '../../query-bar/src/saved-filters.storage.js';
import type { SdTableOption } from './table.types.js';
import { canonicalFilterValue, isRecordFilterValue, type TableFilterState } from './filter/filter-fields.js';
import { columnOperators } from './filter/filter-request.js';
import { cloneFilterValue } from './filter/filter-value.js';
import type { SdTableSearchValue } from './filter/filter.types.js';
import { leafColumns } from './table-layout.js';

/**
 * The state behind `table-<autoId>`, written as JSON with only what differs from the defaults:
 * `{"q":{"t":keyword,"f":{field:value}},"c":{field:value},"o":{field:operator},"s":[field,"asc"|"desc"],"p":page,"z":size}`.
 * Pages count from 1. `null` means cleared. Dates are ISO text and come back as dates.
 */
export interface TableUrlState {
  search?: SdTableSearchValue;
  columnFilter: Record<string, unknown>;
  columnOperator: Record<string, Operator>;
  sort?: { field: string; direction: 'asc' | 'desc' };
  /** Counts from 0. */
  pageNumber: number;
  pageSize: number;
}
export interface TableUrlContext {
  /** `search` is absent when the table has no `filter.search`. */
  defaults: Pick<TableUrlState, 'search' | 'columnFilter' | 'columnOperator' | 'pageSize'>;
  /** What a link may set. An address is untrusted input. */
  fields: {
    column: ReadonlySet<string>;
    operator: ReadonlyMap<string, ReadonlySet<string>>;
    search: ReadonlySet<string>;
    sort: ReadonlySet<string>;
  };
  pageSizes: readonly number[];
  /** False when the total is unknown: a link cannot open a page further on. */
  pages: boolean;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date);
const same = (a: unknown, b: unknown) =>
  JSON.stringify(canonicalFilterValue(a)) === JSON.stringify(canonicalFilterValue(b));

/** The part of `current` that differs from `defaults`. A value that cannot be read back is left out. */
function difference(current: Record<string, unknown>, defaults: Record<string, unknown>) {
  const keys = [...new Set([...Object.keys(current), ...Object.keys(defaults)])].sort();
  const changed: Record<string, unknown> = {};
  for (const key of keys) {
    try {
      if (same(current[key], defaults[key])) continue;
      const value = canonicalFilterValue(current[key]);
      if (isRecordFilterValue(value)) changed[key] = value;
    } catch {
      // A cyclic value of a custom filter cannot be written. The other fields still are.
    }
  }
  return Object.keys(changed).length ? changed : undefined;
}

/** Null when nothing differs from the defaults, so the parameter goes away. */
export function serializeTableUrl(
  state: Partial<TableUrlState>,
  context?: Pick<TableUrlContext, 'defaults' | 'pages'>,
): string | null {
  const defaults = context?.defaults;
  const encoded: Record<string, unknown> = {};
  if (state.search && (!defaults || defaults.search)) {
    const search: Record<string, unknown> = {};
    if (!same(state.search.term, defaults?.search?.term)) search.t = canonicalFilterValue(state.search.term);
    const filters = difference(state.search.filters, defaults?.search?.filters ?? {});
    if (filters) search.f = filters;
    if (Object.keys(search).length) encoded.q = search;
  }
  const columnFilter = difference(state.columnFilter ?? {}, defaults?.columnFilter ?? {});
  if (columnFilter) encoded.c = columnFilter;
  const columnOperator = difference(state.columnOperator ?? {}, defaults?.columnOperator ?? {});
  if (columnOperator) encoded.o = columnOperator;
  if (state.sort?.field) encoded.s = [state.sort.field, state.sort.direction];
  if (context?.pages && state.pageNumber) encoded.p = state.pageNumber + 1;
  if (state.pageSize !== undefined && state.pageSize !== defaults?.pageSize) encoded.z = state.pageSize;
  return Object.keys(encoded).length ? JSON.stringify(encoded) : null;
}

function pick(
  source: unknown,
  allowed: { has: (key: string) => boolean },
  accept: (value: unknown, key: string) => boolean,
  target: Record<string, unknown>,
) {
  if (isRecord(source))
    for (const [key, value] of Object.entries(source))
      if (allowed.has(key) && accept(value, key)) target[key] = value;
  return target;
}

/**
 * Read the parameter. Undefined when it is not a JSON object. Unknown fields and values of another kind are left out,
 * and what is missing keeps its default.
 */
export function parseTableUrl(raw: string, context: TableUrlContext): TableUrlState | undefined {
  let encoded: unknown;
  try {
    encoded = JSON.parse(raw, reviveDate);
  } catch {
    return undefined;
  }
  if (!isRecord(encoded)) return undefined;
  const { defaults, fields } = context;
  let search: SdTableSearchValue | undefined;
  if (defaults.search) {
    search = cloneFilterValue(defaults.search);
    const query = isRecord(encoded.q) ? encoded.q : {};
    if (typeof query.t === 'string') search.term = query.t;
    else if (query.t === null) search.term = '';
    pick(query.f, fields.search, isRecordFilterValue, search.filters);
  }
  let sort: TableUrlState['sort'];
  if (Array.isArray(encoded.s) && encoded.s.length === 2) {
    const [field, direction] = encoded.s as unknown[];
    if (typeof field === 'string' && fields.sort.has(field) && (direction === 'asc' || direction === 'desc'))
      sort = { field, direction };
  }
  const page = encoded.p;
  const size = encoded.z;
  return {
    search,
    columnFilter: pick(
      encoded.c,
      fields.column,
      isRecordFilterValue,
      cloneFilterValue(defaults.columnFilter),
    ),
    columnOperator: pick(
      encoded.o,
      fields.operator,
      (value, key) => typeof value === 'string' && !!fields.operator.get(key)?.has(value),
      { ...defaults.columnOperator },
    ) as Record<string, Operator>,
    sort,
    pageNumber:
      context.pages && Number.isSafeInteger(page) && (page as number) >= 1 ? (page as number) - 1 : 0,
    pageSize: context.pageSizes.includes(size as number) ? (size as number) : defaults.pageSize,
  };
}

/** What a link may set on this table. Fields the application holds are included, as it builds such links itself. */
export function tableUrlContext<T>(
  option: SdTableOption<T>,
  defaults: TableFilterState,
  pageSize: number,
  pageSizes: readonly number[],
): TableUrlContext {
  const search = option.filter?.disabled ? undefined : option.filter?.search;
  const leaves = leafColumns(option.columns);
  const filterable = option.filter?.disabled ? [] : leaves.filter((column) => !column.filter?.disabled);
  return {
    defaults: {
      search: search ? defaults.search : undefined,
      columnFilter: defaults.columnFilter,
      columnOperator: defaults.columnOperator,
      pageSize,
    },
    fields: {
      column: new Set(filterable.map((column) => column.field)),
      operator: new Map(
        filterable
          .filter((column) => column.filter?.operator?.enable)
          .map((column) => [column.field, new Set<string>(columnOperators(column).list)]),
      ),
      search: new Set((search?.filters ?? []).map((item) => item.field)),
      sort: new Set(
        option.sort?.enable ? leaves.filter((column) => column.sortable).map((column) => column.field) : [],
      ),
    },
    pageSizes,
    pages: !(option.type === 'server' && option.paginate?.total === 'unknown'),
  };
}

export interface SdTableLinkState {
  /** The keyword and the fields of `filter.search`. */
  search?: { term?: string; filters?: Record<string, unknown> };
  columnFilter?: Record<string, unknown>;
  columnOperator?: Record<string, Operator>;
  sort?: { field: string; direction: 'asc' | 'desc' } | null;
  pageSize?: number;
}

/**
 * Query parameters for a link to a page whose `SdTable` has `syncQueryParams` and the same `autoId`.
 * `new URLSearchParams(sdTableQueryParams('orders', state))` gives the query string.
 */
export function sdTableQueryParams(autoId: string, state: SdTableLinkState = {}): Record<string, string> {
  const encoded = serializeTableUrl({
    search: state.search && { term: state.search.term ?? '', filters: state.search.filters ?? {} },
    columnFilter: state.columnFilter,
    columnOperator: state.columnOperator,
    sort: state.sort ?? undefined,
    pageSize: state.pageSize,
  });
  return autoId && encoded ? { ['table-' + autoId]: encoded } : {};
}
