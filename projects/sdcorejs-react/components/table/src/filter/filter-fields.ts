// Adapted from SDCoreJS Angular v19 at 085d4788d (services/table-filter/table-filter-place.util.ts,
// table-filter-callbacks.util.ts, table-saved-filters/table-saved-filters.util.ts), MIT.
import type { Operator } from '@sdcorejs/utils/models';
import { reviveDate } from '../../../query-bar/src/saved-filters.storage.js';
import type { SdTableColumnNormal } from '../table.types.js';
import { isNoDataColumnOperator } from './filter-request.js';
import { isEmptyFilterValue, sameFilterValue, type FilterDates } from './filter-value.js';
import type { SdTableOptionFilter, SdTableSearchFilter, SdTableSearchValue } from './filter.types.js';

/** The filter UI on screen. Phone cards have their own, whatever `filter.mode` says. */
export type TableFilterView = 'search-bar' | 'query-bar' | 'mobile';

/** Every part of the filter values. */
export interface TableFilterState {
  search: SdTableSearchValue;
  columnFilter: Record<string, unknown>;
  columnOperator: Record<string, Operator>;
}

export const tableFilterState = (value?: Partial<TableFilterState>): TableFilterState => ({
  search: { term: value?.search?.term ?? '', filters: value?.search?.filters ?? {} },
  columnFilter: value?.columnFilter ?? {},
  columnOperator: value?.columnOperator ?? {},
});

/** Shallow copy: changing a field of the copy leaves the original alone. */
export const copyTableFilterState = (state: TableFilterState): TableFilterState => ({
  search: { term: state.search.term, filters: { ...state.search.filters } },
  columnFilter: { ...state.columnFilter },
  columnOperator: { ...state.columnOperator },
});

export interface FieldBase {
  /** `search:<field>` or `column:<field>`; also the chip key on the query bar. */
  key: string;
  field: string;
  title: string;
  /** Type used to compare values. */
  type: string;
  required: boolean;
  /** Held by the application: hidden or disabled fields, hidden columns, `filter.disabled` columns. */
  appOwned: boolean;
  /** The user sees it or can bring it back. A user filter without a place cannot keep a value. */
  placed: boolean;
  /** Why the query bar cannot show it; `undefined` when it can. */
  offBar?: string;
  /** Rendered by the application. */
  template: boolean;
}
export type TableFilterField =
  | (FieldBase & { kind: 'search'; item: SdTableSearchFilter })
  | (FieldBase & { kind: 'column'; column: SdTableColumnNormal });

export const tableColumnTitle = (column: SdTableColumnNormal): string =>
  (typeof column.title === 'string' ? column.title : column.title?.title) || column.field;

/** Why the query bar cannot show a field of `filter.search`. Undefined when it can. */
export function searchOffBar(item: SdTableSearchFilter, exclude: readonly string[] = []): string | undefined {
  if (item.hidden) return 'hidden filter (its value and required check still apply)';
  if (item.type === 'custom') return 'custom filter';
  if (exclude.includes(item.field)) return 'listed in filter.queryBar.exclude';
  if (
    (item.type === 'date' || item.type === 'datetime') &&
    item.defaultOperator !== 'GREATER_OR_EQUAL' &&
    item.defaultOperator !== 'LESS_OR_EQUAL'
  )
    return 'date filter without defaultOperator GREATER_OR_EQUAL or LESS_OR_EQUAL (sends no condition)';
  return undefined;
}

function columnOffBar(column: SdTableColumnNormal, exclude: ReadonlySet<string>): string | undefined {
  if (column.hidden) return 'hidden column';
  if (column.type === 'time') return 'time column';
  if (column.filter?.disabled) return 'filter.disabled';
  if (column.filter?.filterDef) return 'filterDef template';
  if (exclude.has(column.field)) return 'listed in filter.queryBar.exclude';
  return undefined;
}

/** Date filters under columns, datetime and time included, pick a day: compare by day. */
const columnValueType = (column: SdTableColumnNormal) =>
  column.type === 'datetime' || column.type === 'time' ? 'date' : column.type;

/** Every filter of the table: the fields of `filter.search`, then the columns. Empty with `filter.disabled`. */
export function tableFilterFields(args: {
  filter: SdTableOptionFilter | undefined;
  columns: readonly SdTableColumnNormal[];
  view: TableFilterView;
  /** A leaf column on screen. */
  shownColumn: (field: string) => boolean;
}): TableFilterField[] {
  const { filter, view } = args;
  if (filter?.disabled) return [];
  // The sheets of a phone have room for every filter.
  const bar = view === 'mobile' ? undefined : filter?.queryBar;
  const exclude = new Set(bar?.exclude ?? []);
  const search = (filter?.search?.filters ?? []).map<TableFilterField>((item) => {
    const offBar = searchOffBar(item, bar?.exclude);
    return {
      kind: 'search',
      key: `search:${item.field}`,
      field: item.field,
      title: item.title,
      type: item.type,
      item,
      required: !!item.required,
      appOwned: !!item.hidden || !!item.disabled,
      placed: view !== 'query-bar' || !offBar,
      offBar,
      template: item.type === 'custom',
    };
  });
  const columns = args.columns.map<TableFilterField>((column) => {
    const offBar = columnOffBar(column, exclude);
    const onScreen = filter?.hideInlineFilter !== true && args.shownColumn(column.field);
    return {
      kind: 'column',
      key: `column:${column.field}`,
      field: column.field,
      title: tableColumnTitle(column),
      type: columnValueType(column),
      column,
      required: false,
      appOwned: !!column.hidden || !!column.filter?.disabled,
      placed: view === 'mobile' || (view === 'query-bar' ? !offBar : onScreen),
      offBar,
      template: !!column.filter?.filterDef,
    };
  });
  return [...search, ...columns];
}

export const readTableFilterField = (field: TableFilterField, state: TableFilterState): unknown =>
  (field.kind === 'search' ? state.search.filters : state.columnFilter)[field.field];

/** The operator that filters: the column has a value, or NULL / NOT_NULL. */
function activeOperator(field: TableFilterField, state: TableFilterState): Operator | undefined {
  if (field.kind !== 'column') return undefined;
  const operator = state.columnOperator[field.field];
  return !isEmptyFilterValue(state.columnFilter[field.field]) ||
    isNoDataColumnOperator(field.column, operator)
    ? operator
    : undefined;
}

/** Both sides filter the same by this filter: same value, and the same operator where it applies. */
export const sameTableFilterField = (
  field: TableFilterField,
  left: TableFilterState,
  right: TableFilterState,
  dates?: FilterDates,
): boolean =>
  sameFilterValue(readTableFilterField(field, left), readTableFilterField(field, right), {
    type: field.type,
    dates,
  }) && activeOperator(field, left) === activeOperator(field, right);

export const isTableFilterFieldActive = (field: TableFilterField, state: TableFilterState): boolean =>
  !isEmptyFilterValue(readTableFilterField(field, state)) || activeOperator(field, state) !== undefined;

/** Copy the value (and the column operator) of one filter from `source` into `target`, in place. */
export function copyTableFilterField(
  field: TableFilterField,
  target: TableFilterState,
  source: TableFilterState,
): void {
  if (field.kind === 'search') {
    target.search.filters[field.field] = source.search.filters[field.field];
    return;
  }
  target.columnFilter[field.field] = source.columnFilter[field.field];
  const operator = source.columnOperator[field.field];
  if (operator) target.columnOperator[field.field] = operator;
  else delete target.columnOperator[field.field];
}

const safely = (callback: () => void) => {
  try {
    callback();
  } catch (error) {
    // A failing application callback must not stop the other callbacks or the filter.
    console.error(error);
  }
};

/**
 * Callbacks of the filters that changed between `previous` and `next`: `onChange(value)` of a search field
 * (not `custom`), then `filter.operatorChange(column, operator)` and the column's `filter.onChange`.
 */
export function runTableFilterCallbacks(args: {
  fields: readonly TableFilterField[];
  previous: TableFilterState;
  next: TableFilterState;
  operatorChange?: (column?: SdTableColumnNormal, operator?: Operator) => void;
  dates?: FilterDates;
}): void {
  const { previous, next, dates } = args;
  const entries = args.fields.map((field) => ({
    field,
    changed: !sameFilterValue(readTableFilterField(field, previous), readTableFilterField(field, next), {
      type: field.type,
      dates,
    }),
    operatorChanged:
      field.kind === 'column' && next.columnOperator[field.field] !== previous.columnOperator[field.field],
  }));
  for (const { field, changed, operatorChanged } of entries) {
    if (field.kind === 'search') {
      if (changed && field.item.type !== 'custom')
        safely(() => field.item.onChange?.(readTableFilterField(field, next)));
      continue;
    }
    const column = field.column;
    const operator = next.columnOperator[field.field];
    if (operatorChanged && operator) safely(() => args.operatorChange?.(column, operator));
    if (changed)
      safely(() =>
        column.filter?.onChange?.(readTableFilterField(field, next), column, { ...next.columnFilter }),
      );
  }
}

// ---------------------------------------------------------------------------
// Saved filters of the table
// ---------------------------------------------------------------------------

export const tableSavedFiltersStorageKey = (key: string): string => `sd-table:savedFilters:${key}`;

export interface TableSavedFilter {
  id: string;
  name: string;
  /** JSON of `{ q: { t, f }, c, o }`, the same shape as the Angular URL state. */
  value: string;
}

export const isTableSavedFilter = (record: Record<string, unknown>): boolean =>
  typeof record['value'] === 'string';

export interface TableSavedFilterScope {
  fields: readonly TableFilterField[];
  /** The table has a keyword. */
  term: boolean;
}

const isOperatorChosen = (field: TableFilterField) =>
  field.kind === 'column' && !!field.column.filter?.operator?.enable;

// The value format of the Angular URL state (table-query-params.util.ts at 085d4788d).
const isPlainRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date);
const isPrimitive = (value: unknown): boolean =>
  value === null || value instanceof Date || ['string', 'number', 'boolean'].includes(typeof value);

/** Empty → null, Date → ISO, object keys sorted, `undefined` dropped. */
export function canonicalFilterValue(value: unknown): unknown {
  if (value === undefined || value === null || value === '') return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toJSON();
  if (Array.isArray(value)) return value.length ? value.map((item) => canonicalFilterValue(item)) : null;
  if (isPlainRecord(value)) {
    const entries = Object.keys(value)
      .sort()
      .map((key) => [key, canonicalFilterValue(value[key])] as const);
    if (('from' in value || 'to' in value) && entries.every(([, item]) => item === null)) return null;
    return Object.fromEntries(entries);
  }
  return value;
}
/** A value the record can hold: a primitive, a list of primitives, or a `{ from, to }` range of primitives. */
export function isRecordFilterValue(value: unknown): boolean {
  if (isPrimitive(value)) return true;
  if (Array.isArray(value)) return value.every(isPrimitive);
  if (isPlainRecord(value)) {
    const keys = Object.keys(value);
    return (
      keys.length > 0 && keys.every((key) => (key === 'from' || key === 'to') && isPrimitive(value[key]))
    );
  }
  return false;
}

/** An empty field writes `null`; a value that cannot be read back (an odd object of a custom filter) is left out. */
function encodeValues(values: Record<string, unknown>, fields: readonly TableFilterField[]) {
  const encoded: Record<string, unknown> = {};
  for (const { field } of fields) {
    try {
      const value = canonicalFilterValue(values[field]);
      if (isRecordFilterValue(value)) encoded[field] = value;
    } catch {
      // A cyclic custom value (a tree node with `parent`) cannot be written; the other fields still are.
    }
  }
  return encoded;
}

const ownFields = (scope: TableSavedFilterScope) => {
  const own = scope.fields.filter((field) => !field.appOwned);
  return {
    search: own.filter((field) => field.kind === 'search'),
    columns: own.filter((field) => field.kind === 'column'),
  };
};

/** Every field the user can change, also those at their default: a later default does not change a saved filter. */
export function serializeTableSavedFilter(state: TableFilterState, scope: TableSavedFilterScope): string {
  const { search, columns } = ownFields(scope);
  return JSON.stringify({
    ...(scope.term || search.length
      ? {
          q: {
            ...(scope.term ? { t: state.search.term.trim() } : {}),
            f: encodeValues(state.search.filters, search),
          },
        }
      : {}),
    c: encodeValues(state.columnFilter, columns),
    o: encodeValues(state.columnOperator, columns.filter(isOperatorChosen)),
  });
}

const section = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
const isRange = (value: unknown) =>
  !!value && typeof value === 'object' && ('from' in value || 'to' in value);

/**
 * The filter values after picking a saved filter; `undefined` when `raw` is not one. Fields the user can change
 * follow the record, missing ones return to their default; a required field the record leaves empty, and
 * everything the application holds, stay as in `current`.
 */
export function readTableSavedFilter(
  raw: string,
  scope: TableSavedFilterScope,
  values: { defaults: TableFilterState; current: TableFilterState },
): TableFilterState | undefined {
  let record: Record<string, unknown>;
  try {
    const parsed = JSON.parse(raw, reviveDate) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return undefined;
    record = parsed as Record<string, unknown>;
  } catch {
    return undefined;
  }
  const { defaults, current } = values;
  const { search, columns } = ownFields(scope);
  const query = section(record['q']);
  const saved = section(query['f']);
  const savedColumns = section(record['c']);
  const savedOperators = section(record['o']);
  const next = copyTableFilterState(current);
  if (scope.term) next.search.term = typeof query['t'] === 'string' ? query['t'] : '';
  for (const field of search) {
    const value = Object.prototype.hasOwnProperty.call(saved, field.field)
      ? saved[field.field]
      : defaults.search.filters[field.field];
    // An empty required field would stop the table from reading: keep the current value.
    if (field.required && isEmptyFilterValue(value)) continue;
    next.search.filters[field.field] =
      value === null && isRange(defaults.search.filters[field.field]) ? { from: null, to: null } : value;
  }
  for (const field of columns) {
    if (field.kind !== 'column') continue;
    const has = Object.prototype.hasOwnProperty.call(savedColumns, field.field);
    next.columnFilter[field.field] = has ? savedColumns[field.field] : defaults.columnFilter[field.field];
    if (!isOperatorChosen(field)) continue;
    const operator = savedOperators[field.field];
    const list = field.column.filter?.operator?.list;
    const allowed = typeof operator === 'string' && (!list?.length || list.includes(operator as Operator));
    if (typeof operator === 'string' && !allowed) {
      // A column that no longer offers the saved operator drops the value: another operator changes its meaning.
      next.columnFilter[field.field] = defaults.columnFilter[field.field];
      const fallback = defaults.columnOperator[field.field];
      if (fallback) next.columnOperator[field.field] = fallback;
      else delete next.columnOperator[field.field];
    } else if (allowed) next.columnOperator[field.field] = operator as Operator;
    else {
      const fallback = defaults.columnOperator[field.field];
      if (fallback) next.columnOperator[field.field] = fallback;
      else delete next.columnOperator[field.field];
    }
  }
  return next;
}
