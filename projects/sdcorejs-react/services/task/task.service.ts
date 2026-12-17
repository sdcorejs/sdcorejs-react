import { ValueChannel, type SdValueObserver } from '../subscription.js';
import {
  isSdTaskTerminal,
  type ISdTaskConfiguration,
  type SdTaskEventSource,
  type SdTaskRetryPolicy,
  type SdTaskSnapshot,
  type SdTaskSource,
  type SdTaskState,
  type SdTaskSubscription,
  type SdTaskView,
  type SdTaskWatchOptions,
} from './task.model.js';

const longestTimer = 2_147_483_647;

interface Entry {
  readonly id: string;
  readonly source: SdTaskSource;
  readonly channel: ValueChannel<SdTaskSnapshot>;
  readonly view: SdTaskView;
  timer?: ReturnType<typeof setTimeout>;
  controller?: AbortController;
  stream?: SdTaskEventSource;
  cancelling?: Promise<boolean>;
  messages: Promise<void>;
  /** Changes on every start and stop. Late answers of an older run are dropped. */
  run: number;
  failures: number;
  attempt: number;
  destroyed: boolean;
}

function between(value: number | undefined, fallback: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Number.isFinite(value) ? (value as number) : fallback));
}
const timer = (value: number | undefined, fallback: number) =>
  Math.round(between(value, fallback, 0, longestTimer));

function normalize(id: string, state: SdTaskState): SdTaskState {
  const { progress } = state;
  return { ...state, id, progress: Number.isFinite(progress) ? between(progress, 0, 0, 100) : undefined };
}

/** Watch long-running jobs by polling, a server stream or manual updates. Owners of one id share it. */
export class SdTaskService {
  readonly #configuration: ISdTaskConfiguration;
  readonly #document?: Document | null;
  readonly #entries = new Map<string, Entry>();
  readonly #tasks = new ValueChannel<readonly SdTaskView[]>([]);
  #destroyed = false;

  constructor(configuration: ISdTaskConfiguration = {}, document?: Document | null) {
    this.#configuration = configuration;
    this.#document = document;
  }
  /** Every task that has an owner. */
  get tasks(): SdValueObserver<readonly SdTaskView[]> {
    return this.#tasks;
  }
  get<TResult = unknown>(id: string): SdTaskView<TResult> | undefined {
    return this.#entries.get(id)?.view as SdTaskView<TResult> | undefined;
  }
  /** Start watching, or join the owners of a task that is already watched. Destroy the result to leave. */
  watch<TResult = unknown>(options: SdTaskWatchOptions<TResult>): SdTaskSubscription<TResult> {
    if (this.#destroyed) throw new Error('SdTaskService was destroyed');
    let entry = this.#entries.get(options.id);
    if (entry) {
      this.#patch(entry, { subscriberCount: entry.channel.value.subscriberCount + 1 });
    } else {
      entry = this.#create(options.id, options.source as SdTaskSource, options.initialState as SdTaskState);
      this.#entries.set(options.id, entry);
      this.#publish();
      this.#start(entry);
    }
    return this.#lease(entry) as SdTaskSubscription<TResult>;
  }
  /** Merge progress into a watched task. A final status closes its connection. */
  update<TResult = unknown>(id: string, patch: Partial<Omit<SdTaskState<TResult>, 'id'>>): boolean {
    const entry = this.#entries.get(id);
    if (!entry) return false;
    this.#apply(entry, { ...entry.channel.value.state, ...patch, id });
    return true;
  }
  cancel(id: string): Promise<boolean> {
    const entry = this.#entries.get(id);
    return entry ? this.#cancel(entry) : Promise.resolve(false);
  }
  retry(id: string): boolean {
    const entry = this.#entries.get(id);
    if (entry) this.#retry(entry);
    return !!entry;
  }
  destroy() {
    if (this.#destroyed) return;
    this.#destroyed = true;
    for (const entry of this.#entries.values()) this.#remove(entry);
    this.#entries.clear();
    this.#tasks.next([]);
    this.#tasks.complete();
  }

  #create(id: string, source: SdTaskSource, initial: SdTaskState = { id, status: 'queued' }): Entry {
    const state = normalize(id, initial);
    const { status } = state;
    const channel = new ValueChannel<SdTaskSnapshot>({
      state,
      connection: isSdTaskTerminal(status) ? 'closed' : source.mode === 'manual' ? 'idle' : 'connecting',
      error: null,
      subscriberCount: 1,
      canCancel: status === 'queued' || status === 'running',
      canRetry: status === 'failed' || status === 'cancelled',
    });
    const view: SdTaskView = {
      id,
      get value() {
        return channel.value;
      },
      get closed() {
        return channel.closed;
      },
      subscribe: (listener) => channel.subscribe(listener),
      cancel: () => this.#cancel(entry),
      retry: () => this.#retry(entry),
    };
    const entry: Entry = {
      id,
      source,
      channel,
      view,
      messages: Promise.resolve(),
      run: 0,
      failures: 0,
      attempt: 0,
      destroyed: false,
    };
    return entry;
  }
  #publish() {
    this.#tasks.next([...this.#entries.values()].map((entry) => entry.view));
  }
  #patch(entry: Entry, patch: Partial<SdTaskSnapshot>) {
    const next = { ...entry.channel.value, ...patch };
    const { status } = next.state;
    entry.channel.next({
      ...next,
      canCancel: !entry.cancelling && (status === 'queued' || status === 'running'),
      canRetry: next.connection === 'error' || status === 'failed' || status === 'cancelled',
    });
  }
  #lease(entry: Entry): SdTaskSubscription {
    const { view, channel } = entry;
    const release = () => {
      const count = channel.value.subscriberCount - 1;
      this.#patch(entry, { subscriberCount: Math.max(0, count) });
      if (count > 0 || entry.destroyed) return;
      this.#remove(entry);
      this.#entries.delete(entry.id);
      this.#publish();
    };
    let destroyed = false;
    return {
      id: view.id,
      get value() {
        return channel.value;
      },
      get closed() {
        return channel.closed;
      },
      get destroyed() {
        return destroyed;
      },
      subscribe: view.subscribe,
      cancel: view.cancel,
      retry: view.retry,
      destroy() {
        if (destroyed) return;
        destroyed = true;
        release();
      },
    };
  }
  #remove(entry: Entry) {
    entry.destroyed = true;
    this.#stop(entry);
    entry.channel.complete();
  }
  #current(entry: Entry, run: number) {
    return !entry.destroyed && entry.run === run;
  }
  #stop(entry: Entry) {
    entry.run += 1;
    clearTimeout(entry.timer);
    entry.controller?.abort();
    entry.stream?.close();
    entry.timer = entry.controller = entry.stream = undefined;
  }
  #start(entry: Entry) {
    if (entry.destroyed || isSdTaskTerminal(entry.channel.value.state.status)) return;
    this.#stop(entry);
    entry.failures = entry.attempt = 0;
    const { source, run } = entry;
    this.#patch(entry, { error: null, connection: source.mode === 'manual' ? 'idle' : 'connecting' });
    if (source.mode !== 'manual') this.#connect(entry, run);
  }
  #connect(entry: Entry, run: number) {
    if (!this.#current(entry, run)) return;
    if (entry.source.mode === 'poll') void this.#poll(entry, run);
    else this.#stream(entry, run);
  }
  async #poll(entry: Entry, run: number) {
    const { source } = entry;
    if (source.mode !== 'poll') return;
    const controller = new AbortController();
    entry.controller = controller;
    try {
      const state = await source.load({
        id: entry.id,
        signal: controller.signal,
        attempt: ++entry.attempt,
        state: entry.channel.value.state,
      });
      if (!this.#current(entry, run)) return;
      entry.controller = undefined;
      entry.failures = 0;
      this.#patch(entry, { error: null, connection: 'open' });
      this.#apply(entry, state);
      if (this.#current(entry, run)) this.#schedule(entry, run, timer(source.intervalMs, 2000));
    } catch (error) {
      if (this.#current(entry, run)) this.#fail(entry, run, error);
    }
  }
  #streamFactory(): NonNullable<ISdTaskConfiguration['createEventSource']> | null {
    const { createEventSource } = this.#configuration;
    if (createEventSource !== undefined) return createEventSource;
    const page =
      this.#document === undefined ? (typeof document === 'undefined' ? null : document) : this.#document;
    const Source = page?.defaultView?.EventSource;
    return Source ? (url, init) => new Source(url, init) : null;
  }
  #stream(entry: Entry, run: number) {
    const { source } = entry;
    if (source.mode !== 'sse') return;
    const create = this.#streamFactory();
    if (!create) {
      const error = new Error('EventSource is unavailable in this environment.');
      this.#patch(entry, { error, connection: 'error' });
      return;
    }
    let stream: SdTaskEventSource;
    try {
      const url = typeof source.url === 'function' ? source.url() : source.url;
      stream = create(url, source.eventSourceInit);
    } catch (error) {
      this.#fail(entry, run, error);
      return;
    }
    entry.stream = stream;
    const current = () => this.#current(entry, run) && entry.stream === stream;
    const drop = (error: unknown) => {
      if (!current()) return;
      stream.close();
      entry.stream = undefined;
      this.#fail(entry, run, error);
    };
    stream.onopen = () => {
      if (!current()) return;
      entry.failures = 0;
      this.#patch(entry, { error: null, connection: 'open' });
    };
    stream.onerror = drop;
    stream.onmessage = (event) => {
      // An async parser must not let a later message overtake this one.
      entry.messages = entry.messages.then(async () => {
        if (!current()) return;
        try {
          const state = await (source.parse ? source.parse(event) : (JSON.parse(event.data) as SdTaskState));
          if (!current()) return;
          this.#patch(entry, { error: null });
          this.#apply(entry, state);
        } catch (error) {
          drop(error);
        }
      });
    };
  }
  #fail(entry: Entry, run: number, error: unknown) {
    const policy: SdTaskRetryPolicy = (entry.source.mode !== 'manual' && entry.source.retry) || {};
    entry.controller = undefined;
    entry.failures += 1;
    const retry = entry.failures <= Math.round(between(policy.maxAttempts, 3, 0, 100));
    this.#patch(entry, { error, connection: retry ? 'reconnecting' : 'error' });
    if (!retry) return;
    const longest = timer(policy.maxDelayMs, 30_000);
    const growth = between(policy.backoff, 2, 1, 100) ** (entry.failures - 1);
    const delay = Math.min(longest, timer(policy.initialDelayMs, 1000) * growth);
    const random = (this.#configuration.random ?? Math.random)() * 2 - 1;
    const spread = delay * between(policy.jitter, 0.2, 0, 1) * random;
    this.#schedule(entry, run, between(Math.round(delay + spread), 0, 0, longest));
  }
  #schedule(entry: Entry, run: number, delay: number) {
    clearTimeout(entry.timer);
    entry.timer = setTimeout(() => this.#connect(entry, run), delay);
  }
  #apply(entry: Entry, state: SdTaskState) {
    const next = normalize(entry.id, state);
    const done = isSdTaskTerminal(next.status);
    if (done) this.#stop(entry);
    this.#patch(entry, done ? { state: next, connection: 'closed' } : { state: next });
  }
  #cancel(entry: Entry): Promise<boolean> {
    if (entry.cancelling) return entry.cancelling;
    const { state } = entry.channel.value;
    if (entry.destroyed || isSdTaskTerminal(state.status)) return Promise.resolve(false);
    const { run } = entry;
    const request = Promise.resolve()
      .then(() => entry.source.cancel?.({ id: entry.id, state }))
      .then(
        (result) => {
          if (result === false) return false;
          if (!this.#current(entry, run)) return true;
          const { state: latest } = entry.channel.value;
          this.#apply(
            entry,
            result && typeof result === 'object' ? result : { ...latest, status: 'cancelled' },
          );
          return true;
        },
        (error: unknown) => {
          if (this.#current(entry, run)) this.#patch(entry, { error });
          return false;
        },
      )
      .finally(() => {
        entry.cancelling = undefined;
        this.#patch(entry, {});
      });
    entry.cancelling = request;
    this.#patch(entry, {});
    return request;
  }
  #retry(entry: Entry) {
    const { state, canRetry } = entry.channel.value;
    if (entry.destroyed || !canRetry || state.status === 'succeeded') return;
    if (isSdTaskTerminal(state.status))
      this.#patch(entry, { state: { ...state, status: 'queued', progress: undefined, error: undefined } });
    this.#start(entry);
  }
}
