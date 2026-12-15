import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type {
  SdTreeDataSource,
  SdTreeItem,
  SdTreeItemLazy,
  SdTreeNode,
  SdTreeOption,
  SdTreeProps,
} from './tree.types.js';
import type { Branch } from './tree-data.js';

function start<T>(source: SdTreeDataSource<SdTreeItem<T>>) {
  return {
    items: typeof source === 'function' ? undefined : source,
    failed: false,
    branches: new Map<string, Branch<T>>(),
  };
}
/** A replacement source owns a fresh cache and invalidates pending root and child reads. */
export function useTreeSource<T>(
  items: SdTreeDataSource<SdTreeItem<T>>,
  tree: SdTreeOption<T>,
  onError: SdTreeProps<T>['onLoadError'],
) {
  const [revision, setRevision] = useState(0);
  const loader = tree.loadType === 'lazy' ? tree.onExpandChildren : undefined;
  const source = useMemo(() => ({ items, loader, revision }), [items, loader, revision]);
  const [data, setData] = useState(() => ({ ...start(items), source }));
  if (data.source !== source) setData({ ...start(items), source });
  const pending = useRef(new Set<string>());
  const report = useRef(onError);
  useLayoutEffect(() => {
    report.current = onError;
  }, [onError]);
  useLayoutEffect(() => {
    let active = true;
    pending.current = new Set();
    if (typeof source.items === 'function') {
      const read = source.items;
      void Promise.resolve().then(async () => {
        if (!active) return;
        try {
          const roots = await read();
          if (!Array.isArray(roots)) throw new TypeError('Expected root items.');
          if (active) setData((previous) => ({ ...previous, items: roots }));
        } catch (error) {
          if (!active) return;
          setData((previous) => ({ ...previous, failed: true }));
          report.current?.({ error });
        }
      });
    }
    return () => {
      active = false;
      pending.current = new Set();
    };
  }, [source]);
  async function load(node: SdTreeNode<T>) {
    const batch = pending.current;
    const item = node.treeItem;
    if (!loader || !isLazy(item) || !node.hasChildren || batch.has(node.id)) return;
    batch.add(node.id);
    function publish(branch: Branch<T>) {
      setData((previous) => ({ ...previous, branches: new Map(previous.branches).set(node.id, branch) }));
    }
    publish({ loading: true });
    try {
      const children = await loader(item);
      if (!Array.isArray(children)) throw new TypeError('Expected child items.');
      if (pending.current !== batch) return;
      publish({ items: children });
      return children;
    } catch (error) {
      if (pending.current !== batch) return;
      publish({ error });
      report.current?.({ item: node.data, error });
    } finally {
      batch.delete(node.id);
    }
  }
  return { data, load, reload: () => setRevision((n) => n + 1) };
}
function isLazy<T>(item: SdTreeItem<T>): item is SdTreeItemLazy<T> {
  return item.children === undefined;
}
