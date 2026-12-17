import type { SdValueObserver } from '../subscription.js';

export type SdTaskMaybeAsync<T> = T | PromiseLike<T>;
export type SdTaskStatus = 'idle' | 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';
export type SdTaskConnectionState = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'closed' | 'error';

/** Progress of a long-running job on the server. */
export interface SdTaskState<TResult = unknown> {
  readonly id: string;
  readonly status: SdTaskStatus;
  /** Percentage from 0 to 100. Omit it when the amount of work is unknown. */
  readonly progress?: number;
  readonly title?: string;
  readonly message?: string;
  readonly error?: unknown;
  readonly result?: TResult;
  readonly updatedAt?: number | Date;
}
/** Reconnection after a failed request or a dropped stream. A failed task is never retried on its own. */
export interface SdTaskRetryPolicy {
  /** Defaults to 3. */
  readonly maxAttempts?: number;
  /** Defaults to 1000. */
  readonly initialDelayMs?: number;
  /** Defaults to 2. */
  readonly backoff?: number;
  /** Defaults to 30000. */
  readonly maxDelayMs?: number;
  /** Random share of the delay, from 0 to 1. Defaults to 0.2. */
  readonly jitter?: number;
}
export interface SdTaskLoadContext<TResult = unknown> {
  readonly id: string;
  readonly signal: AbortSignal;
  readonly attempt: number;
  readonly state: SdTaskState<TResult>;
}
export interface SdTaskActionContext<TResult = unknown> {
  readonly id: string;
  readonly state: SdTaskState<TResult>;
}
/** False keeps the task running. A state replaces the current one. Anything else marks it cancelled. */
export type SdTaskCancelResult<TResult = unknown> = void | boolean | SdTaskState<TResult>;
export type SdTaskCancelHandler<TResult = unknown> = (
  context: SdTaskActionContext<TResult>,
) => SdTaskMaybeAsync<SdTaskCancelResult<TResult>>;

interface SourceBase<TResult> {
  readonly cancel?: SdTaskCancelHandler<TResult>;
}
/** The owner reports progress with SdTaskService.update. */
export interface SdTaskManualSource<TResult = unknown> extends SourceBase<TResult> {
  readonly mode: 'manual';
}
export interface SdTaskPollingSource<TResult = unknown> extends SourceBase<TResult> {
  readonly mode: 'poll';
  readonly load: (context: SdTaskLoadContext<TResult>) => SdTaskMaybeAsync<SdTaskState<TResult>>;
  /** Pause between two requests. Defaults to 2000. */
  readonly intervalMs?: number;
  readonly retry?: SdTaskRetryPolicy;
}
export interface SdTaskSseSource<TResult = unknown> extends SourceBase<TResult> {
  readonly mode: 'sse';
  readonly url: string | (() => string);
  readonly eventSourceInit?: EventSourceInit;
  /** Defaults to reading the message as a JSON SdTaskState. */
  readonly parse?: (event: MessageEvent<string>) => SdTaskMaybeAsync<SdTaskState<TResult>>;
  readonly retry?: SdTaskRetryPolicy;
}
export type SdTaskSource<TResult = unknown> =
  SdTaskManualSource<TResult> | SdTaskPollingSource<TResult> | SdTaskSseSource<TResult>;

export interface SdTaskWatchOptions<TResult = unknown> {
  readonly id: string;
  /** Defaults to a queued task. */
  readonly initialState?: SdTaskState<TResult>;
  readonly source: SdTaskSource<TResult>;
}
export interface SdTaskSnapshot<TResult = unknown> {
  readonly state: SdTaskState<TResult>;
  readonly connection: SdTaskConnectionState;
  /** Last connection or cancellation failure. The error of the job itself is in state.error. */
  readonly error: unknown;
  readonly subscriberCount: number;
  readonly canCancel: boolean;
  readonly canRetry: boolean;
}
/** Shared view of a watched task. Subscribers receive the current snapshot first. */
export interface SdTaskView<TResult = unknown> extends SdValueObserver<SdTaskSnapshot<TResult>> {
  readonly id: string;
  cancel(): Promise<boolean>;
  retry(): void;
}
/** One owner of a watched task. The connection closes with the last owner. */
export interface SdTaskSubscription<TResult = unknown> extends SdTaskView<TResult> {
  readonly destroyed: boolean;
  destroy(): void;
}
export interface SdTaskEventSource {
  onopen: ((event: Event) => void) | null;
  onmessage: ((event: MessageEvent<string>) => void) | null;
  onerror: ((event: Event) => void) | null;
  close(): void;
}
export interface ISdTaskConfiguration {
  /** Replaces the browser EventSource, for example to send headers. Null turns streams off. */
  readonly createEventSource?: ((url: string, init?: EventSourceInit) => SdTaskEventSource) | null;
  /** Source of the retry jitter. Defaults to Math.random. */
  readonly random?: () => number;
}

export function isSdTaskTerminal(status: SdTaskStatus): boolean {
  return status === 'succeeded' || status === 'failed' || status === 'cancelled';
}
