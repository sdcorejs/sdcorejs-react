import type { ReactNode, Ref } from 'react';
import type { Color, NestedKeyOf, Operator, Order, PagingReq } from '@sdcorejs/utils/models';
import type { SdSearch } from '../../../forms/models/index.js';
import type { FieldFlag } from '../../../forms/models/src/field-flag.js';
import type {
  SdTableFilterDefContext,
  SdTableOptionFilter,
  SdTableSearchValue,
} from './filter/filter.types.js';
import type { SdBadgeData } from '../../badge/index.js';
import type { SdButtonProps, SdButtonType } from '../../button/index.js';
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
    column?: SdTableColumnNormal<T>,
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
export type SdTableColumnTitle<T = unknown> =
  string | { title: string; templateRef?: (context: { column: SdTableColumn<T> }) => ReactNode };

/** A column with a value. */
export type SdTableColumnNormal<T = unknown> = {
  field: NestedKeyOf<T>;
  title: SdTableColumnTitle<T>;
  cell?: {
    templateRef?: (context: { item: T; column: SdTableColumnNormal<T>; autoId: string }) => ReactNode;
    /**
     * Keep long text on one line, cut at the width of the column, or at 240px without a width. `'tooltip'` (default)
     * shows all of it on hover, `'more'` adds a button. Users can turn it on and off in the table setup.
     */
    truncate?: { enable?: boolean; type?: 'tooltip' | 'more' };
  };
  /** A CSS width. Users can change it in the table setup, and by dragging with `config.resizable`. */
  width?: string;
  /** Lower limit in px of a width the user sets. Other units only size the column. */
  minWidth?: string;
  /** Upper limit in px of a width the user sets. Other units only size the column. */
  maxWidth?: string;
  /** Gone for good. Users cannot bring the column back. */
  hidden?: boolean;
  /** Off at first. Users can show the column in the table setup. */
  invisible?: boolean;
  /** Stays at the start while the table scrolls sideways. */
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
/** Columns under one shared header. The group has no value of its own: filter and sort its children. */
export interface SdTableColumnChildren<T = unknown> {
  type: 'children';
  /** Names the group. It is not a field of the row. */
  field: string;
  title: SdTableColumnTitle<T>;
  children: SdTableColumnNormal<T>[];
  hidden?: boolean;
  invisible?: boolean;
  /** Fixes every column of the group. */
  fixed?: boolean;
}
export type SdTableColumn<T = unknown> = SdTableColumnNormal<T> | SdTableColumnChildren<T>;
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
interface CommandBase<T> {
  /** The label, or the tooltip and accessible name when the command shows as an icon. */
  title: string | ((row: T) => string);
  /** Icon name or node, as in SdButton. */
  icon?: ReactNode | ((row: T) => ReactNode);
  /** Font of a named icon, as in SdButton. */
  fontSet?: SdButtonProps['fontSet'];
  disabled?: boolean | ((row: T) => boolean);
  /** A promise keeps the command hidden until it settles. It is asked once for each row that is read. */
  hidden?: boolean | ((row: T) => boolean | Promise<boolean>);
}
/** Runs one command for a row. With `icon` it shows as an icon button, without it as a text link. */
export interface SdTableCommandNormal<T = unknown> extends CommandBase<T> {
  /** Defaults to secondary for an icon and to primary for a text link. */
  color?: Color;
  click: (row: T) => void;
}
/** Opens a menu of commands. The icon defaults to three dots. The menu is gone when nothing in it is left. */
export interface SdTableCommandChildren<T = unknown> extends CommandBase<T> {
  children: SdTableCommandNormal<T>[];
}
export type SdTableCommand<T = unknown> = SdTableCommandNormal<T> | SdTableCommandChildren<T>;
export interface SdTableCommandOption<T = unknown> {
  /** Side of the command column. Defaults to right. */
  align?: 'left' | 'right';
  commands?: SdTableCommand<T>[];
}
/** What users can change on the table. */
export interface SdTableOptionConfig {
  /** Shows the setup button below the table: columns, their order and width, and the filter form. */
  visible?: boolean;
  /** Users can drag the edge of a column header to change its width. */
  resizable?: boolean;
  /** Once per drag that changed a width. `columnWidth` holds every column with a width. */
  onResize?: (field: string, width: string, columnWidth: Record<string, string>) => void;
}
/** Details below a row. */
export interface SdTableOptionExpand<T = unknown> {
  /** The details. `data` is what `onExpand` returned. Replaces Angular's sdSubInformationDef template. */
  templateRef: (context: { item: T; data: unknown }) => ReactNode;
  /** The row cannot be opened. */
  disabled?: (row: T) => boolean;
  /** Runs before a row opens. The row waits for a promise, and stays closed when it fails. */
  onExpand?: (row: T) => unknown;
  /** Keep other rows open. By default one row is open at a time. */
  multiple?: boolean;
  /** Every row is open and there is no button. */
  always?: boolean;
}
/** A column with the position of each row, counted over all pages. */
export interface SdTableOptionIndex {
  enabled?: boolean;
  /** Defaults to #. */
  title?: string;
  /** Defaults to 50px. */
  width?: string;
}
/** An empty column after the data that takes the space left over, so the other columns keep their width. */
export interface SdTableOptionFiller {
  enabled?: boolean;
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
  /** The columns on screen in their order, without group headers. */
  visibledColumns?: SdTableColumnNormal<T>[];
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
  /**
   * Keeps the column setup of the user in this browser, for every table with the same key. Without it the setup lasts
   * for the browser session.
   */
  key?: string;
  rowKey?: NestedKeyOf<T>;
  columns: SdTableColumn<T>[];
  config?: SdTableOptionConfig;
  index?: SdTableOptionIndex;
  expand?: SdTableOptionExpand<T>;
  filler?: SdTableOptionFiller;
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
  /**
   * Keep filters, sorting and the page in the query parameter `table-<autoId>`, so a copied link opens the same view.
   * Needs `autoId`.
   */
  syncQueryParams?: FieldFlag;
  hideReadError?: boolean;
  onReadStateChange?: (state: SdReadState) => void;
  ref?: Ref<SdTableRef<T>>;
}
