import { useContext, useEffect, useLayoutEffect, useReducer, useRef } from 'react';
import { QueryContext, type QueryStore } from './navigation.js';

export interface QueryParamState {
  /** Parameter name. Undefined turns the binding off. */
  name?: string;
  /** Current state. Null is the default and removes the parameter. */
  value: string | null;
  /** False until the state can be read from the page, for example before the first tab exists. */
  ready?: boolean;
  /** Changes when a missing target may have appeared. */
  version?: unknown;
  /**
   * Return 'later' for a valid value whose target is not on the page yet. It stays in the URL. After any other value the
   * URL follows the state again, so a value that changes nothing is replaced.
   */
  apply: (value: string) => 'later' | void;
}

export const readQueryParam = (store: QueryStore, name: string) => new URLSearchParams(store.get()).get(name);

function write(store: QueryStore, name: string, value: string | null) {
  const params = new URLSearchParams(store.get());
  if (params.get(name) === value) return;
  if (value === null) params.delete(name);
  else params.set(name, value);
  const search = params.toString();
  store.set(search && '?' + search);
}

/**
 * Keep one state in the query string, so a copied link opens the same view. The URL wins when the
 * page opens and on Back or Forward. After that the state wins.
 */
export function useQueryParamState({ name, value, ready = true, version, apply }: QueryParamState) {
  const store = useContext(QueryContext);
  const latest = useRef({ value, apply });
  useLayoutEffect(() => {
    latest.current = { value, apply };
  });
  // Write after the applied value is in the state. Writing at once would remove the parameter for a moment.
  const [applied, settle] = useReducer((count: number) => count + 1, 0);
  const opened = useRef<string>(undefined);
  const waiting = useRef<{ value: string | null }>(undefined);
  useEffect(() => {
    if (!name || !ready) return;
    const first = opened.current !== name;
    const retry = waiting.current?.value === value && !!waiting.current;
    opened.current = name;
    waiting.current = undefined;
    const target = readQueryParam(store, name);
    if ((first || retry) && target !== null && target !== value) {
      if (latest.current.apply(target) === 'later') waiting.current = { value };
      else settle();
      return;
    }
    write(store, name, value);
  }, [store, name, value, ready, version, applied]);
  useEffect(() => {
    if (!name || !ready) return;
    const follow = () => {
      const target = readQueryParam(store, name);
      const current = latest.current;
      if (target === null || target === current.value) write(store, name, current.value);
      else if (current.apply(target) !== 'later') settle();
    };
    return store.subscribe(follow);
  }, [store, name, ready]);
}
