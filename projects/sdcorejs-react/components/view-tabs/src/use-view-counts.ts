import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSdI18n } from '../../../core/index.js';
import { ViewTabCountQueue } from './view-tabs.count-queue.js';
import { fullCount } from './view-tabs.format.js';
import type { SdViewTab, SdViewTabCount, SdViewTabCountFn } from './view-tabs.model.js';
import { viewQueryKey } from './view-tabs.query.js';

interface CountEntry {
  /** Query the count belongs to. */
  readonly query: string;
  /** Run that found it. A failed count of an earlier run is tried again. */
  readonly run: string;
  readonly value: number | 'error';
}

/** Counts of the views, from `counts` or through `count`. A known number stays while a new one is on its way. */
export function useViewCounts<T>(
  views: readonly SdViewTab<T>[],
  counts: Readonly<Record<string, SdViewTabCount>> | undefined,
  count: SdViewTabCountFn<T> | undefined,
) {
  const [round, again] = useState(0);
  const queries = views.map((view) => [view.id, viewQueryKey(view.query)] as const);
  // The same views in a new array do not count again.
  const run = JSON.stringify([round, queries]);
  const [found, change] = useState<ReadonlyMap<string, CountEntry>>(new Map());
  const latest = useRef({ views, count, found });
  useLayoutEffect(() => {
    latest.current = { views, count, found };
  });
  const counted = useRef(round);
  const active = !counts && !!count;
  useEffect(() => {
    if (!active) return;
    const { views, found } = latest.current;
    const forced = counted.current !== round;
    counted.current = round;
    const byId = new Map(views.map((view) => [view.id, viewQueryKey(view.query)]));
    const queue = new ViewTabCountQueue((id, value) => {
      const entry = { query: byId.get(id)!, run, value };
      change((found) => new Map(found).set(id, entry));
    });
    queue.add(
      views
        .filter((view) => {
          const entry = found.get(view.id);
          return forced || entry?.query !== byId.get(view.id) || typeof entry?.value !== 'number';
        })
        .map((view) => ({ id: view.id, run: (signal) => latest.current.count!(view, signal) })),
    );
    return () => queue.abort();
  }, [active, run, round]);
  const shown: Record<string, SdViewTabCount> = {};
  if (active)
    for (const [id, query] of queries) {
      const entry = found.get(id);
      const usable = entry?.query === query && (typeof entry.value === 'number' || entry.run === run);
      shown[id] = usable ? entry.value : 'loading';
    }
  return { counts: counts ?? shown, refresh: () => again((round) => round + 1) };
}

/** Text for a live region: numbers that changed, at most once a second. */
export function useCountNews(
  views: readonly { readonly id: string; readonly label: string }[],
  counts: Readonly<Record<string, SdViewTabCount>>,
): string {
  const { t, locale } = useSdI18n();
  const [news, tell] = useState('');
  const numbers = useMemo(
    () =>
      new Map(
        Object.entries(counts).filter((entry): entry is [string, number] => typeof entry[1] === 'number'),
      ),
    [counts],
  );
  const state = useRef({
    known: new Map<string, number>(),
    changed: new Map<string, number>(),
    timer: undefined as ReturnType<typeof setTimeout> | undefined,
  });
  const say = useRef<(changed: ReadonlyMap<string, number>) => string>(() => '');
  useLayoutEffect(() => {
    say.current = (changed) =>
      views
        .filter((view) => changed.has(view.id))
        .map((view) =>
          t('core.component.view-tabs.count.label', {
            label: view.label,
            count: fullCount(changed.get(view.id)!, locale),
          }),
        )
        .join('; ');
  });
  useEffect(() => {
    const { known, changed } = state.current;
    for (const [id, value] of numbers) {
      const before = known.get(id);
      known.set(id, value);
      if (before !== undefined && before !== value) changed.set(id, value);
    }
    if (!changed.size) return;
    state.current.timer ??= setTimeout(() => {
      state.current.timer = undefined;
      const text = say.current(changed);
      changed.clear();
      if (text) tell(text);
    }, 1000);
  }, [numbers]);
  useEffect(() => {
    const { current } = state;
    return () => {
      clearTimeout(current.timer);
      current.timer = undefined;
    };
  }, []);
  return news;
}
