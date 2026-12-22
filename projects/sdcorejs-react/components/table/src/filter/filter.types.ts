// Adapted from SDCoreJS Angular v19 at 085d4788d (services/table-filter/table-search.model.ts,
// table-filter.model.ts), MIT. Signals become plain values: see sd-table.md, Filter differences.
import type { ReactNode } from 'react';
import type { Operator } from '@sdcorejs/utils/models';
import type { SdSearch } from '../../../../forms/models/index.js';
import type { SdTableColumnNormal } from '../table.types.js';

/** The value of a `values` or `lazy-values` field. */
export type SdTableSearchSelection = string | number | boolean | (string | number)[];

/** What a `custom` field or a custom column filter receives to render its control. */
export interface SdTableFilterDefContext<V = unknown> {
  /** The value being edited, not necessarily applied yet. */
  value: V;
  /** Store a new value. With `applyOn: 'commit'` it applies at once, like picking a value. */
  setValue: (value: V) => void;
  /** Automation key of this field, for the control inside. */
  autoId: string;
}

interface BaseSearchFilter<TData, TValue> {
  /** Key of `filterReq.search.filters` and field of the generated `pagingReq.filters`. */
  field: string;
  title: string;
  /** The value at the start and after "Clear filters". */
  default?: TValue | null;
  /** Without a value the table does not read. The field always shows, `invisible` included; only `hidden` hides it. */
  required?: boolean;
  /** Search bar only: hidden at first. The query bar lists every field. */
  invisible?: boolean;
  /**
   * The field is gone and users cannot bring it back. Its value still filters, and `required` still applies.
   * Clear filters and saved filters leave it alone.
   */
  hidden?: boolean;
  /** Shown but read-only. Clear filters and saved filters leave it alone. */
  disabled?: boolean;
  /** Replaces the operator of the type, for example `'EQUAL'` for an exact match. */
  defaultOperator?: Operator;
  /** Anything the application wants to keep with the field. */
  data?: TData;
  /** The user changed the value, without waiting for Search. Not called for values set by the application. */
  onChange?: (value: unknown) => void;
}

export interface SdTableSearchFilterString<TData = unknown> extends BaseSearchFilter<TData, string> {
  type: 'string';
}
export interface SdTableSearchFilterNumber<TData = unknown> extends BaseSearchFilter<TData, number> {
  type: 'number';
}
export interface SdTableSearchFilterBoolean<TData = unknown> extends BaseSearchFilter<TData, boolean> {
  type: 'boolean';
  option?: { displayOnTrue?: string; displayOnFalse?: string };
}
/** Needs `defaultOperator` `'GREATER_OR_EQUAL'` or `'LESS_OR_EQUAL'`; without it the field sends nothing. */
export interface SdTableSearchFilterDate<TData = unknown> extends BaseSearchFilter<TData, Date | string> {
  type: 'date' | 'datetime';
  minDate?: string | number | Date;
  maxDate?: string | number | Date;
}
export interface SdTableSearchFilterDateRange<TData = unknown> extends BaseSearchFilter<
  TData,
  { from?: Date | string | null; to?: Date | string | null }
> {
  type: 'daterange';
  minDate?: string | number | Date;
  maxDate?: string | number | Date;
}
export interface SdTableSearchFilterValues<TData = unknown> extends BaseSearchFilter<
  TData,
  SdTableSearchSelection
> {
  type: 'values';
  option: {
    valueField: string;
    displayField: string;
    items: readonly object[] | (() => Promise<object[]>);
    selection?: 'MULTIPLE';
  };
}
export interface SdTableSearchFilterLazyValues<TData = unknown> extends BaseSearchFilter<
  TData,
  SdTableSearchSelection
> {
  type: 'lazy-values';
  option: { valueField: string; displayField: string; items: SdSearch<object>; selection?: 'MULTIPLE' };
}
/** A field the application renders. The query bar does not offer it and local tables do not filter by it. */
export interface SdTableSearchFilterCustom<TData = unknown> extends BaseSearchFilter<TData, unknown> {
  type: 'custom';
  filterDef?: (context: SdTableFilterDefContext) => ReactNode;
}

/** One field of `filter.search.filters`. */
export type SdTableSearchFilter<TData = unknown> =
  | SdTableSearchFilterString<TData>
  | SdTableSearchFilterNumber<TData>
  | SdTableSearchFilterBoolean<TData>
  | SdTableSearchFilterDate<TData>
  | SdTableSearchFilterDateRange<TData>
  | SdTableSearchFilterValues<TData>
  | SdTableSearchFilterLazyValues<TData>
  | SdTableSearchFilterCustom<TData>;

/** The keyword and the fields above the table, for both filter forms. */
export interface SdTableOptionSearch {
  /** Fields that contain the keyword, joined with `equalFields` by OR. They need not be columns. */
  containFields?: string[];
  /** Fields equal to the keyword. */
  equalFields?: string[];
  placeholder?: string;
  /** The fields, joined with AND. */
  filters?: SdTableSearchFilter[];
  /** No keyword, only the fields. */
  hideTerm?: boolean;
}

/** The keyword and the values of `filter.search`, by field. */
export interface SdTableSearchValue {
  term: string;
  filters: Record<string, unknown>;
}

/** Options of `filter.mode: 'query-bar'`. */
export interface SdTableOptionFilterQueryBar {
  /** `'inline'` edits a chip on the bar, `'popover'` in a popover. @defaultValue 'inline' */
  editor?: 'popover' | 'inline';
  /** Fields of `search.filters` or `columns` with a chip from the start. Required fields always have one. */
  pinned?: string[];
  /** Fields not offered as conditions. */
  exclude?: string[];
}

export interface SdTableOptionFilter<T = unknown> {
  /** Keeps the filter form and the shown fields the user chose in this browser, for every table with the same key. */
  key?: string;
  /** With `key`: also keeps the filter values, and opens the table with them. */
  cacheable?: boolean;
  /** The keyword and the fields above the table. */
  search?: SdTableOptionSearch;
  /** No filter UI at all. */
  disabled?: boolean;
  /** Search bar only: hides the filters under the column titles. `'auto'` hides them on 10 rows or fewer. */
  hideInlineFilter?: boolean | 'auto';
  /** The user changed the operator of a column. */
  operatorChange?: (column?: SdTableColumnNormal<T>, operator?: Operator) => void;
  /**
   * When values start to filter, for the fields, the keyword and the column filters.
   * `'commit'` filters on a pick or Enter. `'search'` waits for Search. Phone cards always commit.
   * @defaultValue 'commit'
   */
  applyOn?: 'commit' | 'search';
  /** Saved filters in this browser under `sd-table:savedFilters:<key>`. Desktop only. */
  savedFilters?: { key: string };
  /** The user pressed "Clear filters", after every filter is back to its default. */
  onClearFilter?: () => void;
  /** @defaultValue 'search-bar' */
  mode?: 'search-bar' | 'query-bar';
  /**
   * Users pick the filter form in the table setup. Their choice wins over `mode`. `false` always uses `mode`.
   * @defaultValue true
   */
  modeSelectable?: boolean;
  /** Only with `mode: 'query-bar'`. */
  queryBar?: SdTableOptionFilterQueryBar;
}
