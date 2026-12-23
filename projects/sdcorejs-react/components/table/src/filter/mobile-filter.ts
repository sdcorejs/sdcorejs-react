// Adapted from SDCoreJS Angular v19 at 085d4788d (services/table-filter/table-mobile-filter.util.ts), MIT.
import type { Operator } from '@sdcorejs/utils/models';
import type { SdQueryField } from '../../../query-bar/src/query-bar.model.js';
import {
  copyTableFilterState,
  isTableFilterFieldActive,
  type TableFilterField,
  type TableFilterState,
} from './filter-fields.js';
import {
  tableActiveQueryKeys,
  tableShownQueryFields,
  type TableQueryContext,
  type TableQuerySource,
} from './filter-query.js';

/** One filter on a phone: a row of the filter sheet, and a chip when its value has a text. */
export interface MobileFilterItem {
  key: string;
  label: string;
  field: TableFilterField;
  source?: TableQuerySource;
  query?: SdQueryField;
  /** The application holds the value. */
  disabled: boolean;
}

/** The filters of a phone: the fields of the search, then the columns in the order on screen. */
export function mobileFilterItems(
  fields: readonly TableFilterField[],
  context: TableQueryContext,
  state: TableFilterState,
  shown: readonly { field: string }[],
  /** The filters above the chips already. */
  onRow: readonly { key: string }[] = [],
): MobileFilterItem[] {
  const order = new Map(shown.map(({ field }, index) => [field, index]));
  const rank = ({ kind, field }: TableFilterField) =>
    kind === 'search' ? -1 : (order.get(field) ?? order.size);
  const visible = new Map(tableShownQueryFields(context, state).map((field) => [String(field.key), field]));
  return [...fields]
    .sort((a, b) => rank(a) - rank(b))
    .flatMap((field): MobileFilterItem[] => {
      const { key, title: label, appOwned: disabled } = field;
      if (onRow.some((other) => other.key === key)) return [];
      const item = { key, label, field, disabled };
      const source = context.sources.get(key);
      if (source) return visible.has(key) ? [{ ...item, source, query: visible.get(key) }] : [];
      if (disabled) return [];
      if (field.kind === 'search') return field.item.type === 'custom' && !field.item.filterDef ? [] : [item];
      // The column is off, or a field of the search covers it: it shows only to take its value away.
      const covered = !order.has(field.field) || context.sources.has('search:' + field.field);
      return covered && !isTableFilterFieldActive(field, state) ? [] : [item];
    });
}

export const isMobileFilterActive = (
  { disabled, source, key, field }: MobileFilterItem,
  state: TableFilterState,
  context: TableQueryContext,
) =>
  !disabled &&
  (source ? tableActiveQueryKeys(state, context).has(key) : isTableFilterFieldActive(field, state));
export const isMobileFilterClearable = ({ disabled, field }: MobileFilterItem) =>
  !disabled && !field.required;

const noData: readonly (Operator | undefined)[] = ['NULL', 'NOT_NULL'];
/** The filter without a value. "Has no value" is an operator, so the first operator returns with it. */
export function clearMobileFilter(
  { field, source, disabled }: MobileFilterItem,
  state: TableFilterState,
): TableFilterState {
  const next = copyTableFilterState(state);
  if (disabled) return next;
  const shape = source?.shape;
  const empty =
    shape === 'range' ? { from: null, to: null } : shape === 'multi' ? [] : source ? null : undefined;
  if (field.kind === 'search') {
    next.search.filters[field.field] = empty;
    return next;
  }
  next.columnFilter[field.field] = empty;
  if (noData.includes(next.columnOperator[field.field])) {
    const first = field.column.filter?.operator?.default;
    if (first) next.columnOperator[field.field] = first;
    else delete next.columnOperator[field.field];
  }
  return next;
}
