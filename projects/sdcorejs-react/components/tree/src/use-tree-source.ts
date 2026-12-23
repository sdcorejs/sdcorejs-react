import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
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
interface Read<T> {
  task?: Promise<SdTreeItem<T>[] | undefined>;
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
  const pending = useRef(new Map<string, Read<T>>());
  const report = useRef(onError);
  useLayoutEffect(() => {
    report.current = onError;
  }, [onError]);
  useLayoutEffect(() => {
    let active = true;
    pending.current = new Map();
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
      pending.current = new Map();
    };
  }, [source]);
  /**
   * Read the children of a lazy item. A second call joins a read that runs, unless `again` asks for a new one. The tree on
   * screen has the children when the promise settles. Undefined after a failure or when the source was replaced.
   */
  function load(node: SdTreeNode<T>, again = false): Promise<SdTreeItem<T>[] | undefined> {
    const reads = pending.current;
    const item = node.treeItem;
    if (!loader || !isLazy(item)) return Promise.resolve(undefined);
    const running = reads.get(node.id);
    if (running?.task && !again) return running.task;
    const own: Read<T> = {};
    reads.set(node.id, own);
    const outdated = () => pending.current !== reads || reads.get(node.id) !== own;
    /** Children that were read before stay until there are new ones. */
    function publish(branch: Branch<T>) {
      setData((previous) => {
        const known = previous.branches.get(node.id)?.items;
        const next = known ? { items: known, ...branch } : branch;
        return { ...previous, branches: new Map(previous.branches).set(node.id, next) };
      });
    }
    async function read(load: NonNullable<typeof loader>, lazy: SdTreeItemLazy<T>) {
      publish({ loading: true });
      try {
        const children = await load(lazy);
        if (!Array.isArray(children)) throw new TypeError('Expected child items.');
        if (outdated()) return;
        flushSync(() => publish({ items: children }));
        return children;
      } catch (error) {
        if (outdated()) return;
        flushSync(() => publish({ error }));
        report.current?.({ item: node.data, error });
      } finally {
        if (reads.get(node.id) === own) reads.delete(node.id);
      }
    }
    own.task = read(loader, item);
    return own.task;
  }
  return { data, load, reload: () => setRevision((n) => n + 1) };
}
function isLazy<T>(item: SdTreeItem<T>): item is SdTreeItemLazy<T> {
  return item.children === undefined;
}
