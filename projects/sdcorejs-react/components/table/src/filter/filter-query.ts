// Adapted from SDCoreJS Angular v19 at f10b97102 (services/table-filter/table-query-bar.util.ts), MIT.
import { Utilities } from '@sdcorejs/utils/fns';
import type { Filter, Operator } from '@sdcorejs/utils/models';
import type { SdQuery, SdQueryField } from '../../../query-bar/src/query-bar.model.js';
import type { SdTableColumnNormal } from '../table.types.js';
import { columnOperators, isDefaultControlFilter, isNoDataColumnOperator } from './filter-request.js';
import { readTableFilterField, type TableFilterField, type TableFilterState } from './filter-fields.js';
import { isEmptyFilterValue } from './filter-value.js';
import type {
  SdTableOptionFilterQueryBar,
  SdTableOptionSearch,
  SdTableSearchFilter,
} from './filter.types.js';

/** How a chip is written into the filter values. */
export type TableQueryShape = 'scalar' | 'multi' | 'range' | 'boolean' | 'flag';

export interface TableQuerySource {
  key: string;
  filter: TableFilterField;
  shape: TableQueryShape;
  /** Operator of a chip with a value when the values hold none for it. */
  operator: Operator;
  /** What goes into `columnOperator`: nothing, the chip operator, or only NULL / NOT_NULL. */
  operatorMode: 'none' | 'chip' | 'no-data';
  /** Not in the field list; a chip only while it has a value. */
  onlyWithValue: boolean;
}

export interface TableQueryContext {
  fields: SdQueryField[];
  sources: Map<string, TableQuerySource>;
  excluded: { field: string; reason: string }[];
  /** Column field → chip key its header icon opens. */
  columnKeys: Map<string, string>;
  /** The bar has a keyword. */
  search: boolean;
}

const NO_DATA: readonly Operator[] = ['NULL', 'NOT_NULL'];
const NOT_SCALAR: readonly Operator[] = ['BETWEEN', 'IN', 'NOT_IN'];
const SINGLE_VALUE: readonly Operator[] = ['EQUAL', 'NOT_EQUAL', 'NULL', 'NOT_NULL'];
const hasValue = (value: unknown) => value !== undefined && value !== null && value !== '';
const isNoData = (operator: Operator | undefined): operator is 'NULL' | 'NOT_NULL' =>
  !!operator && NO_DATA.includes(operator);
const isMultiple = (selection: string | undefined) => !!selection && selection.includes('MULTIPLE');
const toArray = (value: unknown): unknown[] =>
  Array.isArray(value) ? [...value] : hasValue(value) ? [value] : [];
function toRange(value: unknown): { from: unknown; to: unknown } {
  if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
    const range = value as { from?: unknown; to?: unknown };
    return { from: hasValue(range.from) ? range.from : null, to: hasValue(range.to) ? range.to : null };
  }
  return hasValue(value) ? { from: value, to: value } : { from: null, to: null };
}
function toBoolean(value: unknown): boolean | null {
  if (value === true || value === 1 || value === 'true' || value === '1') return true;
  if (value === false || value === 0 || value === 'false' || value === '0') return false;
  return null;
}
const stringify = (value: unknown) => {
  try {
    return Utilities.canonicalStringify(value);
  } catch {
    return String(value);
  }
};
function normalize(shape: TableQueryShape, value: unknown): unknown {
  switch (shape) {
    case 'multi':
      return toArray(value);
    case 'range':
      return toRange(value);
    case 'boolean':
    case 'flag':
      return toBoolean(value);
    default:
      return hasValue(value) ? value : null;
  }
}
const sameRaw = (shape: TableQueryShape, left: unknown, right: unknown) =>
  stringify(normalize(shape, left)) === stringify(normalize(shape, right));

function valuesField(
  type: 'values' | 'lazy-values',
  option: { items: unknown; valueField: string; displayField: string; views?: unknown },
) {
  return type === 'lazy-values'
    ? {
        type,
        option: {
          search: option.items,
          valueField: option.valueField,
          displayField: option.displayField,
          ...(option.views ? { views: option.views } : {}),
        },
      }
    : {
        type,
        option: { items: option.items, valueField: option.valueField, displayField: option.displayField },
      };
}

interface BarShape {
  shape: TableQueryShape;
  operator: Operator;
  operatorMode?: TableQuerySource['operatorMode'];
  field: Record<string, unknown>;
}

function searchShape(item: SdTableSearchFilter): BarShape | undefined {
  switch (item.type) {
    case 'string': {
      const operator: Operator = item.defaultOperator || 'CONTAIN';
      return { shape: 'scalar', operator, field: { type: 'string', operators: [operator] } };
    }
    case 'number': {
      const operator: Operator = item.defaultOperator || 'EQUAL';
      return { shape: 'scalar', operator, field: { type: 'number', operators: [operator] } };
    }
    case 'boolean':
      return {
        shape: 'boolean',
        operator: 'EQUAL',
        field: {
          type: 'boolean',
          operators: ['EQUAL'],
          trueLabel: item.option?.displayOnTrue,
          falseLabel: item.option?.displayOnFalse,
        },
      };
    case 'date':
    case 'datetime':
      return {
        shape: 'scalar',
        operator: item.defaultOperator!,
        field: { type: item.type, operators: [item.defaultOperator!], min: item.minDate, max: item.maxDate },
      };
    case 'daterange':
      return {
        shape: 'range',
        operator: 'BETWEEN',
        field: { type: 'date', operators: ['BETWEEN'], min: item.minDate, max: item.maxDate },
      };
    case 'values':
    case 'lazy-values': {
      const multi = isMultiple(item.option.selection);
      const operator: Operator = multi ? 'IN' : item.defaultOperator || 'EQUAL';
      return {
        shape: multi ? 'multi' : 'scalar',
        operator,
        field: { ...valuesField(item.type, item.option), operators: [operator] },
      };
    }
    default:
      return undefined;
  }
}

function columnShape(column: SdTableColumnNormal): BarShape | undefined {
  const operator = column.filter?.operator;
  const enabled = !!operator?.enable;
  // Without a list of its own a column offers the built-in one, as its control does.
  const list = enabled ? columnOperators(column).list : [];
  const noData = enabled && isDefaultControlFilter(column) ? list.filter((op) => NO_DATA.includes(op)) : [];
  const implied = enabled ? ('no-data' as const) : ('none' as const);
  switch (column.type) {
    case 'string':
    case 'number': {
      if (column.type === 'number' && column.filter?.type === 'split-number')
        return { shape: 'range', operator: 'BETWEEN', field: { type: 'number', operators: ['BETWEEN'] } };
      const fallback: Operator = operator?.default ?? (column.type === 'string' ? 'CONTAIN' : 'EQUAL');
      const choices = list.filter((op) => !NOT_SCALAR.includes(op));
      return {
        shape: 'scalar',
        operator: fallback,
        operatorMode: enabled ? 'chip' : 'none',
        field: { type: column.type, operators: choices.length ? choices : [fallback] },
      };
    }
    case 'boolean':
      return {
        shape: 'flag',
        operator: 'EQUAL',
        operatorMode: implied,
        field: {
          type: 'boolean',
          operators: ['EQUAL', ...noData],
          trueLabel: column.option?.displayOnTrue,
          falseLabel: column.option?.displayOnFalse,
        },
      };
    case 'values':
    case 'lazy-values': {
      const option = column.option as {
        items: unknown;
        valueField: string;
        displayField: string;
        views?: unknown;
        selection?: string;
      };
      const field = valuesField(column.type, option);
      if (isMultiple(option.selection))
        return {
          shape: 'multi',
          operator: 'IN',
          operatorMode: implied,
          field: { ...field, operators: ['IN', ...noData] },
        };
      const fallback: Operator = operator?.default ?? 'EQUAL';
      const choices = list.filter((op) => SINGLE_VALUE.includes(op));
      return {
        shape: 'scalar',
        operator: fallback,
        operatorMode: enabled ? 'chip' : 'none',
        field: { ...field, operators: choices.length ? choices : [fallback] },
      };
    }
    case 'date':
    case 'datetime': {
      const single = column.filter?.type === 'date';
      const main: Operator = single ? 'EQUAL' : 'BETWEEN';
      return {
        shape: single ? 'scalar' : 'range',
        operator: main,
        operatorMode: implied,
        field: { type: 'date', operators: [main, ...noData] },
      };
    }
    default:
      return undefined;
  }
}

/** Query bar fields of a table: keys, groups, pinned chips, operators, and the filters the bar cannot show. */
export function tableQueryFields(args: {
  filters: readonly TableFilterField[];
  search?: SdTableOptionSearch;
  shownColumn: (field: string) => boolean;
  queryBar?: SdTableOptionFilterQueryBar;
  labels: { filters: string; columns: string };
}): TableQueryContext {
  const { labels } = args;
  const pinned = new Set(args.queryBar?.pinned ?? []);
  const result: TableQueryContext = {
    fields: [],
    sources: new Map(),
    excluded: [],
    columnKeys: new Map(),
    search: !!args.search && !args.search.hideTerm,
  };
  const searchKeys = new Map<string, string>();
  for (const filter of args.filters) {
    const { key, field } = filter;
    const bar = filter.offBar
      ? undefined
      : filter.kind === 'search'
        ? searchShape(filter.item)
        : columnShape(filter.column);
    if (!bar) {
      result.excluded.push({ field: key, reason: filter.offBar ?? 'unsupported type' });
      continue;
    }
    const covering = filter.kind === 'column' ? searchKeys.get(field) : undefined;
    const disabled = filter.kind === 'search' && !!filter.item.disabled;
    const onlyWithValue = disabled || (filter.kind === 'column' && (!!covering || !args.shownColumn(field)));
    result.sources.set(key, {
      key,
      filter,
      shape: bar.shape,
      operator: bar.operator,
      operatorMode: bar.operatorMode ?? 'none',
      onlyWithValue,
    });
    result.fields.push({
      ...bar.field,
      key,
      label: filter.title,
      group: filter.kind === 'search' ? labels.filters : labels.columns,
      pinned: filter.required || (!onlyWithValue && pinned.has(field)),
      required: filter.required,
      disabled,
      defaultOperator: bar.operator,
    } as SdQueryField);
    if (filter.kind === 'search') searchKeys.set(field, key);
    else result.columnKeys.set(field, covering ?? key);
  }
  return result;
}

function chipOf(source: TableQuerySource, state: TableFilterState) {
  const { filter } = source;
  const columnOperator = filter.kind === 'column' ? state.columnOperator[filter.field] : undefined;
  if (filter.kind === 'column' && source.operatorMode !== 'none' && isNoData(columnOperator)) {
    if (isNoDataColumnOperator(filter.column, columnOperator))
      return { operator: columnOperator as Operator, data: null as unknown, active: true };
  }
  const raw = readTableFilterField(filter, state);
  const operator = source.operatorMode === 'chip' ? (columnOperator ?? source.operator) : source.operator;
  switch (source.shape) {
    case 'multi': {
      const data = toArray(raw);
      return { operator, data: data as unknown, active: data.length > 0 };
    }
    case 'range': {
      const data = toRange(raw);
      return { operator, data: data as unknown, active: hasValue(data.from) || hasValue(data.to) };
    }
    case 'boolean':
    case 'flag': {
      const data = toBoolean(raw);
      return { operator, data: data as unknown, active: data !== null };
    }
    default: {
      const data = hasValue(raw) ? raw : null;
      return { operator, data, active: data !== null };
    }
  }
}

function rawOf(source: TableQuerySource, chip: Filter | undefined): unknown {
  if (!chip) return source.shape === 'range' ? { from: null, to: null } : null;
  if (isNoData(chip.operator as Operator)) return null;
  const data = (chip as { data?: unknown }).data;
  switch (source.shape) {
    case 'multi':
      return toArray(data);
    case 'range':
      return toRange(data);
    case 'boolean':
      return toBoolean(data);
    case 'flag': {
      const flag = toBoolean(data);
      return flag === null ? null : flag ? '1' : '0';
    }
    default:
      return hasValue(data) ? data : null;
  }
}

function operatorOf(
  source: TableQuerySource,
  chip: Filter | undefined,
  current: Operator | undefined,
): Operator | undefined {
  const { filter } = source;
  const operator = chip?.operator as Operator | undefined;
  if (isNoData(operator)) return operator;
  if (
    chip &&
    current === undefined &&
    operator === source.operator &&
    isEmptyFilterValue(rawOf(source, chip))
  )
    return undefined;
  if (chip && source.operatorMode === 'chip') return operator;
  const fallback = filter.kind === 'column' ? filter.column.filter?.operator?.default : undefined;
  return isNoData(current) ? fallback : current;
}

/** The query bar fields present with these values: those shown only with a value and empty are left out. */
export const tableShownQueryFields = (ctx: TableQueryContext, state: TableFilterState): SdQueryField[] =>
  ctx.fields.filter((field) => {
    const source = ctx.sources.get(String(field.key))!;
    return !source.onlyWithValue || !!field.pinned || chipOf(source, state).active;
  });

/** Filter values → chips: pinned fields, then active fields in the order of `prev`, then in declaration order. */
export function tableFilterToQuery(
  state: TableFilterState,
  ctx: TableQueryContext,
  prev: readonly Filter[] = [],
): SdQuery {
  const previous = new Map<string, Filter>();
  const order = new Map<string, number>();
  prev.forEach((filter, index) => {
    const key = (filter as { field?: string }).field;
    if (key === undefined || previous.has(key)) return;
    previous.set(key, filter);
    order.set(key, index);
  });
  const pinned: Filter[] = [];
  const rest: Filter[] = [];
  for (const field of ctx.fields) {
    const key = String(field.key);
    const source = ctx.sources.get(key);
    if (!source) continue;
    const chip = chipOf(source, state);
    if (!field.pinned && !chip.active) continue;
    const before = previous.get(key);
    const next =
      before &&
      before.operator === chip.operator &&
      sameRaw(source.shape, (before as { data?: unknown }).data, chip.data)
        ? before
        : ({ field: key, operator: chip.operator, data: chip.data } as Filter);
    (field.pinned ? pinned : rest).push(next);
  }
  const rank = (filter: Filter) => order.get((filter as { field: string }).field) ?? Number.MAX_SAFE_INTEGER;
  const ordered = rest
    .map((filter, index) => ({ filter, index }))
    .sort((a, b) => rank(a.filter) - rank(b.filter) || a.index - b.index)
    .map((entry) => entry.filter);
  return {
    filters: [...pinned, ...ordered],
    logic: 'AND',
    ...(ctx.search ? { search: state.search.term } : {}),
  };
}

/** Keys of the filtering fields: their header icons show the filtering state. */
export function tableActiveQueryKeys(state: TableFilterState, ctx: TableQueryContext): Set<string> {
  const keys = new Set<string>();
  for (const [key, source] of ctx.sources) if (chipOf(source, state).active) keys.add(key);
  return keys;
}

const chipsByKey = (filters: readonly Filter[]) => {
  const chips = new Map<string, Filter>();
  for (const filter of filters) {
    const key = (filter as { field?: string }).field;
    if (key !== undefined && !chips.has(key)) chips.set(key, filter);
  }
  return chips;
};

/** Chips → filter values. Each field in `ctx.fields` follows its chip, or returns to empty without one. */
export function queryToTableFilter(
  query: SdQuery,
  ctx: TableQueryContext,
  current: TableFilterState,
): TableFilterState {
  const chips = chipsByKey(query.filters);
  const next: TableFilterState = {
    search: {
      term: ctx.search ? (query.search ?? '').trim() : current.search.term,
      filters: { ...current.search.filters },
    },
    columnFilter: { ...current.columnFilter },
    columnOperator: { ...current.columnOperator },
  };
  for (const { key } of ctx.fields) {
    const source = ctx.sources.get(String(key))!;
    const { filter } = source;
    if (filter.appOwned) continue;
    const chip = chips.get(source.key);
    const before = readTableFilterField(filter, current);
    const value = rawOf(source, chip);
    if (!sameRaw(source.shape, before, value))
      (filter.kind === 'search' ? next.search.filters : next.columnFilter)[filter.field] = value;
    if (filter.kind === 'search' || source.operatorMode === 'none') continue;
    const operator = operatorOf(source, chip, current.columnOperator[filter.field]);
    if (operator) next.columnOperator[filter.field] = operator;
    else delete next.columnOperator[filter.field];
  }
  return next;
}

/**
 * The user edited chips → filter values. Only fields whose chip changed are written: another field may just have been
 * reset by an application `onChange` before the bar rebuilt its chips. Adding an empty chip changes no value. The keyword
 * is the caller's: the box applies it on its own.
 */
export function editTableFilterByQuery(
  previous: readonly Filter[],
  next: readonly Filter[],
  ctx: TableQueryContext,
  current: TableFilterState,
): TableFilterState {
  const before = chipsByKey(previous);
  const after = chipsByKey(next);
  const fields = ctx.fields.filter(({ key }) => {
    const old = before.get(String(key));
    const chip = after.get(String(key));
    if (old === chip) return false;
    return (
      !!old ||
      !chip ||
      isNoData(chip.operator as Operator) ||
      !isEmptyFilterValue(rawOf(ctx.sources.get(String(key))!, chip))
    );
  });
  return queryToTableFilter(
    { filters: [...next], logic: 'AND', search: current.search.term },
    { ...ctx, fields },
    current,
  );
}
