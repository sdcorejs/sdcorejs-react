// Adapted from SDCoreJS Angular v19 at 085d4788d (components/tree/src/tree.component.ts), MIT.
import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { flushSync } from 'react-dom';
import { ariaName } from '../../../core/aria-name.js';
import { useSdI18n } from '../../../core/index.js';
import { SdButton } from '../../button/index.js';
import { SdHighlight } from '../../highlight/index.js';
import { GlyphCircleAlert, GlyphLoading } from '../../icon/src/lucide.js';
import type { SdTreeNode, SdTreeProps, SdTreeOption, SdTreeSelectionEvent } from './tree.types.js';
import {
  projectSearch,
  projectTree,
  selectedIds,
  toggleSelection,
  treeConnectors,
  treeLines,
  visibleIds,
} from './tree-data.js';
import { TreeRow } from './tree-row.js';
import { SelectionBar } from './tree-selection-bar.js';
import { useTreeSearch } from './use-tree-search.js';
import { useTreeSource } from './use-tree-source.js';

const empty: never[] = [];
const none: ReadonlySet<string> = new Set();
const defaultTree = { loadType: 'static' } as const;

/** A static or lazy tree with independent selection, expansion and navigation. */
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
  /** Like `onSelectChange`, with every item the selection could hold. */
  onChoose?: (event: SdTreeSelectionEvent<T>, known: T[]) => void;
};

/** The nearest scroll area, which can be the tree itself. */
function scrollArea(element: HTMLElement) {
  for (let current: HTMLElement | null = element; current; current = current.parentElement)
    if (/auto|scroll/.test(getComputedStyle(current).overflowY)) return current;
  return null;
}

/** The select dialog owns its data so saved labels survive a dismissal. */
export function TreeView<T>(props: TreeViewProps<T>) {
  const { option, expandedIds, ref, tree, matchesSelection } = props;
  const { data, load, reload } = props.source;
  const { t, locale } = useSdI18n();
  const host = useRef<HTMLDivElement>(null);
  const selector = option?.selector ?? props.selector;
  const checked = option?.selectedItems ?? props.selectedItems;
  const template = option?.itemTemplate ?? props.itemTemplate;
  const emptyTemplate = option?.emptyTemplate ?? props.emptyTemplate;
  const commands = option?.commands ?? props.commands ?? empty;
  const navigation = option?.navigation ?? props.navigation ?? false;
  const enabled = (option?.selectable ?? props.selectable ?? true) && !!selector?.visible;
  const scope = option?.autoId ?? props.autoId;
  const autoId = scope ? 'components-tree-' + scope : undefined;
  const single = !!selector?.single;

  const [changes, setChanges] = useState(new Map<string, boolean>());
  const [query, setQuery] = useState({ text: '' });
  const { filterText } = props;
  const request = useMemo(
    () => (filterText === undefined ? query : { text: filterText }),
    [query, filterText],
  );
  const chosen = useRef(none);
  const search = useTreeSearch<T>({
    tree,
    request,
    selected: chosen,
    onError: props.onLoadError,
    onPending: props.onSearchPendingChange,
  });
  const loaded = useMemo(
    () => projectTree(data.items ?? [], tree, data.branches, changes, expandedIds),
    [data, tree, changes, expandedIds],
  );
  const { result } = search;
  const found = useMemo(() => result && projectSearch(result), [result]);
  const { roots, nodes } = found ?? loaded;
  /** The text the rows match: of the results on screen, or of the filter over loaded items. */
  const term = search.remote ? (result?.text ?? '') : request.text;
  const keep = useMemo(
    () => (found ? undefined : visibleIds([...loaded.nodes.values()], term)),
    [found, loaded, term],
  );
  const filtering = !!found || !!keep;
  // What the user closes while the tree filters is gone with the next search.
  const [closed, setClosed] = useState<{ by: unknown; ids: ReadonlySet<string> }>({ by: '', ids: none });
  const filterKey = found ?? term;
  const closedIds = closed.by === filterKey ? closed.ids : none;
  const lines = treeLines(roots, filtering ? { keep, closed: closedIds } : undefined);

  // The selection reaches everything that is loaded or was found, not only the rows on screen.
  const known = new Map<string, T>();
  for (const node of loaded.nodes.values()) known.set(node.id, node.data);
  if (found) for (const node of nodes.values()) if (!known.has(node.id)) known.set(node.id, node.data);
  for (const [id, item] of search.seen) if (!known.has(id)) known.set(id, item);
  const all = Array.from(known, ([id, item]) => ({ id, data: item }));
  const [selection, setSelection] = useState(new Set<string>());
  const selected = matchesSelection
    ? new Set(all.filter((item) => matchesSelection(item.data)).map((item) => item.id))
    : checked
      ? selectedIds(all, checked)
      : selection;
  const selectedData = (ids: ReadonlySet<string>) =>
    all.filter((item) => ids.has(item.id)).map((item) => item.data);
  const values = selectedData(selected);
  const disabled = new Set(
    selector?.disabled
      ? all.filter((item) => selector.disabled?.(item.data, values)).map((item) => item.id)
      : undefined,
  );
  const partial = new Set<string>();
  if (selector?.cascade === 'descendants' && !single) {
    for (const node of nodes.values())
      if (selected.has(node.id)) {
        for (let parent = node.parent; parent && !partial.has(parent.id); parent = parent.parent)
          if (!selected.has(parent.id)) partial.add(parent.id);
      }
  }

  const [ownActive, setOwnActive] = useState<string | null>(null);
  const activeId = props.activeId === undefined ? ownActive : props.activeId;
  const [focused, setFocused] = useState<string>();
  const current = lines.some(({ node }) => node.id === focused) ? focused : lines[0]?.node.id;

  /** Asynchronous work reads the tree as it is on screen, not as it was when the work began. */
  const latest = useRef({ data, nodes, filtering, activeId, load, setOpen });
  useLayoutEffect(() => {
    latest.current = { data, nodes, filtering, activeId, load, setOpen };
    chosen.current = selected;
  });
  const revealing = useRef<AbortController>(null);
  useEffect(
    () => () => {
      revealing.current?.abort();
    },
    [],
  );

  useEffect(() => {
    if (tree.loadType === 'lazy' && !found)
      for (const node of nodes.values()) {
        if (node.isExpanded && !data.branches.has(node.id)) void load(node);
      }
  }, [tree, found, nodes, data, load]);

  function select(node?: SdTreeNode<T>) {
    if (node && (!enabled || disabled.has(node.id))) return;
    const next =
      node && selector ? toggleSelection(node, selected, selector, disabled, !found) : new Set<string>();
    if (!checked && !matchesSelection) setSelection(next);
    const selectedItems = selectedData(next);
    option?.onSelectedItemsChange?.(selectedItems);
    props.onSelectedItemsChange?.(selectedItems);
    if (node) {
      const event = { item: node.data, selectedItems, selected: next.has(node.id) };
      option?.onSelect?.(event);
      props.onSelectChange?.(event);
      props.onChoose?.(
        event,
        all.map((item) => item.data),
      );
    }
  }
  /** Open or close an item whose children are there. */
  function setOpen(node: SdTreeNode<T>, open: boolean) {
    if (filtering) {
      const ids = new Set(closedIds);
      if (open) ids.delete(node.id);
      else ids.add(node.id);
      setClosed({ by: filterKey, ids });
    } else {
      if (!expandedIds) setChanges((old) => new Map(old).set(node.id, open));
      const ids = new Set(
        expandedIds ?? [...nodes.values()].filter((item) => item.isExpanded).map((item) => item.id),
      );
      if (open) ids.add(node.id);
      else ids.delete(node.id);
      props.onExpandedIdsChange?.([...ids]);
    }
    const event = { item: node.data, expanded: open, node: { ...node, isExpanded: open } };
    if (open) {
      option?.onExpand?.(event);
      props.onExpandChange?.(event);
    } else {
      option?.onCollapse?.(event);
      props.onCollapseChange?.(event);
    }
  }
  /** The children of a lazy item are not there, or their last read failed. */
  const unread = (node: SdTreeNode<T>, now: { data: typeof data; filtering: boolean }) => {
    const branch = now.data.branches.get(node.id);
    return tree.loadType === 'lazy' && !now.filtering && (!branch?.items || 'error' in branch);
  };
  async function expand(id: string, signal?: AbortSignal): Promise<boolean> {
    const before = latest.current;
    const node = before.nodes.get(id);
    if (!node?.hasChildren) return false;
    if (unread(node, before)) {
      await before.load(node);
      // The children belong to a tree that is gone, or nobody waits for them.
      if (latest.current.data.source !== before.data.source) return false;
    }
    if (signal?.aborted) return false;
    const now = latest.current;
    const next = now.nodes.get(id);
    if (!next?.hasChildren || unread(next, now)) return false;
    if (!next.isExpanded) flushSync(() => now.setOpen(next, true));
    return true;
  }
  function toggle(node: SdTreeNode<T>, open: boolean) {
    if (!node.hasChildren || node.isLoading) return;
    if (unread(node, { data, filtering }) && (open || 'error' in (data.branches.get(node.id) ?? {})))
      void expand(node.id);
    else setOpen(node, open);
  }

  const rowOf = (id: string) =>
    Array.from(host.current?.querySelectorAll<HTMLElement>('[data-tree-node]') ?? []).find(
      (row) => row.dataset.treeNode === id,
    );
  function scrollTo(id: string) {
    const row = rowOf(id);
    const area = host.current && scrollArea(host.current);
    if (!row || !area) return;
    const box = area.getBoundingClientRect();
    const rect = row.getBoundingClientRect();
    // The bar for the selection covers the rows below it.
    const bar = host.current?.querySelector<HTMLElement>(':scope > .sd-tree__bar');
    const bottom = box.bottom - (bar?.offsetHeight ?? 0);
    if (rect.top < box.top) area.scrollTop -= box.top - rect.top;
    else if (rect.bottom > bottom) area.scrollTop += rect.bottom - bottom;
  }
  async function reveal(id: string): Promise<boolean> {
    revealing.current?.abort();
    const controller = new AbortController();
    revealing.current = controller;
    const { signal } = controller;
    await null;
    let path: readonly string[];
    const node = latest.current.nodes.get(id);
    if (node) {
      const parents: string[] = [];
      for (let parent = node.parent; parent; parent = parent.parent) parents.unshift(parent.id);
      path = parents;
    } else {
      if (tree.loadType !== 'lazy' || !tree.onResolvePath) return false;
      try {
        path = [...(await tree.onResolvePath(id, signal))];
      } catch (error) {
        if (!signal.aborted) props.onLoadError?.({ error });
        return false;
      }
    }
    for (const parent of path) if (!(await expand(parent, signal))) return false;
    if (signal.aborted || !latest.current.nodes.has(id)) return false;
    flushSync(() => setFocused(id));
    scrollTo(id);
    return true;
  }
  /** The item the user opened is on screen, so its id needs no `reveal`. */
  const opened = useRef<string>(null);
  const revealed = useRef<string>(null);
  const show = useRef(reveal);
  useLayoutEffect(() => {
    show.current = reveal;
  });
  const ready = !!data.items;
  useEffect(() => {
    if (activeId !== revealed.current) revealed.current = null;
    if (activeId === opened.current) return;
    if (!navigation || activeId === null || !ready || found || activeId === revealed.current) return;
    opened.current = null;
    void show.current(activeId).then((done) => {
      if (done && latest.current.activeId === activeId) revealed.current = activeId;
    });
  }, [activeId, navigation, ready, data.items, found]);
  function activate(node: SdTreeNode<T>) {
    revealing.current?.abort();
    opened.current = node.id;
    setFocused(node.id);
    if (props.activeId === undefined) setOwnActive(node.id);
    if (node.id !== activeId) props.onActiveIdChange?.(node.id);
    const event = { item: node.data, node };
    option?.onActivate?.(event);
    props.onActiveChange?.(event);
  }
  function focusNode(id: string) {
    const row = rowOf(id);
    if (!row) return false;
    setFocused(id);
    row.focus();
    return true;
  }
  /** The keys of a row. True when the tree used the key. */
  function move(index: number, key: string) {
    const line = lines[index];
    if (!line) return false;
    const { node, branch, open } = line;
    const to = (next: number) => {
      const id = lines[Math.max(0, Math.min(next, lines.length - 1))]?.node.id;
      return id !== undefined && focusNode(id);
    };
    switch (key) {
      case 'ArrowDown':
        return to(index + 1);
      case 'ArrowUp':
        return to(index - 1);
      case 'Home':
        return to(0);
      case 'End':
        return to(lines.length - 1);
      case 'ArrowRight':
        if (!branch) return false;
        if (!open) toggle(node, true);
        else if (lines[index + 1]?.node.parent?.id === node.id) to(index + 1);
        return true;
      case 'ArrowLeft':
        if (open) toggle(node, false);
        else if (node.parent) focusNode(node.parent.id);
        else return false;
        return true;
      default:
        return false;
    }
  }

  useImperativeHandle(ref, () => ({
    reload,
    retry: reload,
    filter: (value) => setQuery({ text: value?.trim() ?? '' }),
    clearSelection: () => select(),
    reveal,
    // A call from an effect comes before the tree is on screen.
    expand: (id) => Promise.resolve().then(() => expand(id)),
    collapse: (id) => {
      const node = nodes.get(id);
      if (node && (filtering ? !closedIds.has(id) && node.hasChildren : node.isExpanded))
        setOpen(node, false);
    },
    reloadNode: async (id) => {
      const node = loaded.nodes.get(id);
      if (node) await load(node, true);
    },
    focusNode,
  }));

  const countFormat = new Intl.NumberFormat(locale);
  function leaves(node: SdTreeNode<T>): [chosen: number, total: number] {
    if (!node.children.length) return [selected.has(node.id) ? 1 : 0, 1];
    return node.children.map(leaves).reduce(([a, b], [chosen, total]) => [a + chosen, b + total], [0, 0]);
  }
  function countOf(node: SdTreeNode<T>) {
    const { count } = node.treeItem;
    if (count != null)
      return Number.isFinite(count) && count >= 0 ? countFormat.format(Math.floor(count)) : undefined;
    if (!props.selectionCounts || !node.children.length) return;
    return leaves(node)
      .map((n) => countFormat.format(n))
      .join('/');
  }
  function content({ node, open }: (typeof lines)[number]) {
    const { id, data: item, treeItem, level, isLoading, hasChildren, loadError } = node;
    if (!template) return term ? <SdHighlight text={node.label} term={term} /> : node.label;
    return template({
      $implicit: item,
      item,
      node,
      treeItem,
      level,
      selected: selected.has(id),
      expanded: open,
      loading: isLoading,
      hasChildren,
      isLeaf: !hasChildren,
      loadError,
      toggle: () => toggle(node, !open),
      select: () => select(node),
      retry: () => toggle(node, true),
    });
  }
  const connectors = (option?.showLines ?? props.showLines) ? treeConnectors(lines) : undefined;
  const actions = enabled
    ? (selector?.actions ?? []).filter(
        ({ hidden }) => !(typeof hidden === 'function' ? hidden(values) : hidden),
      )
    : [];
  const message =
    typeof selector?.message === 'function'
      ? selector.message(values)
      : selector?.message || t('core.component.tree.selected-count', { count: values.length });
  const state = { searching: !!term, text: term };
  return (
    <div
      ref={host}
      className="sd-tree"
      data-autoid={autoId}
      style={{ '--sd-tree-indent-size': `${tree.indentSize ?? 20}px` } as CSSProperties}
    >
      {data.failed ? (
        <div className="sd-tree__state" role="alert" data-error="">
          <GlyphCircleAlert aria-hidden="true" />
          <span>{t('core.component.tree.load-error')}</span>
          <SdButton type="outline" size="sm" title={t('core.component.tree.retry')} onClick={reload} />
        </div>
      ) : !data.items ? (
        <div className="sd-tree__state" role="status">
          <GlyphLoading aria-hidden="true" />
          <span className="sd-tree__hidden">{t('core.component.data-state.loading.title')}</span>
        </div>
      ) : !lines.length ? (
        <div className="sd-tree__state" role="status" aria-busy={search.pending || undefined}>
          {emptyTemplate
            ? emptyTemplate(state)
            : term
              ? t('core.component.tree.no-match', { text: term })
              : t('core.component.tree.empty')}
        </div>
      ) : (
        <div
          className="sd-tree__rows"
          role="tree"
          aria-label={ariaName(props) ?? ariaName(option ?? {})}
          aria-multiselectable={(enabled && !single && !navigation) || undefined}
          aria-busy={search.pending || undefined}
        >
          {lines.map((line, index) => {
            const { node } = line;
            const { id } = node;
            const branch = data.branches.get(id);
            return (
              <TreeRow<T>
                key={id}
                line={line}
                failed={!found && !!branch && 'error' in branch}
                current={id === current}
                active={navigation && id === activeId}
                navigation={navigation}
                choice={
                  enabled
                    ? {
                        single,
                        checked: selected.has(id),
                        partial: partial.has(id),
                        disabled: disabled.has(id),
                      }
                    : undefined
                }
                muted={!!result && !result.matched.has(id)}
                connectors={connectors?.get(id)}
                count={countOf(node)}
                commands={commands.filter(
                  ({ hidden }) => !(typeof hidden === 'function' ? hidden(node.data) : hidden),
                )}
                custom={!!template}
                autoId={autoId}
                onToggle={() => toggle(node, !line.open)}
                onSelect={() => select(node)}
                onActivate={() => activate(node)}
                onFocus={() => setFocused(id)}
                onMove={(key) => move(index, key)}
              >
                {content(line)}
              </TreeRow>
            );
          })}
        </div>
      )}
      {values.length > 0 && actions.length > 0 && (
        <SelectionBar
          message={message}
          actions={actions}
          items={values}
          autoId={autoId}
          onClear={() => select()}
        />
      )}
    </div>
  );
}
