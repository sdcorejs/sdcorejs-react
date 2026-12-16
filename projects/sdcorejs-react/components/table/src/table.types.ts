import type { ReactNode, Ref } from 'react';
import type { Color, NestedKeyOf, Order, PagingReq } from '@sdcorejs/utils/models';
import type { SdBadgeData } from '../../badge/index.js';
import type { SdButtonType } from '../../button/index.js';

export type SdReadOperation = 'TABLE' | 'VALUE' | 'SEARCH';
export type SdReadStatus = 'idle' | 'loading' | 'ready' | 'empty' | 'error';
/** Only a current failure exposes the original exception. */
export type SdReadState = Readonly<
  | { status: Exclude<SdReadStatus, 'error'>; operation: SdReadOperation }
  | { status: 'error'; operation: SdReadOperation; error: unknown }
>;

export type SdTableFilterValue = string | number | boolean | null;
export type SdTableColumnOperator =
  | 'CONTAIN'
  | 'NOT_CONTAIN'
  | 'START_WITH'
  | 'END_WITH'
  | 'EQUAL'
  | 'NOT_EQUAL'
  | 'GREATER_THAN'
  | 'LESS_THAN'
  | 'GREATER_OR_EQUAL'
  | 'LESS_OR_EQUAL';
export type SdTableColumnTransformFunc<T = unknown> = (
  value: unknown,
  rowData: T,
  args?: { isExport?: boolean },
) => string | Promise<string>;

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
  filter?: {
    disabled?: boolean;
    default?: SdTableFilterValue;
    operator?: { default?: SdTableColumnOperator };
    onChange?: (
      value: SdTableFilterValue,
      column?: SdTableColumn<T>,
      columnFilter?: Record<string, SdTableFilterValue>,
    ) => void;
  };
} & (
  | { type: 'string' | 'number' }
  | { type: 'boolean'; option?: { displayOnTrue?: string; displayOnFalse?: string } }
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
/** A keyword matched against several fields with OR. Other filters still apply. */
export interface SdTableOptionQuickSearch<T = unknown> {
  /** Fields that contain the keyword. They need not be columns. */
  containFields?: NestedKeyOf<T>[];
  /** Fields equal to the keyword. */
  equalFields?: NestedKeyOf<T>[];
  placeholder?: string;
}
/** The applied keyword. Text that is not submitted yet stays in the input. */
export interface SdTableQuickSearchValue {
  term: string;
}
export interface SdTableOptionFilter<T = unknown> {
  disabled?: boolean;
  /**
   * `query-bar` shows filters as removable conditions above the table instead of fields in the header.
   * Both modes send the same request. Phone cards always use the bar.
   * @defaultValue 'default'
   */
  mode?: 'default' | 'query-bar';
  hideInlineFilter?: boolean | 'auto';
  quickSearch?: SdTableOptionQuickSearch<T>;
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

/** Zero-based SD filter snapshot. Fields absent from the active filter can be omitted. */
export interface SdTableFilterRequest<T = unknown> {
  columnOperator: Partial<Record<NestedKeyOf<T>, SdTableColumnOperator>>;
  rawColumnFilter: Partial<Record<NestedKeyOf<T>, SdTableFilterValue>>;
  /** Present when the table has a quick search. */
  quickSearch?: SdTableQuickSearchValue;
  rawExternalFilter: Record<string, unknown>;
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
        onFilter?: (
          request: SdTableFilterRequest<T>,
          args: { externalFilterValid: boolean; quickSearchValid?: boolean },
        ) => void;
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
  clearFilter: () => void;
}
export interface SdTableProps<T extends object> {
  option: SdTableOption<T>;
  autoId?: string | null;
  hideReadError?: boolean;
  onSdReadStateChange?: (state: SdReadState) => void;
  ref?: Ref<SdTableRef<T>>;
}
