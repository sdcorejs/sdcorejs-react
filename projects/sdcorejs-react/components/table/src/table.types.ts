import type { CSSProperties, ReactNode, Ref } from 'react';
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
import type { SdDataStateTemplateContext } from '../../data-state/index.js';
import type { SdReadState } from '../../../utilities/read-state/index.js';
import type { SdTableColumnAggregate, SdTableOptionAggregate } from './table-aggregate.types.js';
import type { SdTableOptionExport } from './table-export.types.js';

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
    /** Offers a button that copies the value of the field, not its text. */
    copiable?: boolean;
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
  /**
   * HTML for the cell, instead of `transform` and `useBadge`. Scripts, event handlers, styles and unsafe addresses are
   * removed. Prefer `cell.templateRef`.
   */
  htmlTemplate?: (value: unknown, rowData: T) => string;
  /**
   * Shows the value as a badge, round unless `type` says otherwise. `title` replaces the text of the cell; an empty cell
   * without `title` has no badge. `items` are the items of a `values` column, once they are loaded. Boolean columns
   * have a green or red badge without it. Not used with `transform`.
   */
  useBadge?: (
    value: unknown,
    rowData: T,
    items: readonly Record<string, unknown>[],
  ) => SdBadgeData | undefined;
  tooltip?: (value: unknown, rowData: T) => string;
  click?: (value: unknown, rowData: T) => void;
  filter?: SdTableColumnFilter<T>;
  export?: {
    /** Leaves the column out of the file. */
    disabled?: boolean;
    /** A line below the title in an Excel file. */
    description?: string;
  };
  /**
   * The cell below the column, at the end of the table. `items` are the rows of the page. Replaces Angular's
   * sdTableFooterDef template. For totals prefer `aggregate`.
   */
  footer?: (context: { items: T[]; column: SdTableColumnNormal<T> }) => ReactNode;
} & (
  | { type: 'string'; aggregate?: SdTableColumnAggregate<T, 'COUNT'> }
  | { type: 'number'; aggregate?: SdTableColumnAggregate<T> }
  | {
      type: 'boolean';
      option?: { displayOnTrue?: string; displayOnFalse?: string };
      aggregate?: SdTableColumnAggregate<T, 'COUNT'>;
    }
  | { type: 'date' | 'datetime'; aggregate?: SdTableColumnAggregate<T, 'COUNT' | 'MIN' | 'MAX'> }
  | { type: 'time'; aggregate?: SdTableColumnAggregate<T, 'COUNT'> }
  | { type: 'values'; option: SdTableColumnValuesOption; aggregate?: SdTableColumnAggregate<T, 'COUNT'> }
  | {
      type: 'lazy-values';
      option: SdTableColumnLazyValuesOption;
      aggregate?: SdTableColumnAggregate<T, 'COUNT'>;
    }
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
  /** Leaves the columns of the group out of the file. */
  export?: { disabled?: boolean };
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
  /** HTML instead of the icon and the title, in a menu only. Cleaned like `htmlTemplate` of a column. */
  htmlTemplate?: (row: T) => string;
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
  /** Content of the header above the commands, such as a button that adds a row. Not on phone cards. */
  header?: () => ReactNode;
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
/** Children are in the data of each row. */
export interface TableOptionTreeStatic<T = unknown> {
  loadType: 'static';
  /** The field with the children. Defaults to `children`. */
  childrenKey?: NestedKeyOf<T> | 'children';
  /** The deepest level that shows. Roots are level 0. */
  maxDepth?: number;
  /** `true` opens every row, a number the levels above it. Defaults to closed. */
  defaultExpanded?: boolean | number;
  /** Indent of each level in px. Defaults to 20. */
  indentSize?: number;
}
/** Children are read when their row opens for the first time. */
export interface TableOptionTreeLazy<T = unknown> {
  loadType: 'lazy';
  maxDepth?: number;
  /** The table keeps the answer until it reads its rows again, and does not write it into the row. */
  onExpandChildren: (rowData: T) => Promise<T[]>;
  /** Without it every row has a button until it was opened. A row with `children` in its data needs no read. */
  hasChildren?: (rowData: T) => boolean;
  indentSize?: number;
}
/**
 * Rows below rows. Only the roots are paged, sorted and dragged. A filter on a static local tree also finds children: it
 * shows the way to them. Does not go together with `group`.
 */
export type SdTableOptionTree<T = unknown> = TableOptionTreeStatic<T> | TableOptionTreeLazy<T>;

export interface SdTableGroupDefContext<T = unknown> {
  /** The rows of the group on this page. */
  data: T[];
  key: string;
  /** The values of `group.fields`. */
  values: Record<string, unknown>;
  isExpanded: boolean;
  isSelected: boolean;
  /** Some rows are selected. */
  indeterminate: boolean;
  toggleExpand: () => void;
  toggleSelect: () => void;
}
/** Rows of the page with the same values stand together under a heading. */
export interface SdTableOptionGroup<T = unknown> {
  /** Rows with the same values in all of these fields form a group. */
  fields: NestedKeyOf<T>[];
  /** Users can close a group. */
  collapsible?: boolean;
  defaultCollapsed?: boolean;
  /** The heading has a checkbox. Defaults to every group. */
  selectable?: (children: T[]) => boolean;
  /** The heading. Defaults to the values and the number of rows. Replaces Angular's sdTableGroupDef template. */
  templateRef?: (context: SdTableGroupDefContext<T>) => ReactNode;
}
/** Users drag rows into another order, or move them with the arrow keys. */
export interface SdTableOptionRowReorder<T = unknown> {
  enabled?: boolean;
  /** The row was put down in another place. `newRows` are the rows of the page in their new order. */
  onChange?: (newRows: T[], movedItem: T, fromIndex: number, toIndex: number) => void;
  /** Icon name or node of the handle. */
  icon?: ReactNode;
  /** The row has no handle to drag. */
  disabled?: (row: T, index: number) => boolean;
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

/** What shows while the table reads. Values that make no sense count as not set. */
export interface SdTableOptionLoading {
  /** Grey shapes in place of the rows while there are none. Defaults to true. `false` shows a text. */
  skeleton?: boolean;
  /** 1 to 20. Defaults to 5, or as many as fit in `style.maxHeight`. */
  skeletonRows?: number;
  /** Rows on screen stay during a read. After this many ms a bar tells that it is not done. Defaults to 300. */
  showDelay?: number;
  /** The bar stays for this many ms at least, so it does not flash. Defaults to 400. */
  minDuration?: number;
  /** Rows look faded while the bar shows. Defaults to true. */
  dim?: boolean;
}
export interface SdTableOptionReload<T = unknown> {
  /** Shows the reload button below the table. On phone cards users pull the list down instead. */
  visible?: boolean;
  /** Other rows are on screen. `RELOAD`: they were read again; `PAGING`: another page, sort or filter. */
  onReload?: (items: T[], args: { fromSource: 'PAGING' | 'RELOAD' }) => void;
}
export interface SdTableOptionStyle<T = unknown> {
  /** CSS height of the scrolling part. The header, the totals and the footer stay in view. */
  maxHeight?: string;
  minHeight?: string;
  /** Style of a row or phone card. `index` counts the rows of the page, also the ones below a tree row. */
  rowCss?: (row: T, index: number, state: SdTableRowState) => CSSProperties | undefined;
}
export interface SdTableRowState {
  /** 0 without a tree. */
  level: number;
  hasChildren: boolean;
  isExpanded: boolean;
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
  /** The rows are for a file, not for the screen. */
  isExported?: boolean;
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
  /** The value that matters most: the first field, in bold. */
  highlight?: NestedKeyOf<T>;
  /** Further values, each with its column title. */
  fields?: NestedKeyOf<T>[];
  /** Fields before the button "more fields". Defaults to 4, with `highlight` as the first. */
  maxFields?: number;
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
   * Shows rows as cards on a phone. Supply slots through `data`, or render the whole card body. Without it, and with
   * `false`, the phone keeps the table and scrolls it sideways. `mobile.autoTemplate` of `SD_TABLE_CONFIGURATION`
   * makes cards from the columns for tables without it.
   */
  template?:
    | { layout?: 'card'; data: (row: T, context: SdTableMobileDataContext) => SdTableMobileCardData<T> }
    | ((row: T, context: SdTableMobileDataContext) => ReactNode)
    | false;
}
interface TableBase<T> {
  /** Picks the entry of `SD_TABLE_CONFIGURATION` with this `key`. */
  configurationKey?: string;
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
  tree?: SdTableOptionTree<T>;
  group?: SdTableOptionGroup<T>;
  /** Which rows the totals take, and where subtotals show. The calculation is on the columns. */
  aggregate?: SdTableOptionAggregate;
  rowReorder?: SdTableOptionRowReorder<T>;
  filler?: SdTableOptionFiller;
  sort?: SdTableOptionSort;
  paginate?: SdTableOptionPaginate;
  filter?: SdTableOptionFilter<T>;
  selector?: SdTableOptionSelector<T>;
  commands?: SdTableCommand<T>[];
  command?: SdTableCommandOption<T>;
  mobile?: SdTableOptionMobile<T>;
  export?: SdTableOptionExport<T>;
  loading?: SdTableOptionLoading;
  reload?: SdTableOptionReload<T>;
  style?: SdTableOptionStyle<T>;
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
  /**
   * Selects rows, or takes them out of the selection, without an event of the selector. Rows are recognized by
   * `rowKey`, or by being the same object. A row that is not on the page can only be selected with
   * `preserveSelection`. With `single` the last row wins.
   */
  select: (items: readonly T[], selected: boolean) => void;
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
  /**
   * Save every row that passes the filter as an Excel or CSV file. `columns` picks columns by `field`. Resolves when the
   * download starts, and rejects when the rows cannot be read.
   */
  exportExcel: (columns?: readonly { field: string }[]) => Promise<void>;
  exportCSV: (columns?: readonly { field: string }[]) => Promise<void>;
  /** Runs `onExport` of a custom export. */
  exportCustom: () => Promise<void>;
}
export interface SdTableProps<T extends object> {
  option: SdTableOption<T>;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  /** Names the table for assistive technology, for example with the title above it. */
  'aria-label'?: string;
  /** The same as `aria-label`. */
  ariaLabel?: string | null;
  /**
   * Keep filters, sorting and the page in the query parameter `table-<autoId>`, so a copied link opens the same view.
   * Needs `autoId`.
   */
  syncQueryParams?: FieldFlag;
  hideReadError?: boolean;
  onReadStateChange?: (state: SdReadState) => void;
  /** Content at the end of the search bar or the query bar. It shows only together with that bar. */
  searchRight?: ReactNode;
  /**
   * Draws the place of the rows after a failed read, or when there are none. The `state` is `error` or `empty`.
   * The hint for a required filter stays.
   */
  renderState?: (context: SdDataStateTemplateContext) => ReactNode;
  /** `action()` of `renderState` was called. */
  onDataStateAction?: () => void;
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdTableRef<T>>;
}
