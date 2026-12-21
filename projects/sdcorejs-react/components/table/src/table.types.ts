import type { ReactNode, Ref } from 'react';
import type { Color, NestedKeyOf, Operator, Order, PagingReq } from '@sdcorejs/utils/models';
import type { SdSearch } from '../../../forms/models/index.js';
import type {
  SdTableFilterDefContext,
  SdTableOptionFilter,
  SdTableSearchValue,
} from './filter/filter.types.js';
import type { SdBadgeData } from '../../badge/index.js';
import type { SdButtonType } from '../../button/index.js';
import type { SdReadState } from '../../../utilities/read-state/index.js';

export type { SdReadOperation, SdReadState, SdReadStatus } from '../../../utilities/read-state/index.js';

/** A column or search filter value: text, number, boolean, date, a selection, or a `{ from, to }` range. */
export type SdTableFilterValue = unknown;
/** Any SD operator. Only string and number columns choose one; other types send a fixed operator. */
export type SdTableColumnOperator = Operator;
export type SdTableColumnTransformFunc<T = unknown> = (
  value: unknown,
  rowData: T,
  args?: { isExport?: boolean },
) => string | Promise<string>;

export interface SdTableColumnFilter<T = unknown> {
  disabled?: boolean;
  default?: SdTableFilterValue;
  operator?: {
    default?: Operator;
    /** Offer a choice of operator. String and number columns have built-in lists. */
    enable?: boolean;
    /** The choice, in this order. */
    list?: Operator[];
  };
  /** The committed value changed: a pick, Enter or leaving a text field. */
  onChange?: (
    value: SdTableFilterValue,
    column?: SdTableColumn<T>,
    columnFilter?: Record<string, unknown>,
  ) => void;
  /** Renders the column filter instead of the built-in control. Replaces Angular's filterDef template. */
  filterDef?: (context: SdTableFilterDefContext) => ReactNode;
  /** `split-number` for number columns; `daterange` (default), `date` or `split-date` for date, datetime and time. */
  type?: 'split-number' | 'daterange' | 'date' | 'split-date';
}

/** Items of a `values` column: an array or a loader called once. */
export interface SdTableColumnValuesOption<K extends object = Record<string, unknown>> {
  items: readonly K[] | (() => Promise<K[]>);
  valueField: NestedKeyOf<K> | (string & {});
  displayField: NestedKeyOf<K> | (string & {});
  selection?: 'MULTIPLE';
}
/** A searchable `lazy-values` column. `views` names the values shown in cells. */
export interface SdTableColumnLazyValuesOption<K extends object = Record<string, unknown>> {
  items: SdSearch<K>;
  valueField: NestedKeyOf<K> | (string & {});
  displayField: NestedKeyOf<K> | (string & {});
  views?: (values: unknown[]) => Promise<K[]>;
  selection?: 'MULTIPLE';
}

/** Slot callbacks replace Angular title and cell TemplateRefs. */
export type SdTableColumn<T = unknown> = {
  field: NestedKeyOf<T>;
  title: string | { title: string; templateRef?: (context: { column: SdTableColumn<T> }) => ReactNode };
  cell?: { templateRef?: (context: { item: T; column: SdTableColumn<T>; autoId: string }) => ReactNode };
  width?: string;
  hidden?: boolean;
  invisible?: boolean;
  fixed?: boolean;
  /** Numbers default to the right, other types to the left. The header follows its cells. */
  align?: 'left' | 'right';
  sortable?: boolean;
  transform?: SdTableColumnTransformFunc<T>;
  tooltip?: (value: unknown, rowData: T) => string;
  click?: (value: unknown, rowData: T) => void;
  filter?: SdTableColumnFilter<T>;
} & (
  | { type: 'string' | 'number' }
  | { type: 'boolean'; option?: { displayOnTrue?: string; displayOnFalse?: string } }
  | { type: 'date' | 'datetime' | 'time' }
  | { type: 'values'; option: SdTableColumnValuesOption }
  | { type: 'lazy-values'; option: SdTableColumnLazyValuesOption }
);
export type SdTableColumnNormal<T = unknown> = SdTableColumn<T>;
export interface SdTableOptionPaginate {
  pageSize?: number;
  pages?: number[];
  hidePageSize?: boolean;
  showFirstLastButtons?: boolean;
  hidden?: boolean;
  /** Server only. Unknown totals require a hasMore result. */
  total?: 'known' | 'unknown';
}
export interface SdTableOptionSort {
  enable?: boolean;
}
/** A command for all selected rows. */
export interface SdTableAction<T = unknown> {
  title: string;
  /** Icon name or node, as in SdButton. */
  icon?: ReactNode;
  tooltip?: string;
  /** Defaults to primary. */
  color?: Color;
  /** Defaults to text. */
  type?: SdButtonType;
  hidden?: boolean;
  click: (selectedItems: T[]) => void;
}
export interface SdTableOptionSelector<T = unknown> {
  visible?: boolean;
  single?: boolean;
  disabled?: (rowData?: T, selectedItems?: T[]) => boolean;
  defaultSelected?: (rowData: T) => boolean;
  preserveSelection?: boolean;
  /** Commands shown above the rows while something is selected. */
  actions?: SdTableAction<T>[];
  /** Replaces the selected count beside the actions. Setting it also shows the bar without actions. */
  message?: string | ((selectedItems: T[]) => string);
  onSelect?: (rowData?: T, selectedItems?: T[]) => void;
  onSelectAll?: (selectedItems: T[]) => void;
}
export interface SdTableCommandNormal<T = unknown> {
  title: string | ((row: T) => string);
  disabled?: boolean | ((row: T) => boolean);
  hidden?: boolean | ((row: T) => boolean);
  click: (row: T) => void;
}
export type SdTableCommand<T = unknown> = SdTableCommandNormal<T>;
export interface SdTableCommandOption<T = unknown> {
  align?: 'left' | 'right';
  commands?: SdTableCommand<T>[];
}

/** Zero-based SD filter snapshot of the applied values. Fields without a value can be omitted. */
export interface SdTableFilterRequest<T = unknown> {
  /** The applied keyword and fields of `filter.search`; absent without `filter.search`. */
  search?: SdTableSearchValue;
  columnOperator: Partial<Record<NestedKeyOf<T>, Operator>>;
  rawColumnFilter: Partial<Record<NestedKeyOf<T>, SdTableFilterValue>>;
  pageNumber: number;
  pageSize: number;
  orderBy?: NestedKeyOf<T> | '';
  orderDirection?: Order<T>['direction'];
  visibledColumns?: SdTableColumn<T>[];
}
export interface SdTableServerTotalResult<T = unknown> {
  items: T[];
  total: number;
}
export interface SdTableServerHasMoreResult<T = unknown> {
  items: T[];
  hasMore: boolean;
}
/** A column value, or fixed text shown as is. */
export type SdTableMobileText<T> = NestedKeyOf<T> | { text: string };
export interface SdTableMobileCardData<T> {
  title: SdTableMobileText<T>;
  subtitle?: SdTableMobileText<T>;
  badge?: NestedKeyOf<T> | SdBadgeData;
  /** The value that matters most, beside the title. */
  highlight?: NestedKeyOf<T>;
  /** Further values, each with its column title. */
  fields?: NestedKeyOf<T>[];
}
export interface SdTableMobileDataContext {
  /** Zero-based position on the current page. */
  index: number;
  selected: boolean;
}
export interface SdTableOptionMobile<T = unknown> {
  /** Names the row in the labels of its checkbox and command menu. */
  rowLabel?: (row: T) => string;
  /**
   * Shows rows as cards on a phone. Supply slots through `data`, or render the whole card body.
   * Without it, the phone keeps the table and scrolls it sideways.
   */
  template?:
    | { layout?: 'card'; data: (row: T, context: SdTableMobileDataContext) => SdTableMobileCardData<T> }
    | ((row: T, context: SdTableMobileDataContext) => ReactNode)
    | false;
}
interface TableBase<T> {
  rowKey?: NestedKeyOf<T>;
  columns: SdTableColumn<T>[];
  sort?: SdTableOptionSort;
  paginate?: SdTableOptionPaginate;
  filter?: SdTableOptionFilter<T>;
  selector?: SdTableOptionSelector<T>;
  commands?: SdTableCommand<T>[];
  command?: SdTableCommandOption<T>;
  mobile?: SdTableOptionMobile<T>;
}
/** Use a stable option and rowKey across page changes. */
export type SdTableOption<T = unknown> = TableBase<T> &
  (
    | { type: 'local'; items: () => T[] | Promise<T[]> }
    | {
        type: 'server';
        items: (
          filterRequest: SdTableFilterRequest<T>,
          pagingReq: PagingReq<T>,
        ) => Promise<SdTableServerTotalResult<T> | SdTableServerHasMoreResult<T>>;
        /** Runs before each server read. `searchValid` is false while a required field is empty: the read is skipped. */
        onFilter?: (request: SdTableFilterRequest<T>, args: { searchValid: boolean }) => void;
      }
  );
export interface SdTableRef<T = unknown> {
  readonly dataItems: T[];
  readonly selectedItems: T[];
  readonly readState: SdReadState;
  getFilterRequest: () => SdTableFilterRequest<T>;
  retryRead: () => void;
  reload: () => void;
  reloadFirstPage: () => void;
  /** Every filter back to its default, required fields included. Reads once. */
  clearFilter: () => void;
  /**
   * Replace filter values and read once. `columnFilter` replaces every column filter; `search` replaces the term and the
   * values of `filter.search` that are passed.
   */
  setFilter: (value?: {
    columnFilter?: Record<string, unknown>;
    search?: Partial<SdTableSearchValue>;
  }) => void;
}
export interface SdTableProps<T extends object> {
  option: SdTableOption<T>;
  autoId?: string | null;
  hideReadError?: boolean;
  onReadStateChange?: (state: SdReadState) => void;
  ref?: Ref<SdTableRef<T>>;
}
