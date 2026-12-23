import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';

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

/** What a component asks of the router with an address. */
export interface SdNavigateOptions {
  /** Do not add a step to the history. */
  readonly replace?: boolean;
  /** State of the new history entry. */
  readonly state?: unknown;
}

/** The router of the application, as links and menus see it. */
export interface Navigation {
  /** The current address: path, query and fragment. */
  readonly url: string;
  /** Undefined without a router. The browser then loads the page of a link. */
  readonly navigate?: (url: string, options?: SdNavigateOptions) => void;
  /** What a link shows for an address, for a router below a base path. */
  readonly createHref?: (url: string) => string;
}
const NavigationContext = createContext<Navigation | null>(null);

const page = {
  subscribe(listener: () => void) {
    window.addEventListener('popstate', listener);
    window.addEventListener('hashchange', listener);
    return () => {
      window.removeEventListener('popstate', listener);
      window.removeEventListener('hashchange', listener);
    };
  },
  url: () => window.location.pathname + window.location.search + window.location.hash,
  server: () => '',
};
/** The address of the page, and how to go to another one. */
export function useNavigation(): Navigation {
  const url = useSyncExternalStore(page.subscribe, page.url, page.server);
  const router = useContext(NavigationContext);
  return useMemo(() => router ?? { url }, [router, url]);
}
/** How to go to an address with the router. Undefined without one. */
export function useNavigate(): Navigation['navigate'] {
  return useContext(NavigationContext)?.navigate;
}

/** How a link to an address of the application reads in the address bar. */
export function useCreateHref(): (url: string) => string {
  return useContext(NavigationContext)?.createHref ?? same;
}
const same = (url: string) => url;

/** One function for as long as the provider lives, whatever the application passes. */
function createLink() {
  let current: SdNavigate | undefined;
  return {
    navigate: (url: string, options: SdNavigateOptions = {}) => current?.(url, options),
    connect(next: SdNavigate | undefined) {
      current = next;
    },
  };
}
type SdNavigate = (url: string, options: SdNavigateOptions) => void;

const queryOf = (url: string) => url.split('#', 1)[0]!.replace(/^[^?]*/, '');

export type SdNavigationProviderProps = { children?: ReactNode } & (
  | {
      /** The current address: path, query and fragment. */
      url: string;
      /** Go to an address. `navigate` of React Router fits. */
      onNavigate: (url: string, options: SdNavigateOptions) => void;
      /**
       * The address that links show, for a router below a base path. `useHref` and `router.createHref` of React Router
       * do this. @defaultValue the address itself
       */
      createHref?: (url: string) => string;
      /** The query string of the current address. @defaultValue the query of `url` */
      search?: string;
      /** Replace the query string without a new history entry. @defaultValue `onNavigate` with `replace` */
      onReplace?: (search: string) => void;
    }
  | {
      url?: undefined;
      onNavigate?: undefined;
      createHref?: undefined;
      /** The query string of the current address, for example `location.search` of the router. */
      search: string;
      /** Replace the query string without a new history entry. It starts with a question mark, or is empty. */
      onReplace: (search: string) => void;
    }
);

/**
 * Connect the components to the router of the application: links, menus and `syncQueryParams`. Without it a link loads
 * its page, and the components with `syncQueryParams` use the browser history. They follow Back and Forward, but not an
 * address the router changes.
 */
export function SdNavigationProvider({
  url,
  onNavigate,
  onReplace,
  createHref,
  children,
  ...props
}: SdNavigationProviderProps) {
  const search = props.search ?? queryOf(url ?? '');
  const [{ store, receive, connect }] = useState(() => createQueryStore(search));
  const [link] = useState(createLink);
  useLayoutEffect(() => link.connect(onNavigate), [link, onNavigate]);
  useLayoutEffect(
    () =>
      connect((next) => {
        if (onReplace) return onReplace(next);
        const [address = '', fragment] = (url ?? '').split(/#(.*)/s);
        link.navigate(address.split('?', 1)[0]! + next + (fragment === undefined ? '' : '#' + fragment), {
          replace: true,
        });
      }),
    [connect, link, url, onReplace],
  );
  useLayoutEffect(() => receive(search), [receive, search]);
  const router = useMemo<Navigation | null>(
    () => (url === undefined ? null : { url, navigate: link.navigate, createHref }),
    [link, url, createHref],
  );
  const outer = useContext(NavigationContext);
  return (
    <NavigationContext.Provider value={router ?? outer}>
      <QueryContext.Provider value={store}>{children}</QueryContext.Provider>
    </NavigationContext.Provider>
  );
}
