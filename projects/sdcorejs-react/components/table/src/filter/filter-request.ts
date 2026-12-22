// Adapted from SDCoreJS Angular v19 at 085d4788d (services/table-filter/table-search.util.ts,
// table-filter-operator.util.ts, table-filter.model.ts SdConvertToPagingReq, table-local/table-local.util.ts,
// configurations/table.configuration.ts), MIT.
import { DateUtilities, FilterUtilities, NumberUtilities, Utilities } from '@sdcorejs/utils/fns';
import type { Filter, Operator, Order, PagingReq } from '@sdcorejs/utils/models';
import { SdDateTimeService } from '../../../../services/date-time/index.js';
import { leafColumns } from '../table-layout.js';
import type { SdTableColumn, SdTableColumnNormal, SdTableFilterRequest } from '../table.types.js';
import { cloneFilterValue, isEmptyFilterValue } from './filter-value.js';
import type { SdTableOptionSearch, SdTableSearchFilter, SdTableSearchValue } from './filter.types.js';

/** Day math of the provider's zone. `'local'` keeps the machine zone. */
export type TableFilterDateTime = Pick<
  SdDateTimeService,
  'begin' | 'end' | 'beginOfNextDay' | 'parse' | 'timeZone'
>;
type TableFilterDates = Omit<TableFilterDateTime, 'timeZone'>;

const LOCAL = new SdDateTimeService();
/** The machine zone reads a datetime with `new Date(value)`, as before time zones. */
const LOCAL_FILTER_DATES: TableFilterDates = {
  begin: (value) => LOCAL.begin(value),
  end: (value) => LOCAL.end(value),
  beginOfNextDay: (value) => LOCAL.beginOfNextDay(value),
  parse: (value) => new Date(value as string | number | Date),
};
const filterDates = (dateTime?: TableFilterDateTime): TableFilterDates =>
  dateTime && dateTime.timeZone !== 'local' ? dateTime : LOCAL_FILTER_DATES;

export function fieldValue(item: unknown, field: string): unknown {
  try {
    return Utilities.getNestedValue(item, field);
  } catch {
    return undefined;
  }
}

const hasValue = (value: unknown) => value !== undefined && value !== null && value !== '';
const toRange = (value: unknown) => {
  const range = value as { from?: unknown; to?: unknown } | null | undefined;
  return { from: range?.from, to: range?.to };
};
/** `daterange` is always an object so controls read `.from` and `.to`. A copy: controls may edit it. */
const ownValue = (item: SdTableSearchFilter, value: unknown): unknown =>
  item.type === 'daterange' ? toRange(value) : cloneFilterValue(value);
export const searchFilterDefault = (item: SdTableSearchFilter): unknown => ownValue(item, item.default);

/** The values when the table opens, and the defaults without `cached`. A missing key returns to its default; null stays cleared. */
export function initialSearchValue(
  option: SdTableOptionSearch,
  cached?: SdTableSearchValue,
): SdTableSearchValue {
  const filters: Record<string, unknown> = {};
  for (const item of option.filters ?? []) {
    const restored = !!cached && Object.prototype.hasOwnProperty.call(cached.filters ?? {}, item.field);
    filters[item.field] = restored ? ownValue(item, cached.filters[item.field]) : searchFilterDefault(item);
  }
  return { term: option.hideTerm ? '' : (cached?.term?.trim() ?? ''), filters };
}

/** Every `required` field, hidden ones included, has a value. */
export const isSearchValueComplete = (
  option: SdTableOptionSearch | undefined,
  value: SdTableSearchValue | undefined,
): boolean =>
  (option?.filters ?? []).every(
    (item) => !item.required || !isEmptyFilterValue(value?.filters?.[item.field]),
  );

const isBoundPair = (value: unknown): value is { from: unknown; to: unknown } =>
  !!value && typeof value === 'object' && 'from' in value && 'to' in value;

const dayBounds = (
  field: string,
  value: { from: unknown; to: unknown },
  dates: TableFilterDates,
): Filter[] => [
  ...(value.from
    ? [{ field, operator: 'GREATER_OR_EQUAL', data: dates.begin(value.from)!.toISOString() } as Filter]
    : []),
  ...(value.to
    ? [{ field, operator: 'LESS_THAN', data: dates.beginOfNextDay(value.to)!.toISOString() } as Filter]
    : []),
];

/** A single day or instant only means something with a ≥ or ≤ operator. */
function singleDate(
  item: SdTableSearchFilter,
  field: string,
  value: unknown,
  dates: TableFilterDates,
): Filter[] {
  const from = item.defaultOperator === 'GREATER_OR_EQUAL';
  if (!DateUtilities.isDate(value) || (!from && item.defaultOperator !== 'LESS_OR_EQUAL')) return [];
  if (item.type === 'date')
    return dayBounds(field, from ? { from: value, to: null } : { from: null, to: value }, dates);
  return [{ field, operator: item.defaultOperator, data: dates.parse(value)!.toISOString() } as Filter];
}

function filterConditions(
  item: SdTableSearchFilter,
  field: string,
  value: unknown,
  dates: TableFilterDates,
): Filter[] {
  if (!hasValue(value)) return [];
  switch (item.type) {
    case 'string':
      return item.defaultOperator === 'EQUAL' && typeof value === 'string' && value.includes(',')
        ? [{ field, operator: 'IN', data: value.split(',').map((text) => text.trim()) }]
        : [{ field, operator: item.defaultOperator || 'CONTAIN', data: value } as Filter];
    case 'boolean':
      return [
        {
          field,
          operator: 'EQUAL',
          data: value === true || value === 1 || value === 'true' || value === '1',
        },
      ];
    case 'daterange':
      return isBoundPair(value) ? dayBounds(field, value, dates) : [];
    case 'date':
    case 'datetime':
      return isBoundPair(value) ? dayBounds(field, value, dates) : singleDate(item, field, value, dates);
    default:
      if (Array.isArray(value)) return value.length ? [{ field, operator: 'IN', data: value }] : [];
      if (isBoundPair(value)) return dayBounds(field, value, dates);
      return [{ field, operator: item.defaultOperator || 'EQUAL', data: value } as Filter];
  }
}

/** Conditions of the fields, in declaration order. Without the keyword. */
export const searchFilterConditions = (
  option: SdTableOptionSearch | undefined,
  value: SdTableSearchValue | undefined,
  args: { dates: TableFilterDates; fieldMapping?: Record<string, string> },
): Filter[] =>
  (option?.filters ?? []).flatMap((item) =>
    filterConditions(
      item,
      args.fieldMapping?.[item.field] || item.field,
      value?.filters?.[item.field],
      args.dates,
    ),
  );

const keywordFields = (option: SdTableOptionSearch) => [
  ...[...new Set(option.containFields ?? [])]
    .filter(Boolean)
    .map((field) => ({ field, operator: 'CONTAIN' as const })),
  ...[...new Set(option.equalFields ?? [])]
    .filter(Boolean)
    .map((field) => ({ field, operator: 'EQUAL' as const })),
];

/** The keyword: one OR group, or nothing. */
export function searchTermConditions(
  option: SdTableOptionSearch | undefined,
  value: SdTableSearchValue | undefined,
  fieldMapping: Record<string, string> = {},
): Filter[] {
  const term = value?.term?.trim();
  const fields = option ? keywordFields(option) : [];
  if (!term || !fields.length) return [];
  return [
    {
      operator: 'OR',
      data: fields.map(({ field, operator }) => ({
        field: fieldMapping[field] || field,
        operator,
        data: term,
      })),
    },
  ];
}

/**
 * Row matcher of a local table; `undefined` when `filter.search` sets no condition. Every field type but
 * `custom` filters rows with the very conditions a server table sends.
 */
export function createSearchMatcher(
  option: SdTableOptionSearch | undefined,
  value: SdTableSearchValue | undefined,
  dateTime?: TableFilterDateTime,
): ((data: unknown) => boolean) | undefined {
  if (!option || !value) return undefined;
  const conditions = searchFilterConditions(
    { ...option, filters: option.filters?.filter((item) => item.type !== 'custom') },
    value,
    { dates: filterDates(dateTime) },
  );
  const term = value.term?.trim().toLowerCase();
  const fields = term ? keywordFields(option) : [];
  if (!conditions.length && !fields.length) return undefined;
  const options = dateTime && dateTime.timeZone !== 'local' ? { timeZone: dateTime.timeZone } : undefined;
  return (data) =>
    conditions.every((condition) => {
      const raw = fieldValue(data, (condition as { field: string }).field);
      // `match` rejects field names with spaces: read the value first, then match a fixed field.
      return (
        raw !== undefined &&
        FilterUtilities.match([{ ...condition, field: 'value' } as Filter], { value: raw }, options)
      );
    }) &&
    (!fields.length ||
      fields.some(({ field, operator }) => {
        const raw = fieldValue(data, field);
        if (raw === null || raw === undefined) return false;
        const text = String(raw).toLowerCase();
        return operator === 'EQUAL' ? text === term : text.includes(term!);
      }));
}

const CONTROL_FILTER_TYPES = new Set([
  'string',
  'number',
  'boolean',
  'values',
  'lazy-values',
  'date',
  'datetime',
  'time',
]);

/** What the operator helpers read from a column. */
export interface FilterColumnShape {
  readonly type: string;
  readonly filter?: { readonly filterDef?: unknown; readonly type?: string };
}

/** A column filtered by the built-in control: no `filterDef`, not `split-number` or `split-date`. */
export const isDefaultControlFilter = (column: FilterColumnShape): boolean =>
  CONTROL_FILTER_TYPES.has(column.type) &&
  !column.filter?.filterDef &&
  column.filter?.type !== 'split-number' &&
  column.filter?.type !== 'split-date';

/** `NULL` / `NOT_NULL` on a built-in control filters without a value: the control is locked and empty. */
export const isNoDataColumnOperator = (
  column: FilterColumnShape,
  operator: Operator | null | undefined,
): operator is 'NULL' | 'NOT_NULL' =>
  (operator === 'NULL' || operator === 'NOT_NULL') && isDefaultControlFilter(column);

/** Built-in operator choice: only string and number columns use the chosen operator. */
export const BUILT_IN_COLUMN_OPERATORS: Readonly<
  Partial<Record<SdTableColumnNormal['type'], readonly Operator[]>>
> = {
  string: ['CONTAIN', 'NOT_CONTAIN', 'EQUAL', 'NOT_EQUAL', 'START_WITH', 'END_WITH', 'NULL', 'NOT_NULL'],
  number: [
    'EQUAL',
    'NOT_EQUAL',
    'GREATER_THAN',
    'GREATER_OR_EQUAL',
    'LESS_THAN',
    'LESS_OR_EQUAL',
    'NULL',
    'NOT_NULL',
  ],
};
const BUILT_IN_DEFAULT: Partial<Record<SdTableColumnNormal['type'], Operator>> = {
  string: 'CONTAIN',
  number: 'EQUAL',
};

/**
 * Operators of a column with `filter.operator.enable`: its own list, else the built-in list of its type. The
 * built-in preselection only goes with the built-in list.
 */
export function columnOperators(column: {
  type: SdTableColumnNormal['type'];
  filter?: { operator?: { default?: Operator; list?: Operator[] } };
}): { list: Operator[]; default?: Operator } {
  const declared = column.filter?.operator?.list;
  if (declared?.length) {
    const preferred = column.filter?.operator?.default;
    return {
      list: [...declared],
      default: preferred && declared.includes(preferred) ? preferred : undefined,
    };
  }
  const list = [...(BUILT_IN_COLUMN_OPERATORS[column.type] ?? [])];
  const preferred = column.filter?.operator?.default;
  return {
    list,
    default:
      preferred && list.includes(preferred)
        ? preferred
        : list.length
          ? BUILT_IN_DEFAULT[column.type]
          : undefined,
  };
}

const columnOperator = <T>(column: SdTableColumnNormal<T>, operators: Partial<Record<string, Operator>>) =>
  operators[column.field] || column.filter?.operator?.default;

/**
 * The server paging request of a filter snapshot: fields of `filter.search`, then the columns, then the keyword.
 * Pass `dateTime: useSdDateTime()` so date filters follow the provider's zone.
 */
export function SdConvertToPagingReq<T = unknown>(
  filterRequest: SdTableFilterRequest<T>,
  args: {
    /** Groups are allowed: their children are used. */
    columns?: readonly SdTableColumn<T>[];
    search?: SdTableOptionSearch;
    fieldMapping?: Record<string, string>;
    orders?: Order<T>[];
    dateTime?: TableFilterDateTime;
  },
): PagingReq<T> {
  const { columns = [], fieldMapping } = args;
  const dates = filterDates(args.dateTime);
  const filters: Filter[] = [];
  const orders: Order<T>[] = [...(args.orders ?? [])];
  const { rawColumnFilter, columnOperator: operators, orderBy, orderDirection } = filterRequest;
  filters.push(...searchFilterConditions(args.search, filterRequest.search, { dates, fieldMapping }));
  for (const column of leafColumns(columns)) {
    const value = (rawColumnFilter as Record<string, unknown>)?.[column.field] as unknown;
    const field = fieldMapping?.[column.field] || column.field;
    const operator = columnOperator(column, (operators ?? {}) as Record<string, Operator>);
    if (isNoDataColumnOperator(column, operator)) {
      filters.push({ field, operator } as Filter);
      continue;
    }
    if (!hasValue(value)) continue;
    if (column.type === 'string')
      filters.push({ field, operator: operator || 'CONTAIN', data: value } as Filter);
    else if (column.type === 'boolean')
      filters.push({
        field,
        operator: 'EQUAL',
        data: value === true || value === 1 || value === 'true' || value === '1',
      });
    else if (column.type === 'date' || column.type === 'datetime') {
      if (isBoundPair(value)) {
        if (value.from && value.to)
          filters.push({
            field,
            operator: 'BETWEEN',
            data: { from: dates.begin(value.from)!.toISOString(), to: dates.end(value.to)!.toISOString() },
          } as Filter);
        else if (value.from)
          filters.push({ field, operator: 'GREATER_OR_EQUAL', data: dates.begin(value.from)!.toISOString() });
        else if (value.to)
          filters.push({ field, operator: 'LESS_THAN', data: dates.beginOfNextDay(value.to)!.toISOString() });
      } else if (DateUtilities.isDate(value))
        filters.push({
          field,
          operator: 'BETWEEN',
          data: { from: dates.begin(value)!.toISOString(), to: dates.end(value)!.toISOString() },
        } as Filter);
    } else if (
      column.type === 'number' &&
      !!value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      ('from' in value || 'to' in value)
    ) {
      // The split-number filter is an inclusive `{ from, to }`; a missing end leaves that side open, and 0 is a bound.
      const { from, to } = toRange(value);
      if (hasValue(from) && hasValue(to))
        filters.push({ field, operator: 'BETWEEN', data: { from, to } } as Filter);
      else if (hasValue(from)) filters.push({ field, operator: 'GREATER_OR_EQUAL', data: from } as Filter);
      else if (hasValue(to)) filters.push({ field, operator: 'LESS_OR_EQUAL', data: to } as Filter);
    } else if (Array.isArray(value)) {
      if (value.length) filters.push({ field, operator: 'IN', data: value });
    } else filters.push({ field, operator: operator || 'EQUAL', data: value } as Filter);
  }
  filters.push(...searchTermConditions(args.search, filterRequest.search, fieldMapping));
  if (orderBy && orderDirection) orders.push({ field: orderBy, direction: orderDirection } as Order<T>);
  return {
    filters: filters as PagingReq<T>['filters'],
    orders,
    pageNumber: filterRequest.pageNumber,
    pageSize: filterRequest.pageSize,
  };
}

const matchesText = (value: string, operator: Operator | undefined, operand: string): boolean => {
  switch (operator) {
    case 'EQUAL':
      return value === operand;
    case 'NOT_EQUAL':
      return value !== operand;
    case 'NOT_CONTAIN':
      return !value.includes(operand);
    case 'START_WITH':
      return value.startsWith(operand);
    case 'NOT_START_WITH':
      return !value.startsWith(operand);
    case 'END_WITH':
      return value.endsWith(operand);
    case 'NOT_END_WITH':
      return !value.endsWith(operand);
    default:
      return value.includes(operand);
  }
};

const NUMBER_PREFIX: Record<string, Operator> = {
  '>=': 'GREATER_OR_EQUAL',
  '<=': 'LESS_OR_EQUAL',
  '>': 'GREATER_THAN',
  '<': 'LESS_THAN',
};

const compareNumber = (value: number, operator: Operator | undefined, operand: number): boolean => {
  switch (operator) {
    case 'NOT_EQUAL':
      return value !== operand;
    case 'GREATER_THAN':
      return value > operand;
    case 'GREATER_OR_EQUAL':
      return value >= operand;
    case 'LESS_THAN':
      return value < operand;
    case 'LESS_OR_EQUAL':
      return value <= operand;
    default:
      return value === operand;
  }
};

const toNumber = (value: unknown) => NumberUtilities.parseFiniteNumber(value, { trim: true });

function matchesNumber(raw: unknown, filter: unknown, operator: Operator | undefined): boolean {
  if (filter && typeof filter === 'object' && !Array.isArray(filter)) {
    const { from: lower, to: upper } = toRange(filter);
    const from = toNumber(lower);
    const to = toNumber(upper);
    if (from === null && to === null) return true;
    const value = toNumber(raw);
    return value !== null && (from === null || value >= from) && (to === null || value <= to);
  }
  const prefixed = typeof filter === 'string' ? /^\s*(>=|<=|>|<)(.*)$/.exec(filter) : null;
  const operand = toNumber(prefixed ? prefixed[2] : filter);
  if (operand === null) return true;
  const value = toNumber(raw);
  return (
    value !== null && compareNumber(value, prefixed ? NUMBER_PREFIX[prefixed[1] ?? ''] : operator, operand)
  );
}

/** A column filter is active: a value, or `NULL` / `NOT_NULL` on a built-in control. */
export function hasActiveColumnFilter<T>(
  rawColumnFilter: Partial<Record<string, unknown>>,
  columns: SdTableColumnNormal<T>[],
  operators: Partial<Record<string, Operator>>,
): boolean {
  return columns.some((column) => {
    if (isNoDataColumnOperator(column, columnOperator(column, operators))) return true;
    return !isEmptyFilterValue(rawColumnFilter[column.field]);
  });
}

/** Local filtering by the columns, with the same rules as the Angular local table. */
export function matchesColumnFilter<T>(
  data: T,
  columns: SdTableColumnNormal<T>[],
  rawColumnFilter: Partial<Record<string, unknown>>,
  operators: Partial<Record<string, Operator>>,
  dateTime?: TableFilterDateTime,
): boolean {
  const zoned = dateTime && dateTime.timeZone !== 'local' ? dateTime : undefined;
  for (const column of columns) {
    const { field, type } = column;
    const raw = fieldValue(data, field);
    const operator = columnOperator(column, operators);
    const filter = rawColumnFilter[field];
    if (isNoDataColumnOperator(column, operator)) {
      if ((raw === null || raw === undefined) !== (operator === 'NULL')) return false;
      continue;
    }
    if (type === 'number') {
      if (!matchesNumber(raw, filter, operator)) return false;
      continue;
    }
    const range = filter && typeof filter === 'object' && !Array.isArray(filter) && !(filter instanceof Date);
    const target = range
      ? 'range'
      : String(filter ?? '')
          .trim()
          .toLowerCase();
    const text = String(raw ?? '')
      .trim()
      .toLowerCase();
    if (!target || (Array.isArray(filter) && !filter.length)) continue;
    if (type === 'date' || type === 'datetime' || type === 'time') {
      const bounds = toRange(range ? filter : { from: filter, to: filter });
      const zone = type === 'time' ? undefined : zoned;
      const fromDate = hasValue(bounds.from) ? (zone ?? LOCAL).begin(bounds.from) : null;
      const toDate = hasValue(bounds.to) ? (zone ?? LOCAL).end(bounds.to) : null;
      if (!fromDate && !toDate) continue;
      if (!text) return false;
      const time = zone ? (zone.parse(raw)?.getTime() ?? Number.NaN) : new Date(raw as string).getTime();
      if (fromDate && fromDate.getTime() > time) return false;
      if (toDate && time > toDate.getTime()) return false;
      continue;
    }
    if (!text) return false;
    if (type === 'string') {
      if (!matchesText(text, operator, target)) return false;
    } else if (type === 'values' || type === 'lazy-values') {
      const wanted = (Array.isArray(filter) ? filter : [filter])
        .map((item) =>
          String(item ?? '')
            .trim()
            .toLowerCase(),
        )
        .filter(Boolean);
      const own = Array.isArray(raw)
        ? raw.map((item) =>
            String(
              (item && typeof item === 'object' ? fieldValue(item, column.option.valueField) : item) ?? '',
            )
              .trim()
              .toLowerCase(),
          )
        : [text];
      if (wanted.length && !wanted.some((item) => own.includes(item))) return false;
    } else if (type === 'boolean') {
      if ((target === '1' || target === 'true') && text !== '1' && text !== 'true') return false;
      if ((target === '0' || target === 'false') && text !== '0' && text !== 'false') return false;
    }
  }
  return true;
}
