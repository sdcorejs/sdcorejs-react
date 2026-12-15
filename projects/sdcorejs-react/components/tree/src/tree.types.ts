import type { ReactNode, Ref } from 'react';

export type SdTreeDataSource<TItem = unknown> = TItem[] | (() => TItem[] | Promise<TItem[]>);
export type SdTreeLoadType = 'static' | 'lazy';
export interface SdTreeItemBase<T = unknown> {
  id: string;
  label: string;
  data: T;
  count?: number | null;
  expanded?: boolean;
}
export interface SdTreeItemStatic<T = unknown> extends SdTreeItemBase<T> {
  children?: SdTreeItemStatic<T>[];
  hasChildren?: never;
}
export interface SdTreeItemLazy<T = unknown> extends SdTreeItemBase<T> {
  hasChildren?: boolean;
  children?: never;
}
export type SdTreeItem<T = unknown> = SdTreeItemStatic<T> | SdTreeItemLazy<T>;
export type SdTreeItemByLoadType<
  T = unknown,
  Mode extends SdTreeLoadType = SdTreeLoadType,
> = Mode extends 'lazy' ? SdTreeItemLazy<T> : SdTreeItemStatic<T>;
export interface SdTreeBaseOption {
  maxDepth?: number;
}
export interface SdTreeStaticOption extends SdTreeBaseOption {
  loadType: 'static';
  /** A number expands levels strictly below it. Roots start at zero. */
  defaultExpanded?: boolean | number;
}
export interface SdTreeLazyOption<T = unknown> extends SdTreeBaseOption {
  loadType: 'lazy';
  onExpandChildren: (item: SdTreeItemLazy<T>) => SdTreeItemLazy<T>[] | Promise<SdTreeItemLazy<T>[]>;
}
export type SdTreeOption<T = unknown> = SdTreeStaticOption | SdTreeLazyOption<T>;
export interface SdTreeSelectorOption<T = unknown> {
  visible?: boolean;
  single?: boolean;
  cascade?: 'independent' | 'descendants';
  disabled?: (item: T, selectedItems: T[]) => boolean;
}
export interface SdTreeNode<T = unknown> {
  treeItem: SdTreeItem<T>;
  id: string;
  data: T;
  label: string;
  level: number;
  parent: SdTreeNode<T> | null;
  children: SdTreeNode<T>[];
  hasChildren: boolean;
  readonly isExpanded: boolean;
  readonly isLoading: boolean;
  readonly loadError?: unknown;
}
export interface SdTreeItemContext<T = unknown> {
  $implicit: T;
  item: T;
  treeItem: SdTreeItem<T>;
  node: SdTreeNode<T>;
  level: number;
  expanded: boolean;
  selected: boolean;
  loading: boolean;
  loadError?: unknown;
  hasChildren: boolean;
  isLeaf: boolean;
  toggle: () => void;
  select: () => void;
  retry: () => void;
}
export type SdTreeItemTemplate<T = unknown> = (context: SdTreeItemContext<T>) => ReactNode;
export interface SdTreeSelectionEvent<T = unknown> {
  item: T;
  selected: boolean;
  selectedItems: T[];
}
export interface SdTreeToggleEvent<T = unknown> {
  item: T;
  expanded: boolean;
  node: SdTreeNode<T>;
}
export interface SdTreeLoadErrorEvent<T = unknown> {
  item?: T;
  error: unknown;
}
interface TreeInputs<T> {
  autoId?: string | null;
  selectedItems?: T[] | null;
  selector?: SdTreeSelectorOption<T> | null;
  itemTemplate?: SdTreeItemTemplate<T> | null;
  selectable?: boolean;
  showLines?: boolean;
  onSelectedItemsChange?: (items: T[]) => void;
}
export interface SdTreeComponentOptionBase<
  T = unknown,
  Item extends SdTreeItem<T> = SdTreeItem<T>,
> extends TreeInputs<T> {
  items: SdTreeDataSource<Item>;
  onSelect?: (event: SdTreeSelectionEvent<T>) => void;
  onExpand?: (event: SdTreeToggleEvent<T>) => void;
  onCollapse?: (event: SdTreeToggleEvent<T>) => void;
}
export interface SdTreeStaticComponentOption<T = unknown> extends SdTreeComponentOptionBase<
  T,
  SdTreeItemStatic<T>
> {
  tree?: SdTreeStaticOption;
}
export interface SdTreeLazyComponentOption<T = unknown> extends SdTreeComponentOptionBase<
  T,
  SdTreeItemLazy<T>
> {
  tree: SdTreeLazyOption<T>;
}
export type SdTreeComponentOption<T = unknown> =
  SdTreeStaticComponentOption<T> | SdTreeLazyComponentOption<T>;
export interface SdTreeRef {
  reload: () => void;
  filter: (text: string | null | undefined) => void;
  clearSelection: () => void;
}
export type SdTreeProps<T = unknown> = TreeInputs<T> & {
  option?: SdTreeComponentOption<T>;
  expandedIds?: readonly string[];
  onExpandedIdsChange?: (ids: readonly string[]) => void;
  onSelectChange?: (event: SdTreeSelectionEvent<T>) => void;
  onExpandChange?: (event: SdTreeToggleEvent<T>) => void;
  onCollapseChange?: (event: SdTreeToggleEvent<T>) => void;
  onLoadError?: (event: SdTreeLoadErrorEvent<T>) => void;
  ref?: Ref<SdTreeRef>;
} & (
    | { items?: SdTreeDataSource<SdTreeItemStatic<T>>; tree?: SdTreeStaticOption }
    | { items?: SdTreeDataSource<SdTreeItemLazy<T>>; tree: SdTreeLazyOption<T> }
  );
