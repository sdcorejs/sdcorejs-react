// Adapted from SDCoreJS Angular v19 at 085d4788d (components/view-tabs/src/view-tabs.store.ts), MIT.
// The names in the browser are the same, so both libraries read each other's views on one origin.
import type { SdQuery, SdSavedFilter } from '../../query-bar/src/query-bar.model.js';
import {
  isSavedQuery,
  reviveDate,
  sdSavedFiltersStorageKey,
} from '../../query-bar/src/saved-filters.storage.js';
import { SdViewTabStoreError, type SdViewTab, type SdViewTabStore } from './view-tabs.model.js';

/** What the local store reads and writes. `localStorage` fits. */
export type SdViewTabStorage = Pick<Storage, 'getItem' | 'setItem'>;

export interface SdViewTabLocalStoreOption {
  /**
   * Another place to keep the views, asked at every operation. Without it they are in IndexedDB, where two pages can
   * write at the same time. A storage of your own has to take care of that itself.
   */
  storage?: () => SdViewTabStorage | null | undefined;
}

const viewsKey = (key: string) => `sd-view-tabs:views:${key}`;

/** Null on a server, and in a browser that blocks storage. */
function browserStorage(): SdViewTabStorage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

function parse(raw: string | null | undefined): unknown[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw, reviveDate);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function read(storage: SdViewTabStorage | null | undefined, key: string): unknown[] {
  try {
    return parse(storage?.getItem(key));
  } catch {
    return [];
  }
}

const toQuery = <T>({ filters, logic, search }: SdQuery<T>): SdQuery<T> => ({
  filters: Array.isArray(filters) ? filters : [],
  ...(logic && { logic }),
  ...(typeof search === 'string' && { search }),
});

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object';

const toViews = <T>(items: readonly unknown[]) =>
  items.flatMap((item) => {
    if (!isRecord(item) || !item['id'] || typeof item['id'] !== 'string' || typeof item['label'] !== 'string')
      return [];
    if (!isSavedQuery(item) || (item['scope'] !== 'personal' && item['scope'] !== 'shared')) return [];
    const view = item as unknown as SdViewTab<T>;
    return [{ ...view, query: toQuery(view.query) }];
  });

const database = 'sd-view-tabs';
const records = 'views';

/** Reads and writes in one transaction, and reports success only once it is stored. */
async function transact<R>(
  factory: IDBFactory,
  key: string,
  mode: 'readonly' | 'readwrite',
  apply: (current: string | undefined, write: (next: string) => void) => R,
): Promise<R> {
  const connection = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = factory.open(database, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(records);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<R>((resolve, reject) => {
      const transaction = connection.transaction(records, mode);
      const store = transaction.objectStore(records);
      const current = store.get(key);
      let result: R;
      let failure: unknown;
      current.onsuccess = () => {
        try {
          result = apply(current.result as string | undefined, (next) => store.put(next, key));
        } catch (error) {
          failure = error;
          transaction.abort();
        }
      };
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(failure ?? transaction.error);
    });
  } finally {
    connection.close();
  }
}

/**
 * Keeps the views in this browser. Views an older version left in `localStorage` are read until the first change.
 * Saving a view with `default` takes the mark from the other views.
 */
export function sdLocalViewStore<T = unknown>(option?: SdViewTabLocalStoreOption): SdViewTabStore<T> {
  const factory = () => (typeof window === 'undefined' ? undefined : window.indexedDB);
  async function change<R>(
    key: string,
    apply: (views: SdViewTab<T>[], write: (next: readonly SdViewTab<T>[]) => void) => R,
  ): Promise<R> {
    const name = viewsKey(key);
    const unavailable = () => new SdViewTabStoreError('unknown', 'View storage is unavailable.');
    if (option?.storage) {
      const storage = option.storage();
      if (!storage) throw unavailable();
      return apply(toViews(parse(storage.getItem(name))), (next) =>
        storage.setItem(name, JSON.stringify(next)),
      );
    }
    const browser = factory();
    if (!browser) throw unavailable();
    return transact(browser, name, 'readwrite', (raw, write) =>
      apply(toViews(raw === undefined ? read(browserStorage(), name) : parse(raw)), (next) =>
        write(JSON.stringify(next)),
      ),
    );
  }
  return {
    async list(key) {
      const name = viewsKey(key);
      if (option?.storage) return toViews<T>(read(option.storage(), name));
      const old = () => toViews<T>(read(browserStorage(), name));
      const browser = factory();
      if (!browser) return old();
      return transact(browser, name, 'readonly', (raw) =>
        raw === undefined ? old() : toViews<T>(parse(raw)),
      );
    },
    save: (key, view) =>
      change(key, (views, write) => {
        const name = view.label.trim().toLocaleLowerCase();
        if (views.some((item) => item.id !== view.id && item.label.trim().toLocaleLowerCase() === name))
          throw new SdViewTabStoreError('name-taken');
        const stored: SdViewTab<T> = { ...view, query: toQuery(view.query) };
        const next = views.map((item) =>
          stored.default && item.default ? { ...item, default: false } : item,
        );
        const index = next.findIndex((item) => item.id === stored.id);
        if (index < 0) next.push(stored);
        else next[index] = stored;
        write(next);
        return stored;
      }),
    remove: (key, id) =>
      change(key, (views, write) => {
        const next = views.filter((item) => item.id !== id);
        if (next.length !== views.length) write(next);
      }),
  };
}

/**
 * The saved filters of `SdQueryBar` as personal views, with `qb:` before their ids. It only reads them. Nothing readable
 * gives an empty list.
 */
export function sdViewsFromSavedFilters<T = unknown>(
  key: string,
  storage: () => SdViewTabStorage | null | undefined = browserStorage,
): SdViewTab<T>[] {
  return read(storage(), sdSavedFiltersStorageKey(key)).flatMap((item) => {
    if (!isRecord(item) || !item['id'] || typeof item['id'] !== 'string') return [];
    if (typeof item['name'] !== 'string' || !isSavedQuery(item)) return [];
    const { id, name, query } = item as unknown as SdSavedFilter<T>;
    return [{ id: 'qb:' + id, label: name, query: toQuery(query), scope: 'personal' as const }];
  });
}
