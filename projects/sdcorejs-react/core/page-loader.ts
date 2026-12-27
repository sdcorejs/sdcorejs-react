// Adapted from SDCoreJS Angular v19 at 085d4788d (components/dispatch-board/src/dispatch-board-queue and
// components/kanban/src/kanban-loader), MIT.
import { ValueChannel } from '../services/subscription.js';

/** What a source gets for one page. */
export interface PageRequest {
  /** `null` for the first page. */
  readonly cursor: string | null;
  readonly pageSize: number;
  /** Without spaces around it. */
  readonly keyword: string;
  readonly signal: AbortSignal;
}
export interface LoadedPage<T> {
  readonly items: readonly T[];
  readonly nextCursor: string | null;
  readonly total?: number;
}
export interface PageSource<T, P extends LoadedPage<T>> {
  readonly pageSize?: number;
  readonly onLoad: (request: PageRequest) => P | Promise<P>;
}

export interface PageState<T, P> {
  readonly items: readonly T[];
  readonly nextCursor: string | null;
  /** What the source counted. `null` while it is not known. */
  readonly total: number | null;
  /** The answer for the first page. */
  readonly first: P | null;
  /** `loading`: the first page, or the first page again. */
  readonly status: 'idle' | 'loading' | 'loading-more' | 'error';
  /** The first page is here, also when a later one failed. */
  readonly loaded: boolean;
  /** The text of the first page. Later pages go with it. */
  readonly keyword: string;
  /** Counts the loads of the first page. */
  readonly generation: number;
}

interface PageOwner<T> {
  /** Leaves an item out. It says why itself. */
  readonly refuses?: (item: T) => boolean;
  readonly onError: (error: unknown) => void;
  readonly warn: (message: string) => void;
}

export const pageSizeOf = (size: number | undefined) =>
  size !== undefined && Number.isInteger(size) && size > 0 ? size : 20;

/** Whether an item has an id and a title that are not blank. */
export function isNamed(item: unknown): item is { readonly id: string; readonly title: string } {
  const { id, title } = (item ?? {}) as { id?: unknown; title?: unknown };
  return typeof id === 'string' && !!id.trim() && typeof title === 'string' && !!title.trim();
}

/** A list that comes in pages, with a text to search for. A new load cancels the one that runs. */
export class PageLoader<T extends { readonly id: string }, P extends LoadedPage<T> = LoadedPage<T>> {
  readonly state: ValueChannel<PageState<T, P>>;
  readonly #empty: PageState<T, P> = {
    ...{ items: [], nextCursor: null, total: null, first: null },
    ...{ status: 'idle', loaded: false, keyword: '', generation: 0 },
  };
  readonly #owner: PageOwner<T>;
  #source: PageSource<T, P> | null = null;
  #controller: AbortController | null = null;

  constructor(owner: PageOwner<T>) {
    this.#owner = owner;
    this.state = new ValueChannel(this.#empty);
  }

  /** The first page. What is on screen stays until it is here. */
  load(source: PageSource<T, P>, keyword: string): void {
    this.#source = source;
    this.#set({ status: 'loading', keyword, generation: this.state.value.generation + 1 });
    void this.#fetch(source, null);
  }

  /** The next page, or the page that failed. Not while another one loads. */
  more(): void {
    const { loaded, status, keyword, nextCursor } = this.state.value;
    if (!this.#source || status === 'loading' || status === 'loading-more') return;
    if (!loaded) {
      this.load(this.#source, keyword);
      return;
    }
    if (nextCursor === null) return;
    this.#set({ status: 'loading-more' });
    void this.#fetch(this.#source, nextCursor);
  }

  abort(): void {
    this.#controller?.abort();
    this.#controller = null;
    const { status } = this.state.value;
    if (status === 'loading' || status === 'loading-more') this.#set({ status: 'idle' });
  }

  /** Forgets everything. */
  reset(): void {
    this.abort();
    this.#source = null;
    this.state.next(this.#empty);
  }

  /** The application accepted a change, so the list changes without a load. The count follows. */
  change(edit: (items: readonly T[]) => readonly T[]): void {
    const { items, total } = this.state.value;
    const next = edit(items);
    this.#set({
      items: next,
      total: total === null ? null : Math.max(0, total + next.length - items.length),
    });
  }

  async #fetch(source: PageSource<T, P>, cursor: string | null): Promise<void> {
    this.#controller?.abort();
    const controller = new AbortController();
    this.#controller = controller;
    const { signal } = controller;
    const first = cursor === null;
    const keyword = this.state.value.keyword.trim();
    let page: P;
    try {
      page = await source.onLoad({ cursor, pageSize: pageSizeOf(source.pageSize), keyword, signal });
      // An answer that is no page ends the load like an error. Otherwise it would seem to load for ever.
      if (!page || typeof page !== 'object' || !Array.isArray(page.items ?? []))
        throw new TypeError('onLoad has to answer { items, nextCursor }.');
    } catch (error) {
      if (signal.aborted) return;
      this.#controller = null;
      // Without its first page, nothing of the old list stays.
      this.#set({
        status: 'error',
        ...(first && { items: [], nextCursor: null, total: null, first: null, loaded: false }),
      });
      this.#owner.onError(error);
      return;
    }
    if (signal.aborted) return;
    this.#controller = null;
    const before = first ? [] : this.state.value.items;
    const { total } = page;
    this.#set({
      ...{
        items: [...before, ...this.#accept(before, page.items ?? [])],
        nextCursor: page.nextCursor ?? null,
      },
      ...{ status: 'idle', loaded: true },
      ...(first && { first: page }),
      ...(Number.isFinite(total) ? { total } : first && { total: null }),
    });
  }

  #accept(before: readonly T[], items: readonly T[]): T[] {
    const seen = new Set(before.map(({ id }) => id));
    return items.filter((item) => {
      if (!isNamed(item)) this.#owner.warn('An entry without an id or a title was left out.');
      else if (seen.has(item.id)) this.#owner.warn(`A second entry with the id "${item.id}" was left out.`);
      else if (!this.#owner.refuses?.(item)) {
        seen.add(item.id);
        return true;
      }
      return false;
    });
  }

  #set(change: Partial<PageState<T, P>>): void {
    this.state.next({ ...this.state.value, ...change });
  }
}
