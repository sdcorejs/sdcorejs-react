import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Utilities } from '@sdcorejs/utils/fns';
import { sdIsEmpty } from '../../../utilities/data-state/index.js';
import { combineReadStates, type SdReadState } from '../../../utilities/read-state/index.js';
import type { SdSearch, SdSearchReq, SdSearchReadState, SdSelectValue } from './select.types.js';

type Key = string | number | boolean;
interface Cache<T> {
  pages: Map<string, T[]>;
  records: Map<Key, T>;
  valueField?: string;
}
type Request<T> = { loader: SdSearch<T>; key: string; cache: Cache<T> };
interface Result<T> {
  request: Request<T>;
  rows: T[];
  state: SdReadState;
  retry?: () => Promise<void>;
}

// Supported checksums compare by content across renders. Opaque tokens keep identity semantics.
function checksumOf(value: unknown) {
  try {
    return Utilities.canonicalStringify(value);
  } catch {
    return value;
  }
}

function cachedRows<T>({ cache, key }: Request<T>, args: SdSearchReq<Key>) {
  const page = cache.pages.get(key);
  if (page || args.type !== 'VALUE' || args.value === undefined) return page;
  const keys = Array.isArray(args.value) ? args.value : [args.value];
  const rows: T[] = [];
  for (const id of keys) {
    const row = cache.records.get(id);
    if (row === undefined) return undefined;
    rows.push(row);
  }
  return rows;
}

// Only an accepted network response may refresh a label. Revisiting a cached page cannot roll it back.
function remember<T>({ cache, key }: Request<T>, rows: T[]) {
  cache.pages.set(key, rows);
  if (!cache.valueField) return;
  for (const row of rows) {
    if (row == null) continue;
    const id = Utilities.getNestedValue(row, cache.valueField);
    if (isKey(id)) cache.records.set(id, row);
  }
}

const idleRetry = () => Promise.resolve();

function useChannel<T>(
  operation: SdReadState['operation'],
  loader: SdSearch<T> | undefined,
  key: string | undefined,
  cache: Cache<T>,
) {
  const request = useMemo(
    () => (loader && key !== undefined ? { loader, key, cache } : undefined),
    [loader, key, cache],
  );
  const [result, setResult] = useState<Result<T>>();
  useLayoutEffect(() => {
    if (!request) return;
    let current = true;
    let pending = false;
    const run = async (retry = false) => {
      if (pending || !current) return;
      pending = true;
      try {
        const args: SdSearchReq<Key> = JSON.parse(request.key);
        const hit = retry ? undefined : cachedRows(request, args);
        const rows = hit ?? (await request.loader(args)) ?? [];
        if (!current) return;
        if (!hit) remember(request, rows);
        setResult({ request, rows, state: { operation, status: rows.length ? 'ready' : 'empty' } });
      } catch (error) {
        if (!current) return;
        // Retry belongs only to this failure. A saved callback must not start a later read.
        let used = false;
        async function retryRead() {
          if (used || !current) return;
          used = true;
          setResult(undefined);
          await run(true);
        }
        setResult({ request, rows: [], state: { operation, status: 'error', error }, retry: retryRead });
      } finally {
        pending = false;
      }
    };
    // Deferring even VALUE by a microtask prevents duplicate reads under Strict Mode.
    const timer = operation === 'SEARCH' ? setTimeout(() => void run(), 500) : undefined;
    if (operation === 'VALUE') void Promise.resolve().then(() => run());
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [request, operation]);
  const resolved = result?.request === request ? result : undefined;
  const state = useMemo<SdReadState>(
    () => Object.freeze<SdReadState>(resolved?.state ?? { operation, status: request ? 'loading' : 'idle' }),
    [resolved, operation, request],
  );
  return { state, rows: resolved?.rows, retry: resolved?.retry ?? idleRetry };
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
    onReadStateChange?: (state: SdSearchReadState) => void;
  },
  searchText: string,
  open: boolean,
  /** What to show for a value without a label. A value is often an internal id that says nothing to a reader. */
  missing?: { notFound: string; unavailable: string },
) {
  const { items, valueField, displayField, disabledField, model, cacheChecksum } = props;
  const loader = typeof items === 'function' ? items : undefined;
  const checksum = loader ? checksumOf(cacheChecksum) : undefined;
  const context = useMemo(
    () => ({
      loader,
      checksum,
      valueField,
      displayField,
      pages: new Map<string, T[]>(),
      records: new Map<Key, T>(),
    }),
    [loader, checksum, valueField, displayField],
  );
  const value = useChannel(
    'VALUE',
    loader,
    valueField && !sdIsEmpty(model) ? JSON.stringify({ type: 'VALUE', value: model }) : undefined,
    context,
  );
  const search = useChannel(
    'SEARCH',
    loader,
    open ? JSON.stringify({ type: 'SEARCH', searchText }) : undefined,
    context,
  );
  const readState = useMemo(() => combineReadStates(value.state, search.state), [value.state, search.state]);
  const callback = useRef(props.onReadStateChange);
  useEffect(() => {
    callback.current = props.onReadStateChange;
  }, [props.onReadStateChange]);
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
  for (const item of raw ?? []) {
    if (item == null) continue;
    const key = itemValue(item);
    if (!isKey(key) || rows.has(key)) continue;
    const current = context.records.get(key) ?? item;
    rows.set(key, current);
    index.set(key, current);
  }
  const keys: Key[] = model == null || model === '' ? [] : Array.isArray(model) ? model : [model];
  for (const key of keys) {
    const item = context.records.get(key);
    if (item !== undefined) index.set(key, item);
  }
  function resolve(keys: Key[]) {
    const selected: T[] = [];
    for (const key of keys) {
      const item = index.get(key);
      if (item !== undefined) selected.push(item);
    }
    return selected;
  }
  const labelled = !!valueField && !!displayField && valueField !== displayField;
  const displayFor = (key: Key) => {
    const item = index.get(key);
    if (item !== undefined) return itemDisplay(item);
    if (!missing || !labelled) return String(key);
    if (items == null || value.state.status === 'loading') return '…';
    return value.state.status === 'error' ? missing.unavailable : missing.notFound;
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
