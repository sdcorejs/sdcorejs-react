import { useEffect, useLayoutEffect, useRef } from 'react';

export interface QueryParamState {
  /** Parameter name. Undefined turns the binding off. */
  name?: string;
  /** Current state. Null is the default and removes the parameter. */
  value: string | null;
  /** False until the state can be read from the page, for example before the first tab exists. */
  ready?: boolean;
  /** Changes when a missing target may have appeared. */
  version?: unknown;
  /** Return 'later' for a valid value whose target is not on the page yet. It stays in the URL. */
  apply: (value: string) => 'later' | void;
}

const read = (name: string) => new URLSearchParams(window.location.search).get(name);

function write(name: string, value: string | null) {
  if (read(name) === value) return;
  const url = new URL(window.location.href);
  if (value === null) url.searchParams.delete(name);
  else url.searchParams.set(name, value);
  // Keep the router state of the entry. Only the query changes, and Back does not step through it.
  window.history.replaceState(window.history.state, '', url);
}

/**
 * Keep one state in the query string, so a copied link opens the same view. The URL wins when the
 * page opens and on Back or Forward. After that the state wins.
 */
export function useQueryParamState({ name, value, ready = true, version, apply }: QueryParamState) {
  const latest = useRef({ value, apply });
  useLayoutEffect(() => {
    latest.current = { value, apply };
  });
  const opened = useRef<string>(undefined);
  const waiting = useRef<{ value: string | null }>(undefined);
  useEffect(() => {
    if (!name || !ready) return;
    const first = opened.current !== name;
    const retry = waiting.current?.value === value && !!waiting.current;
    opened.current = name;
    waiting.current = undefined;
    const target = read(name);
    if ((first || retry) && target !== null && target !== value) {
      if (latest.current.apply(target) === 'later') {
        waiting.current = { value };
        return;
      }
    }
    write(name, value);
  }, [name, value, ready, version]);
  useEffect(() => {
    if (!name || !ready) return;
    const follow = () => {
      const target = read(name);
      const current = latest.current;
      if (target !== null && target !== current.value) current.apply(target);
      else write(name, current.value);
    };
    window.addEventListener('popstate', follow);
    return () => window.removeEventListener('popstate', follow);
  }, [name, ready]);
}
