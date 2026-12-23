import { StringUtilities } from '@sdcorejs/utils/fns';
import type {
  SdTreeItem,
  SdTreeItemLazy,
  SdTreeNode,
  SdTreeOption,
  SdTreeSelectorOption,
} from './tree.types.js';

export interface Branch<T> {
  items?: SdTreeItem<T>[];
  loading?: boolean;
  error?: unknown;
}
export function projectTree<T>(
  roots: SdTreeItem<T>[],
  tree: SdTreeOption<T>,
  branches: Map<string, Branch<T>>,
  overrides: Map<string, boolean>,
  expanded?: readonly string[],
) {
  const nodes = new Map<string, SdTreeNode<T>>();
  const controlled = expanded && new Set(expanded);
  function visit(items: SdTreeItem<T>[], parent: SdTreeNode<T> | null): SdTreeNode<T>[] {
    const level = parent ? parent.level + 1 : 0;
    if (tree.maxDepth !== undefined && level > tree.maxDepth) return [];
    return items.map((item) => {
      const branch = branches.get(item.id);
      const children = tree.loadType === 'static' ? item.children : branch?.items;
      const canLoad = tree.loadType === 'lazy' && !children && item.hasChildren !== false;
      const hasChildren =
        (tree.maxDepth === undefined || level < tree.maxDepth) && (!!children?.length || canLoad);
      const defaults = tree.loadType === 'static' ? tree.defaultExpanded : false;
      const open =
        controlled?.has(item.id) ??
        overrides.get(item.id) ??
        item.expanded ??
        (typeof defaults === 'number' ? level < defaults : !!defaults);
      const node: SdTreeNode<T> = {
        treeItem: item,
        id: item.id,
        label: item.label,
        data: item.data,
        parent,
        level,
        children: [],
        hasChildren,
        isExpanded: hasChildren && open,
        isLoading: !!branch?.loading,
        loadError: branch?.error,
      };
      nodes.set(item.id, node);
      if (hasChildren && children) node.children = visit(children, node);
      return node;
    });
  }
  return { roots: visit(roots, null), nodes };
}

function dataId(value: unknown) {
  if (!value || typeof value !== 'object') return;
  const id =
    ('id' in value ? value.id : null) ??
    ('code' in value ? value.code : null) ??
    ('value' in value ? value.value : null);
  return id != null && id !== '' ? String(id) : undefined;
}
/** The ids of the items that are selected, by reference or by `id`, `code` or `value` of the data. */
export function selectedIds<T>(nodes: readonly { id: string; data: T }[], items: T[]) {
  const refs = new Set(items);
  const ids = new Set(items.map(dataId).filter((id) => id !== undefined));
  return new Set(
    nodes
      .filter((node) => {
        const id = dataId(node.data);
        return refs.has(node.data) || (id !== undefined && ids.has(id));
      })
      .map((node) => node.id),
  );
}
export function toggleSelection<T>(
  node: SdTreeNode<T>,
  selected: Set<string>,
  selector: SdTreeSelectorOption<T>,
  disabled: Set<string>,
  /** False for a tree that holds a part of the children, such as search results. */
  complete = true,
) {
  const checked = !selected.has(node.id);
  const next = new Set(selector.single ? undefined : selected);
  function visit(current: SdTreeNode<T>) {
    if (!disabled.has(current.id)) {
      if (checked) next.add(current.id);
      else next.delete(current.id);
    }
    if (!selector.single && selector.cascade === 'descendants') current.children.forEach(visit);
  }
  visit(node);
  if (complete && !selector.single && selector.cascade === 'descendants') {
    for (let parent = node.parent; parent; parent = parent.parent) {
      if (disabled.has(parent.id)) continue;
      const children = parent.children.filter((child) => !disabled.has(child.id));
      if (children.length && children.every((child) => next.has(child.id))) next.add(parent.id);
      else next.delete(parent.id);
    }
  }
  return next;
}
export function visibleIds<T>(nodes: SdTreeNode<T>[], text: string) {
  if (!text) return;
  const ids = new Set<string>();
  for (const node of nodes) {
    if (!StringUtilities.aliasIncludes(node.label, text)) continue;
    for (let current: SdTreeNode<T> | null = node; current && !ids.has(current.id); current = current.parent)
      ids.add(current.id);
  }
  return ids;
}

/** What a search on the server found. */
export interface TreeSearch<T> {
  text: string;
  roots: SdTreeItemLazy<T>[];
  /** Parent id → its children on a path to a match. */
  children: Map<string, SdTreeItemLazy<T>[]>;
  matched: Set<string>;
}
/** Join the paths of the results into one tree. */
export function mergeSearch<T>(
  text: string,
  results: readonly { path: readonly SdTreeItemLazy<T>[] }[],
): TreeSearch<T> {
  const search: TreeSearch<T> = { text, roots: [], children: new Map(), matched: new Set() };
  const seen = new Set<string>();
  for (const { path } of results)
    path.forEach((item, index) => {
      if (index === path.length - 1) search.matched.add(item.id);
      if (seen.has(item.id)) return;
      seen.add(item.id);
      const parent = path[index - 1];
      if (!parent) search.roots.push(item);
      else search.children.set(parent.id, [...(search.children.get(parent.id) ?? []), item]);
    });
  return search;
}
/** The found items as nodes. They load nothing. */
export function projectSearch<T>(search: TreeSearch<T>) {
  const nodes = new Map<string, SdTreeNode<T>>();
  function visit(items: SdTreeItemLazy<T>[], parent: SdTreeNode<T> | null): SdTreeNode<T>[] {
    return items.map((item) => {
      const children = search.children.get(item.id) ?? [];
      const node: SdTreeNode<T> = {
        treeItem: item,
        id: item.id,
        label: item.label,
        data: item.data,
        parent,
        level: parent ? parent.level + 1 : 0,
        children: [],
        hasChildren: children.length > 0,
        isExpanded: children.length > 0,
        isLoading: false,
      };
      nodes.set(item.id, node);
      node.children = visit(children, node);
      return node;
    });
  }
  return { roots: visit(search.roots, null), nodes };
}

/** A row on screen. */
export interface TreeLine<T> {
  node: SdTreeNode<T>;
  /** There is something to open here. A filter hides children that do not match. */
  branch: boolean;
  open: boolean;
}
/** The rows on screen. While the tree filters, everything is open except what the user closed. */
export function treeLines<T>(
  roots: SdTreeNode<T>[],
  filter?: { keep?: ReadonlySet<string>; closed: ReadonlySet<string> },
): TreeLine<T>[] {
  const lines: TreeLine<T>[] = [];
  function visit(nodes: SdTreeNode<T>[]) {
    for (const node of nodes) {
      const { keep, closed } = filter ?? {};
      if (keep && !keep.has(node.id)) continue;
      const branch = filter ? node.children.some((child) => !keep || keep.has(child.id)) : node.hasChildren;
      const open = branch && (closed ? !closed.has(node.id) : node.isExpanded);
      lines.push({ node, branch, open });
      if (open) visit(node.children);
    }
  }
  visit(roots);
  return lines;
}

/** The lines of `showLines` in front of a row. */
export interface TreeConnector {
  level: number;
  /** Leads to the row itself. The others pass by. */
  branch: boolean;
  /** Ends at this row. */
  last: boolean;
}
/** Only rows on screen count, so a closed or filtered branch leaves no loose end. */
export function treeConnectors<T>(lines: readonly TreeLine<T>[]) {
  const last = new Map<string, string>();
  for (const { node } of lines) if (node.parent) last.set(node.parent.id, node.id);
  return new Map(
    lines.map(({ node }) => {
      const connectors: TreeConnector[] = [];
      for (let current = node; current.parent; current = current.parent) {
        const ends = last.get(current.parent.id) === current.id;
        if (current === node || !ends)
          connectors.push({ level: current.level - 1, branch: current === node, last: ends });
      }
      return [node.id, { connectors, children: last.has(node.id) }];
    }),
  );
}
