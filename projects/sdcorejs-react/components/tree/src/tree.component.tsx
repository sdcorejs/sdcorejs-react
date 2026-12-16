import { useEffect, useImperativeHandle, useMemo, useState, type ReactNode } from 'react';
import { Button, Radio, Tree } from 'antd';
import { useSdI18n } from '../../../core/index.js';
import type { SdTreeNode, SdTreeProps, SdTreeOption } from './tree.types.js';
import { projectTree, selectedIds, toggleSelection, visibleIds } from './tree-data.js';
import { useTreeSource } from './use-tree-source.js';

const empty: never[] = [];
const defaultTree = { loadType: 'static' } as const;
interface TreeRow {
  key: string;
  title: ReactNode;
  isLeaf: boolean;
  disableCheckbox: boolean;
  children: TreeRow[];
}

/** A static or lazy tree with independent selection and expansion. */
export function SdTree<T>(props: SdTreeProps<T>) {
  const { option } = props;
  const tree = option?.tree ?? props.tree ?? defaultTree;
  const source = useTreeSource<T>(option?.items ?? props.items ?? empty, tree, props.onLoadError);
  return <TreeView<T> {...props} tree={tree} source={source} />;
}

type TreeViewProps<T> = Omit<SdTreeProps<T>, 'items' | 'tree'> & {
  source: ReturnType<typeof useTreeSource<T>>;
  tree: SdTreeOption<T>;
  matchesSelection?: (item: T) => boolean;
  filterText?: string;
  /** Show how many loaded leaves of a branch are selected. An explicit count takes its place. */
  selectionCounts?: boolean;
};

/** The select dialog owns its data so saved labels survive a dismissal. */
export function TreeView<T>(props: TreeViewProps<T>) {
  const { option, expandedIds, ref, tree, matchesSelection } = props;
  const { data, load, reload } = props.source;
  const { t, locale } = useSdI18n();
  const selector = option?.selector ?? props.selector;
  const checked = option?.selectedItems ?? props.selectedItems;
  const template = option?.itemTemplate ?? props.itemTemplate;
  const enabled = (option?.selectable ?? props.selectable ?? true) && !!selector?.visible;
  const autoId = option?.autoId ?? props.autoId;
  const [changes, setChanges] = useState(new Map<string, boolean>());
  const [query, setText] = useState('');
  const text = props.filterText ?? query;
  const [selection, setSelection] = useState(new Set<string>());
  const { roots, nodes } = useMemo(
    () => projectTree(data.items ?? [], tree, data.branches, changes, expandedIds),
    [data, tree, changes, expandedIds],
  );
  const all = Array.from(nodes.values());
  const selected = matchesSelection
    ? new Set(all.filter((node) => matchesSelection(node.data)).map((node) => node.id))
    : checked
      ? selectedIds(all, checked)
      : selection;
  const selectedData = (ids: Set<string>) => all.filter((node) => ids.has(node.id)).map((node) => node.data);
  const values = selectedData(selected);
  const disabled = new Set(
    all.filter((node) => selector?.disabled?.(node.data, values)).map((node) => node.id),
  );
  const visible = visibleIds(all, text);
  const expanded = all.filter((node) => node.isExpanded).map((node) => node.id);
  const partial = new Set<string>();
  if (selector?.cascade === 'descendants' && !selector.single) {
    for (const node of all)
      if (selected.has(node.id)) {
        for (let parent = node.parent; parent && !partial.has(parent.id); parent = parent.parent)
          if (!selected.has(parent.id)) partial.add(parent.id);
      }
  }
  useEffect(() => {
    if (tree.loadType === 'lazy')
      for (const node of nodes.values()) {
        if (node.isExpanded && !data.branches.has(node.id)) void load(node);
      }
  }, [tree, nodes, data, load]);

  function select(node?: SdTreeNode<T>) {
    if (node && (!enabled || disabled.has(node.id))) return;
    const next = node && selector ? toggleSelection(node, selected, selector, disabled) : new Set<string>();
    if (!checked && !matchesSelection) setSelection(next);
    const selectedItems = selectedData(next);
    option?.onSelectedItemsChange?.(selectedItems);
    props.onSelectedItemsChange?.(selectedItems);
    if (node) {
      const event = { item: node.data, selectedItems, selected: next.has(node.id) };
      option?.onSelect?.(event);
      props.onSelectChange?.(event);
    }
  }
  useImperativeHandle(ref, () => ({
    reload,
    filter: (value) => setText(value?.trim() ?? ''),
    clearSelection: () => select(),
  }));
  async function toggle(node: SdTreeNode<T>, open = !node.isExpanded) {
    if (!node.hasChildren) return;
    let next = node;
    if (open && tree.loadType === 'lazy' && !data.branches.get(node.id)?.items) {
      const children = await load(node);
      if (!children?.length) return;
      next =
        projectTree(
          data.items ?? [],
          tree,
          new Map(data.branches).set(node.id, { items: children }),
          changes,
        ).nodes.get(node.id) ?? node;
    }
    if (open === node.isExpanded) return;
    if (!expandedIds) setChanges((old) => new Map(old).set(node.id, open));
    const ids = new Set(expandedIds ?? expanded);
    if (open) ids.add(node.id);
    else ids.delete(node.id);
    props.onExpandedIdsChange?.([...ids]);
    const event = { item: next.data, expanded: open, node: { ...next, isExpanded: open } };
    if (open) {
      option?.onExpand?.(event);
      props.onExpandChange?.(event);
    } else {
      option?.onCollapse?.(event);
      props.onCollapseChange?.(event);
    }
  }
  const countFormat = new Intl.NumberFormat(locale);
  function leaves(node: SdTreeNode<T>): [chosen: number, total: number] {
    if (!node.children.length) return [selected.has(node.id) ? 1 : 0, 1];
    return node.children.map(leaves).reduce(([a, b], [chosen, total]) => [a + chosen, b + total], [0, 0]);
  }
  function row(node: SdTreeNode<T>): TreeRow {
    const { id, treeItem, data: item, isExpanded, isLoading, hasChildren } = node;
    const branch = data.branches.get(id);
    const count = treeItem.count;
    const title = template
      ? template({
          $implicit: item,
          item,
          node,
          treeItem,
          level: node.level,
          selected: selected.has(id),
          expanded: isExpanded,
          loading: isLoading,
          hasChildren,
          isLeaf: !hasChildren,
          loadError: node.loadError,
          toggle: () => void toggle(node),
          select: () => select(node),
          retry: () => void toggle(node, true),
        })
      : node.label;
    const children = node.children.filter((child) => !visible || visible.has(child.id)).map(row);
    return {
      key: id,
      isLeaf: visible ? !children.length : !hasChildren,
      disableCheckbox: disabled.has(id),
      children,
      title: (
        <>
          {enabled && selector?.single && (
            <Radio
              aria-label={node.label}
              checked={selected.has(id)}
              disabled={disabled.has(id)}
              onClick={(e) => {
                e.stopPropagation();
                select(node);
              }}
            />
          )}
          {template ? (
            <span
              onClick={(event) => {
                // A button inside a custom title owns its action. The Ant tree also checks a row on title click.
                if (
                  event.target instanceof Element &&
                  event.target.closest('button,a,input,select,textarea,[role="button"],[role="link"]')
                )
                  event.stopPropagation();
              }}
            >
              {title}
            </span>
          ) : (
            title
          )}
          {count != null && Number.isFinite(count) && count >= 0 && (
            <span className="sd-tree__count"> {countFormat.format(Math.floor(count))}</span>
          )}
          {count == null && props.selectionCounts && node.children.length > 0 && (
            <span className="sd-tree__count">
              {' '}
              {leaves(node)
                .map((n) => countFormat.format(n))
                .join('/')}
            </span>
          )}
          {isLoading && <span role="status">{t('core.component.data-state.loading.title')}</span>}
          {branch && 'error' in branch && (
            <Button
              aria-label={t('core.component.tree.retry-item')}
              onClick={(e) => {
                e.stopPropagation();
                void toggle(node, true);
              }}
            >
              {t('core.component.tree.retry')}
            </Button>
          )}
        </>
      ),
    };
  }
  const treeData = roots.filter((root) => !visible || visible.has(root.id)).map(row);
  return (
    <div className="sd-tree" data-autoid={autoId ? 'components-tree-' + autoId : undefined}>
      {data.failed ? (
        <div role="alert">
          {t('core.component.tree.load-error')}{' '}
          <Button onClick={reload}>{t('core.component.tree.retry')}</Button>
        </div>
      ) : !data.items ? (
        <span role="status">{t('core.component.data-state.loading.title')}</span>
      ) : !treeData.length ? (
        <span role="status">
          {text ? t('core.component.tree.no-match', { text }) : t('core.component.tree.empty')}
        </span>
      ) : (
        <Tree<TreeRow>
          treeData={treeData}
          virtual={false}
          showLine={option?.showLines ?? props.showLines ?? false}
          expandedKeys={visible ? [...visible] : expanded}
          selectable={false}
          checkable={enabled && !selector?.single}
          checkStrictly
          checkedKeys={{ checked: [...selected], halfChecked: [...partial] }}
          onCheck={(_, info) => {
            const node = nodes.get(String(info.node.key));
            if (node) select(node);
          }}
          onExpand={(_, info) => {
            const node = nodes.get(String(info.node.key));
            if (node) void toggle(node, info.expanded);
          }}
        />
      )}
    </div>
  );
}
