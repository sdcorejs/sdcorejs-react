import type { ReactNode, Ref } from 'react';
import type { NestedKeyOf, Order, PagingReq } from '@sdcorejs/utils/models';

export type SdReadOperation = 'TABLE' | 'VALUE' | 'SEARCH';
export type SdReadStatus = 'idle' | 'loading' | 'ready' | 'empty' | 'error';
/** Only a current failure exposes the original exception. */
export type SdReadState = Readonly<
  | { status: Exclude<SdReadStatus, 'error'>; operation: SdReadOperation }
  | { status: 'error'; operation: SdReadOperation; error: unknown }
>;

type FilterValue = string | number | boolean | null;
type ColumnOperator =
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
  align?: 'right';
  sortable?: boolean;
  transform?: SdTableColumnTransformFunc<T>;
  tooltip?: (value: unknown, rowData: T) => string;
  click?: (value: unknown, rowData: T) => void;
  filter?: {
    disabled?: boolean;
    default?: FilterValue;
    operator?: { default?: ColumnOperator };
    onChange?: (
      value: FilterValue,
      column?: SdTableColumn<T>,
      columnFilter?: Record<string, FilterValue>,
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
export interface SdTableOptionFilter {
  disabled?: boolean;
  hideInlineFilter?: boolean | 'auto';
}
export interface SdTableOptionSelector<T = unknown> {
  visible?: boolean;
  single?: boolean;
  disabled?: (rowData?: T, selectedItems?: T[]) => boolean;
  defaultSelected?: (rowData: T) => boolean;
  preserveSelection?: boolean;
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
  columnOperator: Partial<Record<NestedKeyOf<T>, ColumnOperator>>;
  rawColumnFilter: Partial<Record<NestedKeyOf<T>, FilterValue>>;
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
interface TableBase<T> {
  rowKey?: NestedKeyOf<T>;
  columns: SdTableColumn<T>[];
  sort?: SdTableOptionSort;
  paginate?: SdTableOptionPaginate;
  filter?: SdTableOptionFilter;
  selector?: SdTableOptionSelector<T>;
  commands?: SdTableCommand<T>[];
  command?: SdTableCommandOption<T>;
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
