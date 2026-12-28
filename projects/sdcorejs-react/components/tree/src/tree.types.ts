import type { ReactNode, Ref } from 'react';
import type { Color } from '@sdcorejs/utils/models';
import type { SdButtonProps } from '../../button/index.js';

export type SdTreeDataSource<TItem = unknown> = TItem[] | (() => TItem[] | Promise<TItem[]>);
export type SdTreeLoadType = 'static' | 'lazy';
export interface SdTreeItemBase<T = unknown> {
  id: string;
  label: string;
  data: T;
  /** Icon name or node. Branches default to a folder, leaves have no icon. */
  icon?: ReactNode;
  /** A whole number shown after the label. */
  count?: number | null;
  /** Open at first. The user's own choice wins. */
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
  /** Indentation of one level in px. Defaults to 20. */
  indentSize?: number;
}
export interface SdTreeStaticOption extends SdTreeBaseOption {
  loadType: 'static';
  /** A number expands levels strictly below it. Roots start at zero. */
  defaultExpanded?: boolean | number;
}
export interface SdTreeLazyOption<T = unknown> extends SdTreeBaseOption {
  loadType: 'lazy';
  onExpandChildren: (item: SdTreeItemLazy<T>) => SdTreeItemLazy<T>[] | Promise<SdTreeItemLazy<T>[]>;
  /**
   * The ids of the parents of `id`, from the root down. `reveal` asks for them when the item is not loaded. The signal
   * aborts when another item is revealed or opened.
   */
  onResolvePath?: (id: string, signal: AbortSignal) => Promise<readonly string[]>;
  /**
   * Search on the server. `filter` then calls this 300 ms after the last change instead of filtering what is loaded.
   * Each result is the path from the root to a match.
   */
  onSearch?: (
    text: string,
    signal: AbortSignal,
  ) => Promise<readonly { path: readonly SdTreeItemLazy<T>[] }[]>;
}
export type SdTreeOption<T = unknown> = SdTreeStaticOption | SdTreeLazyOption<T>;
/** An entry of the menu at the end of a row. */
export interface SdTreeCommand<T = unknown> {
  key: string;
  title: string | ((item: T) => string);
  /** Icon name or node, as in SdButton. */
  icon?: ReactNode | ((item: T) => ReactNode);
  color?: Color;
  fontSet?: SdButtonProps['fontSet'];
  disabled?: boolean | ((item: T) => boolean);
  hidden?: boolean | ((item: T) => boolean);
  click: (item: T) => void;
}
/** A command for all selected items. */
export interface SdTreeSelectionAction<T = unknown> {
  icon?: ReactNode;
  fontSet?: SdButtonProps['fontSet'];
  title?: string;
  /** Also the accessible name of an action without a title. */
  tooltip?: string;
  color?: Color;
  /** Defaults to light. */
  type?: SdButtonProps['type'];
  hidden?: boolean | ((selectedItems: T[]) => boolean);
  click: (selectedItems: T[]) => void;
}
export interface SdTreeSelectorOption<T = unknown> {
  visible?: boolean;
  /** At most one item. Wins over `cascade`. */
  single?: boolean;
  /** Select items on their own (default), or together with everything loaded below them. */
  cascade?: 'independent' | 'descendants';
  disabled?: (item: T, selectedItems: T[]) => boolean;
  /** Shown in a bar at the end of the tree while something is selected. */
  actions?: SdTreeSelectionAction<T>[];
  /** Replaces the selected count in that bar. */
  message?: string | ((selectedItems: T[]) => string);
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
/** The tree has nothing to show. */
export interface SdTreeEmptyContext {
  /** Nothing matches `text`. False for a tree without items. */
  searching: boolean;
  text: string;
}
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
/** The user opened an item in a tree with `navigation`. */
export interface SdTreeActivateEvent<T = unknown> {
  item: T;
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
  /** The menu at the end of each row. */
  commands?: SdTreeCommand<T>[] | null;
  itemTemplate?: SdTreeItemTemplate<T> | null;
  /** Replaces the text of a tree without rows. Replaces Angular's sdTreeEmptyDef template. */
  emptyTemplate?: ((context: SdTreeEmptyContext) => ReactNode) | null;
  /** Names the tree for assistive technology. */
  'aria-label'?: string;
  /** The same as `aria-label`. */
  ariaLabel?: string | null;
  selectable?: boolean;
  showLines?: boolean;
  /**
   * A press on a row, or Enter, opens the item: it becomes `activeId` and its row is highlighted. Checkboxes still
   * select. Defaults to false.
   */
  navigation?: boolean;
  onSelectedItemsChange?: (items: T[]) => void;
}
export interface SdTreeComponentOptionBase<
  T = unknown,
  Item extends SdTreeItem<T> = SdTreeItem<T>,
> extends TreeInputs<T> {
  items: SdTreeDataSource<Item>;
  /** Every time the user opens an item in a tree with `navigation`, also the one that is open. */
  onActivate?: (event: SdTreeActivateEvent<T>) => void;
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
  /** Read the source again. Loaded children are dropped. */
  reload: () => void;
  /** The same as `reload`. */
  retry: () => void;
  /** Search. Null or an empty text brings the tree back. */
  filter: (text: string | null | undefined) => void;
  clearSelection: () => void;
  /**
   * Open the parents of an item and scroll it into view, without moving the focus. False when it cannot be found, when a
   * read fails, or when another item was revealed or opened meanwhile.
   */
  reveal: (id: string) => Promise<boolean>;
  /** False for an unknown id, a leaf, or when its children cannot be read. */
  expand: (id: string) => Promise<boolean>;
  collapse: (id: string) => void;
  /** Read the children of a lazy item again. It stays open. */
  reloadNode: (id: string) => Promise<void>;
  /** Focus the row of an item. False when the row is not on screen. */
  focusNode: (id: string) => boolean;
}
export type SdTreeProps<T = unknown> = TreeInputs<T> & {
  option?: SdTreeComponentOption<T>;
  expandedIds?: readonly string[];
  onExpandedIdsChange?: (ids: readonly string[]) => void;
  /** The open item of a tree with `navigation`. A new value reveals the item. Without it the tree keeps its own. */
  activeId?: string | null;
  onActiveIdChange?: (id: string) => void;
  /** Every time the user opens an item, also the one that is open. */
  onActiveChange?: (event: SdTreeActivateEvent<T>) => void;
  /** A search on the server started or ended. */
  onSearchPendingChange?: (pending: boolean) => void;
  onSelectChange?: (event: SdTreeSelectionEvent<T>) => void;
  onExpandChange?: (event: SdTreeToggleEvent<T>) => void;
  onCollapseChange?: (event: SdTreeToggleEvent<T>) => void;
  /** The data could not be loaded. */
  onLoadError?: (event: SdTreeLoadErrorEvent<T>) => void;
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdTreeRef>;
} & (
    | { items?: SdTreeDataSource<SdTreeItemStatic<T>>; tree?: SdTreeStaticOption }
    | { items?: SdTreeDataSource<SdTreeItemLazy<T>>; tree: SdTreeLazyOption<T> }
  );
