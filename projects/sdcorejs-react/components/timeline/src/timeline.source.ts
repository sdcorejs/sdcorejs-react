import type { SdTimelineItem, SdTimelineLoadResult, SdTimelineOption } from './timeline.model.js';

/**
 * `loading`: the first page, or all of it again. `more`: the next page. `error` and `more-error`: that load failed.
 */
export type TimelinePhase = 'idle' | 'loading' | 'more' | 'error' | 'more-error';
export interface TimelineState<T> {
  readonly items: readonly SdTimelineItem<T>[];
  readonly nextCursor: string | null;
  readonly phase: TimelinePhase;
}

/** The pages of one data source. A new load cancels the one that runs. */
export class TimelineSource<T> {
  readonly #option: SdTimelineOption<T>;
  readonly #listeners = new Set<() => void>();
  #state: TimelineState<T> = { items: [], nextCursor: null, phase: 'loading' };
  #controller: AbortController | null = null;
  #onError: (error: unknown) => void = () => undefined;

  constructor(option: SdTimelineOption<T>) {
    this.#option = option;
  }

  get pageSize(): number {
    return this.#option.pageSize ?? 20;
  }

  readonly snapshot = () => this.#state;
  readonly subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  };

  /** Reads the first page. The answer stops everything. */
  start(onError: (error: unknown) => void): () => void {
    this.#onError = onError;
    void this.#load(null);
    return () => {
      this.#controller?.abort();
      this.#controller = null;
    };
  }

  /** The entries stay until the first page is here again. */
  reload(): void {
    void this.#load(null);
  }

  /** Whether a load started: not while one runs, and not after the last page. */
  loadMore(): boolean {
    const { nextCursor, phase } = this.#state;
    if (nextCursor === null || phase === 'loading' || phase === 'more') return false;
    void this.#load(nextCursor);
    return true;
  }

  async #load(cursor: string | null): Promise<void> {
    this.#controller?.abort();
    const controller = new AbortController();
    this.#controller = controller;
    this.#set({ phase: cursor === null ? 'loading' : 'more' });
    let result: SdTimelineLoadResult<T>;
    try {
      result = await this.#option.dataSource.onLoad({
        cursor,
        pageSize: this.pageSize,
        signal: controller.signal,
      });
    } catch (error) {
      if (this.#controller !== controller) return;
      this.#controller = null;
      this.#set({ phase: cursor === null ? 'error' : 'more-error' });
      this.#onError(error);
      return;
    }
    // A late answer of a cancelled request must not take the place of newer entries.
    if (this.#controller !== controller) return;
    this.#controller = null;
    this.#set({
      items: cursor === null ? result.items : [...this.#state.items, ...result.items],
      nextCursor: result.nextCursor,
      phase: 'idle',
    });
  }

  #set(change: Partial<TimelineState<T>>): void {
    this.#state = { ...this.#state, ...change };
    for (const listener of [...this.#listeners]) listener();
  }
}

const nothing = { items: [], nextCursor: null, phase: 'idle' } as const;
/** What a timeline with `items` reads in place of a source. */
export const NO_SOURCE = { snapshot: () => nothing, subscribe: () => () => undefined };
