// Adapted from SDCoreJS Angular v19 at 085d4788d (components/query-bar/src/query-bar.model.ts,
// query-bar-filter.ts), MIT.
import { Utilities } from '@sdcorejs/utils/fns';
import type { Filter, NestedKeyOf, Operator } from '@sdcorejs/utils/models';
import type { SdSearch } from '../../../forms/models/index.js';

export type SdQueryFieldType =
  'string' | 'number' | 'boolean' | 'date' | 'datetime' | 'values' | 'lazy-values';

interface SdQueryFieldBase<T = unknown> {
  /** Dot path, the `field` of the emitted filter. */
  key: NestedKeyOf<T> | (string & {});
  label: string;
  /** Icon name shown in the field list. Falls back to the icon of the type. */
  icon?: string;
  /**
   * Operator choice in the chip editor: `true` offers every operator of the type, an array offers that list,
   * omitted or `false` keeps one operator.
   */
  operators?: boolean | Operator[];
  /** Operator of a new chip. Falls back to the default of the type. */
  defaultOperator?: Operator;
  /** Shown but read-only. */
  disabled?: boolean;
  /** Always on the bar: no remove button and not in the field list. An empty pinned chip filters nothing. */
  pinned?: boolean;
  /** Needs a value: an empty chip is invalid and Search is disabled. NULL / NOT_NULL are not offered. */
  required?: boolean;
  /** Heading in the field list. One group shows no heading. */
  group?: string;
}
export interface SdQueryFieldString<T = unknown> extends SdQueryFieldBase<T> {
  type: 'string';
}
export interface SdQueryFieldNumber<T = unknown> extends SdQueryFieldBase<T> {
  type: 'number';
  min?: number;
  max?: number;
  step?: number;
}
export interface SdQueryFieldBoolean<T = unknown> extends SdQueryFieldBase<T> {
  type: 'boolean';
  trueLabel?: string;
  falseLabel?: string;
}
export interface SdQueryFieldDate<T = unknown> extends SdQueryFieldBase<T> {
  type: 'date' | 'datetime';
  min?: Date | string;
  max?: Date | string;
}
/** Known options: an array, or a loader called once. */
export interface SdQueryFieldValues<
  T = unknown,
  K extends object = Record<string, unknown>,
> extends SdQueryFieldBase<T> {
  type: 'values';
  option: {
    items: readonly K[] | (() => Promise<K[]>);
    valueField: NestedKeyOf<K> | (string & {});
    displayField: NestedKeyOf<K> | (string & {});
  };
}
/** Searchable server options. */
export interface SdQueryFieldLazyValues<
  T = unknown,
  K extends object = Record<string, unknown>,
> extends SdQueryFieldBase<T> {
  type: 'lazy-values';
  option: {
    search: SdSearch<K>;
    valueField: NestedKeyOf<K> | (string & {});
    displayField: NestedKeyOf<K> | (string & {});
    /** Items of restored values (cache, link). Without it the bar asks `search` with `type: 'VALUE'`. */
    views?: (values: unknown[]) => Promise<K[]>;
  };
}
export type SdQueryField<T = unknown> =
  | SdQueryFieldString<T>
  | SdQueryFieldNumber<T>
  | SdQueryFieldBoolean<T>
  | SdQueryFieldDate<T>
  | SdQueryFieldValues<T>
  | SdQueryFieldLazyValues<T>;

export type SdQueryLogic = 'AND' | 'OR';
export interface SdQuery<T = unknown> {
  filters: Filter<T>[];
  /** Connector between filters. @defaultValue 'AND' */
  logic?: SdQueryLogic;
  /** The keyword, with `showSearch`. */
  search?: string;
}

export interface SdQueryBarOption<T = unknown> {
  /** Prefix of `data-autoid` on inner controls. */
  autoId?: string;
  fields: SdQueryField<T>[];
  /** Chips at the start. */
  filters?: Filter<T>[];
  logic?: SdQueryLogic;
  search?: string;
  /** `'popover'` edits a chip in a popover; `'inline'` edits text and numbers on the chip. @defaultValue 'popover' */
  mode?: 'popover' | 'inline';
  density?: 'compact' | 'comfortable';
  /** The text typed can become a keyword chip. */
  showSearch?: boolean;
  showSavedFilters?: boolean;
  /** Saved filters live in this browser under `sd-query-bar:savedFilters:<key>`. */
  savedFiltersKey?: string;
  showLogicToggle?: boolean;
  /** @defaultValue true */
  showClearAll?: boolean;
  /** Operator on the chip face. `'auto'` shows it when the field offers more than one. @defaultValue 'auto' */
  showOperatorOnChip?: boolean | 'auto';
  /** Every change of the chips, the logic or the keyword. */
  onQueryChange?: (query: SdQuery<T>) => void;
  /** The query to read data with. */
  onApply?: (query: SdQuery<T>) => void;
  /** `'search'` waits for Search or Enter. `'commit'` applies every finished edit. @defaultValue 'search' */
  applyOn?: 'search' | 'commit';
  /** `'flush'` drops the border, radius and background to sit inside a host card. */
  appearance?: 'default' | 'flush';
  /** Replaces the built-in Clear. */
  onClearAll?: () => void;
  /** Nothing to clear: hides ✕ or disables the menu item. */
  clearDisabled?: boolean;
  searchPlaceholder?: string;
  /** Id of the element that explains missing required values. */
  invalidHintId?: string;
}

/** A saved query, under `savedFiltersKey`. */
export interface SdSavedFilter<T = unknown> {
  id: string;
  name: string;
  query: SdQuery<T>;
}

export const SD_QUERY_OPERATORS_BY_TYPE: Readonly<Record<SdQueryFieldType, Operator[]>> = {
  string: ['CONTAIN', 'EQUAL', 'NOT_EQUAL', 'START_WITH', 'END_WITH', 'NULL', 'NOT_NULL'],
  number: ['EQUAL', 'NOT_EQUAL', 'GREATER_THAN', 'GREATER_OR_EQUAL', 'LESS_THAN', 'LESS_OR_EQUAL', 'BETWEEN'],
  boolean: ['EQUAL'],
  date: ['EQUAL', 'BETWEEN', 'GREATER_THAN', 'LESS_THAN'],
  datetime: ['EQUAL', 'BETWEEN', 'GREATER_THAN', 'LESS_THAN'],
  values: ['IN', 'NOT_IN', 'NULL', 'NOT_NULL'],
  'lazy-values': ['IN', 'NOT_IN', 'NULL', 'NOT_NULL'],
};
export const SD_QUERY_DEFAULT_OPERATOR_BY_TYPE: Readonly<Record<SdQueryFieldType, Operator>> = {
  string: 'CONTAIN',
  number: 'EQUAL',
  boolean: 'EQUAL',
  date: 'BETWEEN',
  datetime: 'BETWEEN',
  values: 'IN',
  'lazy-values': 'IN',
};
/** Material icon names of the types, kept from Angular for parity. */
export const SD_QUERY_TYPE_ICON: Readonly<Record<SdQueryFieldType, string>> = {
  string: 'text_fields',
  number: 'tag',
  boolean: 'toggle_on',
  date: 'event',
  datetime: 'schedule',
  values: 'format_list_bulleted',
  'lazy-values': 'list',
};
export const SD_QUERY_NO_DATA_OPERATORS: readonly Operator[] = ['NULL', 'NOT_NULL'];
export const SD_QUERY_MULTI_OPERATORS: readonly Operator[] = ['IN', 'NOT_IN'];

export const sdQueryFieldIcon = (field: SdQueryField): string =>
  field.icon ?? SD_QUERY_TYPE_ICON[field.type] ?? 'tune';

export const sdQueryDefaultOperator = (field: SdQueryField): Operator =>
  field.defaultOperator ?? SD_QUERY_DEFAULT_OPERATOR_BY_TYPE[field.type];

/** Operators of the chip editor. A required field drops NULL / NOT_NULL. */
export function sdQueryAllowedOperators(field: SdQueryField): Operator[] {
  const base =
    field.operators === true
      ? SD_QUERY_OPERATORS_BY_TYPE[field.type]
      : Array.isArray(field.operators) && field.operators.length
        ? field.operators
        : [sdQueryDefaultOperator(field)];
  return field.required ? base.filter((op) => !SD_QUERY_NO_DATA_OPERATORS.includes(op)) : [...base];
}

export const sdQueryShowOperatorSelector = (field: SdQueryField): boolean =>
  sdQueryAllowedOperators(field).length > 1;

const hasValue = (value: unknown) => value !== null && value !== undefined && value !== '';

/** A chip filters: a value, a BETWEEN end, or NULL / NOT_NULL. */
export function sdQueryFilterActive(filter: Filter): boolean {
  if (SD_QUERY_NO_DATA_OPERATORS.includes(filter.operator as Operator)) return true;
  const data = (filter as { data?: unknown }).data;
  if (!hasValue(data)) return false;
  if (Array.isArray(data)) return data.length > 0;
  if (filter.operator === 'BETWEEN' && typeof data === 'object') {
    const range = data as { from?: unknown; to?: unknown };
    return hasValue(range.from) || hasValue(range.to);
  }
  return true;
}

function conditionText(filter: Filter): string {
  const operator = filter.operator as Operator;
  if (SD_QUERY_NO_DATA_OPERATORS.includes(operator)) return operator;
  let data = (filter as { data?: unknown }).data;
  if (operator === 'BETWEEN' && data && typeof data === 'object' && !Array.isArray(data)) {
    const { from, to } = data as { from?: unknown; to?: unknown };
    data = { from: hasValue(from) ? from : null, to: hasValue(to) ? to : null };
  }
  try {
    const text =
      SD_QUERY_MULTI_OPERATORS.includes(operator) && Array.isArray(data)
        ? data
            .map((item) => Utilities.canonicalStringify(item))
            .sort()
            .join()
        : Utilities.canonicalStringify(data);
    return `${operator} ${text}`;
  } catch {
    return operator;
  }
}

/** What a query asks for, part by part. Empty chips, chip order and a single filter's logic do not count. */
export function sdQueryParts(query: SdQuery): ReadonlyMap<string, string> {
  const parts = new Map<string, string>();
  const active = query.filters.filter(sdQueryFilterActive);
  for (const filter of active) {
    const part = `field:${'field' in filter ? String(filter.field) : ''}`;
    parts.set(part, `${parts.get(part) ?? ''}${conditionText(filter)};`);
  }
  if (active.length > 1 && query.logic === 'OR') parts.set('logic', query.logic);
  const search = query.search?.trim();
  if (search) parts.set('search', search);
  return parts;
}

export const sdSameQueryParts = (a: ReadonlyMap<string, string>, b: ReadonlyMap<string, string>): boolean =>
  a.size === b.size && [...a].every(([part, text]) => b.get(part) === text);
