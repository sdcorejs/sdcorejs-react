import { createContext, useLayoutEffect, useState, type ReactNode } from 'react';

/** The query string of the page, as the components with `syncQueryParams` see it. */
export interface QueryStore {
  get(): string;
  /** Replace the query string of the current history entry. */
  set(search: string): void;
  /** Hear of changes made by someone else. */
  subscribe(listener: () => void): () => void;
}

const browser: QueryStore = {
  get: () => (typeof window === 'undefined' ? '' : window.location.search),
  set(search) {
    const { pathname, hash } = window.location;
    // Keep the router state of the entry. Only the query changes, and Back does not step through it.
    window.history.replaceState(window.history.state, '', pathname + search + hash);
  },
  subscribe(listener) {
    window.addEventListener('popstate', listener);
    return () => window.removeEventListener('popstate', listener);
  },
};
export const QueryContext = createContext<QueryStore>(browser);

const normal = (search: string) => new URLSearchParams(search).toString();

/** A store for a query string the application owns. A router reports back every change it is asked for. */
export function createQueryStore(initial: string) {
  let current = initial;
  let replace: ((search: string) => void) | undefined;
  let sent: string[] = [];
  const listeners = new Set<() => void>();
  const store: QueryStore = {
    get: () => current,
    set(search) {
      // Two components can write before the router renders. The second one starts from the first change.
      current = search;
      sent.push(normal(search));
      replace?.(search);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  function receive(search: string) {
    const echo = sent.indexOf(normal(search));
    if (echo >= 0) {
      sent = sent.slice(echo + 1);
      return;
    }
    if (normal(search) === normal(current)) return;
    sent = [];
    current = search;
    for (const listener of [...listeners]) listener();
  }
  const connect = (onReplace: (search: string) => void) => {
    replace = onReplace;
  };
  return { store, receive, connect };
}

export interface SdNavigationProviderProps {
  /** The query string of the current address, for example `location.search` of the router. */
  search: string;
  /** Replace the query string without a new history entry. It starts with a question mark, or is empty. */
  onReplace: (search: string) => void;
  children?: ReactNode;
}

/**
 * Connect `syncQueryParams` to the router of the application. Without it the components use the browser history, and
 * follow Back and Forward but not an address the router changes.
 */
export function SdNavigationProvider({ search, onReplace, children }: SdNavigationProviderProps) {
  const [{ store, receive, connect }] = useState(() => createQueryStore(search));
  useLayoutEffect(() => connect(onReplace), [connect, onReplace]);
  useLayoutEffect(() => receive(search), [receive, search]);
  return <QueryContext.Provider value={store}>{children}</QueryContext.Provider>;
}
