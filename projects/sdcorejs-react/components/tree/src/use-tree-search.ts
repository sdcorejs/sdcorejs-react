// Adapted from SDCoreJS Angular v19 at 085d4788d (components/tree/src/tree.component.ts, filter), MIT.
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { SdTreeOption, SdTreeProps } from './tree.types.js';
import { mergeSearch, type TreeSearch } from './tree-data.js';

const waitMs = 300;

interface State<T> {
  /** The last search that ended. */
  request?: object;
  result?: TreeSearch<T>;
  /** Data of items that were found and may be selected, also after the search ended. */
  seen: ReadonlyMap<string, T>;
}

/**
 * Search through `tree.onSearch`. Each `request` waits a moment, aborts the one before it, and its result replaces the
 * tree. A failure keeps the last result.
 */
export function useTreeSearch<T>({
  tree,
  request,
  selected,
  onError,
  onPending,
}: {
  tree: SdTreeOption<T>;
  request: { text: string };
  /** The selected ids at the moment. */
  selected: RefObject<ReadonlySet<string>>;
  onError: SdTreeProps<T>['onLoadError'];
  onPending: SdTreeProps<T>['onSearchPendingChange'];
}) {
  const onSearch = tree.loadType === 'lazy' ? tree.onSearch : undefined;
  const remote = !!onSearch;
  const active = remote && !!request.text;
  const [state, setState] = useState<State<T>>({ seen: new Map() });
  if (!active && state.result) setState({ seen: state.seen });
  const latest = useRef({ onSearch, onError, onPending });
  useLayoutEffect(() => {
    latest.current = { onSearch, onError, onPending };
  });
  useEffect(() => {
    if (!active) return;
    const { text } = request;
    const controller = new AbortController();
    const { signal } = controller;
    async function run() {
      let result: TreeSearch<T> | undefined;
      try {
        const results = await latest.current.onSearch?.(text, signal);
        if (results) result = mergeSearch(text, results);
      } catch (error) {
        if (!signal.aborted) latest.current.onError?.({ error });
      }
      if (signal.aborted) return;
      const chosen = selected.current;
      setState((previous) => {
        if (!result) return { ...previous, request };
        const seen = new Map([...previous.seen].filter(([id]) => chosen.has(id)));
        for (const items of [result.roots, ...result.children.values()])
          for (const item of items) seen.set(item.id, item.data);
        return { request, result, seen };
      });
    }
    const timer = setTimeout(() => void run(), waitMs);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [active, request, selected]);
  const pending = active && state.request !== request;
  const reported = useRef(false);
  useEffect(() => {
    if (reported.current === pending) return;
    reported.current = pending;
    latest.current.onPending?.(pending);
  }, [pending]);
  return { remote, pending, result: active ? state.result : undefined, seen: state.seen };
}
