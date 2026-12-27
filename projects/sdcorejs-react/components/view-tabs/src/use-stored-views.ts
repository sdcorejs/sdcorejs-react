import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { SdViewTab, SdViewTabStore, SdViewTabStoreErrorEvent } from './view-tabs.model.js';

/** Whose views are shown. A new object when the store or the key changes. */
export interface ViewScope<T> {
  readonly store: SdViewTabStore<T>;
  readonly key: string | undefined;
}
interface Stored<T> {
  readonly scope: ViewScope<T>;
  readonly views: readonly SdViewTab<T>[];
  readonly state: 'idle' | 'loading' | 'ready' | 'error';
}

/** The views of the user from the store. Answers for an earlier store or key are dropped. */
export function useStoredViews<T>(
  store: SdViewTabStore<T>,
  key: string | undefined,
  onError: (event: SdViewTabStoreErrorEvent) => void,
) {
  const scope = useMemo<ViewScope<T>>(() => ({ store, key }), [store, key]);
  const [stored, change] = useState<Stored<T>>();
  const [round, again] = useState(0);
  const shown: Stored<T> =
    stored?.scope === scope ? stored : { scope, views: [], state: scope.key ? 'loading' : 'idle' };
  const current = useRef<ViewScope<T>>(undefined);
  const report = useRef(onError);
  useLayoutEffect(() => {
    report.current = onError;
  });
  useLayoutEffect(() => {
    current.current = scope;
    return () => {
      current.current = undefined;
    };
  }, [scope]);
  useEffect(() => {
    const { store, key } = scope;
    if (!key) return;
    const controller = new AbortController();
    const { signal } = controller;
    void Promise.resolve()
      .then(() => store.list(key, signal))
      .then(
        (views) => {
          if (signal.aborted) return;
          const known = (Array.isArray(views) ? views : []) as readonly SdViewTab<T>[];
          change({
            scope,
            state: 'ready',
            views: known.filter((view) => !!view?.id && typeof view.id === 'string'),
          });
        },
        (error: unknown) => {
          if (signal.aborted) return;
          change({ scope, state: 'error', views: [] });
          report.current({ action: 'list', error });
        },
      );
    return () => controller.abort();
  }, [scope, round]);
  return {
    scope,
    views: shown.views,
    state: shown.state,
    isCurrent: (scope: ViewScope<T>) => current.current === scope,
    /** Change the list on the page after the store has done the same. */
    update: (next: (views: readonly SdViewTab<T>[]) => readonly SdViewTab<T>[]) =>
      change((stored) => (stored?.scope === scope ? { ...stored, views: next(stored.views) } : stored)),
    reload() {
      change((stored) => (stored?.scope === scope && scope.key ? { ...stored, state: 'loading' } : stored));
      again((round) => round + 1);
    },
  };
}
