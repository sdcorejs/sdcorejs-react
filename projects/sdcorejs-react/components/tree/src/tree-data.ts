import { StringUtilities } from '@sdcorejs/utils/fns';
import type { SdTreeItem, SdTreeNode, SdTreeOption, SdTreeSelectorOption } from './tree.types.js';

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
export function selectedIds<T>(nodes: SdTreeNode<T>[], items: T[]) {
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
  if (!selector.single && selector.cascade === 'descendants') {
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
