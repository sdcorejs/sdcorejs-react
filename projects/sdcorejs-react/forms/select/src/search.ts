import { useEffect, useMemo, useRef, useState } from 'react';
import { Utilities } from '@sdcorejs/utils/fns';
import { sdIsEmpty } from '../../../utilities/data-state/index.js';
import type { SdSearch, SdSearchReadState, SdSelectValue } from './select.types.js';

type Channel = SdSearchReadState['channels']['VALUE'];
type Key = string | number | boolean;
type Request<T> = { loader: SdSearch<T>; key: string; cache: Map<string, T[]> };
interface Result<T> {
  request: Request<T>;
  rows: T[];
  state: Channel;
}

function useChannel<T>(
  operation: Channel['operation'],
  loader: SdSearch<T> | undefined,
  key: string | undefined,
  cache: Map<string, T[]>,
) {
  const request = useMemo(
    () => (loader && key !== undefined ? { loader, key, cache } : undefined),
    [loader, key, cache],
  );
  const [result, setResult] = useState<Result<T>>();
  const active = useRef<(() => Promise<void>) | undefined>(undefined);
  useEffect(() => {
    if (!request) return;
    let current = true;
    let pending = false;
    const run = async () => {
      if (pending || !current) return;
      pending = true;
      try {
        const rows = request.cache.get(request.key) ?? (await request.loader(JSON.parse(request.key)));
        if (!current) return;
        request.cache.set(request.key, rows);
        setResult({ request, rows, state: { operation, status: rows.length ? 'ready' : 'empty' } });
      } catch (error) {
        if (current) setResult({ request, rows: [], state: { operation, status: 'error', error } });
      } finally {
        pending = false;
      }
    };
    active.current = run;
    // Deferring even VALUE by a microtask prevents duplicate reads under Strict Mode.
    const timer = operation === 'SEARCH' ? setTimeout(run, 500) : undefined;
    if (operation === 'VALUE') void Promise.resolve().then(run);
    return () => {
      current = false;
      clearTimeout(timer);
      active.current = undefined;
    };
  }, [request, operation]);
  const resolved = result?.request === request ? result : undefined;
  const state = useMemo<Channel>(
    () => resolved?.state ?? { operation, status: request ? 'loading' : 'idle' },
    [resolved, operation, request],
  );
  async function retry() {
    if (state.status !== 'error') return;
    setResult(undefined);
    await active.current?.();
  }
  return { state, rows: resolved?.rows, retry };
}

/** Resolve labels separately from text matches. A failed label lookup survives a successful search. */
export function useSelectionSource<T>(
  props: {
    items?: readonly T[] | null | SdSearch<T>;
    valueField?: string;
    displayField?: string;
    disabledField?: string;
    model?: SdSelectValue;
    cacheChecksum?: unknown;
    onSdReadStateChange?: (state: SdSearchReadState) => void;
  },
  searchText: string,
  open: boolean,
) {
  const { items, valueField, displayField, disabledField, model, cacheChecksum } = props;
  const loader = typeof items === 'function' ? items : undefined;
  const context = useMemo(
    () => ({ loader, cacheChecksum, valueField, displayField, cache: new Map<string, T[]>() }),
    [loader, cacheChecksum, valueField, displayField],
  );
  const value = useChannel(
    'VALUE',
    loader,
    valueField && !sdIsEmpty(model) ? JSON.stringify({ type: 'VALUE', value: model }) : undefined,
    context.cache,
  );
  const search = useChannel(
    'SEARCH',
    loader,
    open ? JSON.stringify({ type: 'SEARCH', searchText }) : undefined,
    context.cache,
  );
  const readState = useMemo<SdSearchReadState>(() => {
    const chosen =
      value.state.status === 'error' || search.state.status === 'idle' ? value.state : search.state;
    return { ...chosen, channels: { VALUE: value.state, SEARCH: search.state } };
  }, [value.state, search.state]);
  const callback = useRef(props.onSdReadStateChange);
  useEffect(() => {
    callback.current = props.onSdReadStateChange;
  }, [props.onSdReadStateChange]);
  useEffect(() => {
    if (loader) callback.current?.(readState);
  }, [loader, readState]);
  const loading = search.state.status === 'loading' || value.state.status === 'loading';
  const retryRead = value.state.status === 'error' ? value.retry : search.retry;
  const itemValue = (item: T): unknown => (valueField ? Utilities.getNestedValue(item, valueField) : item);
  const itemDisplay = (item: T) =>
    String((displayField ? Utilities.getNestedValue(item, displayField) : item) ?? '');
  const itemDisabled = (item: T) => !!disabledField && !!Utilities.getNestedValue(item, disabledField);
  const raw = typeof items === 'function' ? search.rows : items;
  const index = new Map<Key, T>();
  const rows = new Map<Key, T>();
  for (const item of value.rows ?? []) {
    const key = itemValue(item);
    if (isKey(key)) index.set(key, item);
  }
  for (const item of raw ?? []) {
    if (item == null) continue;
    const key = itemValue(item);
    if (!isKey(key) || rows.has(key)) continue;
    rows.set(key, item);
    index.set(key, item);
  }
  const keys: Key[] = model == null || model === '' ? [] : Array.isArray(model) ? model : [model];
  function resolve(keys: Key[]) {
    const selected: T[] = [];
    for (const key of keys) {
      const item = index.get(key);
      if (item !== undefined) selected.push(item);
    }
    return selected;
  }
  const displayFor = (key: Key) => {
    const item = index.get(key);
    return item === undefined ? String(key) : itemDisplay(item);
  };
  return {
    loader,
    rows,
    index,
    keys,
    resolve,
    selectedItems: resolve(keys),
    display: keys.map(displayFor).join(', '),
    displayFor,
    itemValue,
    itemDisplay,
    itemDisabled,
    readState,
    retryRead,
    loading,
  };
}

function isKey(value: unknown): value is Key {
  return typeof value === 'string' || typeof value === 'boolean' || typeof value === 'number';
}
