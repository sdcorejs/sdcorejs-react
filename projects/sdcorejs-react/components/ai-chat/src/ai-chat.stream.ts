// Adapted from SDCoreJS Angular v19 at 085d4788d (components/ai-chat/src/ai-chat-stream), MIT.
import { normalizeSubscribable } from '@sdcorejs/utils/models';
import type { SdAiChatAdapter, SdAiRequest, SdAiStream, SdAiStreamEvent } from './ai-chat.model.js';

export interface Listener<T> {
  next(value: T): void;
  error(error: unknown): void;
  complete(): void;
}

const isAsyncIterable = (source: unknown): source is AsyncIterable<unknown> =>
  typeof source === 'object' && source !== null && Symbol.asyncIterator in source;

/**
 * Reads what an adapter answers with until it ends, fails or is stopped. The listener hears nothing after one of these.
 * `open` can throw, which counts as a failure.
 */
export function listen<T>(
  open: (signal: AbortSignal) => SdAiStream<T>,
  { next, error, complete }: Listener<T>,
): () => void {
  const control = new AbortController();
  let isOpen = true;
  let cleanup: (() => void) | undefined;
  /** Answers whether this was the first end. */
  const close = () => {
    if (!isOpen) return false;
    isOpen = false;
    cleanup?.();
    return true;
  };
  const relay: Listener<T> = {
    next: (value) => {
      if (isOpen) next(value);
    },
    error: (reason) => {
      if (close()) error(reason);
    },
    complete: () => {
      if (close()) complete();
    },
  };
  /** A source can end before it said how to stop it. */
  const stopWith = (stop: () => void) => {
    if (isOpen) cleanup = stop;
    else stop();
  };
  try {
    const source = open(control.signal);
    if (isAsyncIterable(source)) {
      const iterator = source[Symbol.asyncIterator]() as AsyncIterator<T>;
      stopWith(() => void Promise.resolve(iterator.return?.()).catch(() => undefined));
      const read = (): unknown =>
        iterator.next().then((result) => {
          if (result.done) return relay.complete();
          relay.next(result.value);
          return isOpen ? read() : undefined;
        });
      void Promise.resolve(read()).catch(relay.error);
    } else {
      const teardown = normalizeSubscribable<T>(source).subscribe(relay);
      stopWith(() => (typeof teardown === 'function' ? teardown() : teardown?.unsubscribe()));
    }
  } catch (reason) {
    relay.error(reason);
  }
  return () => {
    if (close()) control.abort();
  };
}

/** Reads the first answer. An end without one is an answer too, `undefined`. */
export function listenOnce<T>(
  open: (signal: AbortSignal) => SdAiStream<T>,
  done: (value: T | undefined) => void,
  failed: () => void,
): () => void {
  let isDone = false;
  const source: { stop?: () => void } = {};
  const settle = (value?: T) => {
    if (isDone) return;
    isDone = true;
    source.stop?.();
    done(value);
  };
  const stop = listen(open, { next: settle, error: () => isDone || failed(), complete: () => settle() });
  source.stop = stop;
  // It can answer before it said how to stop it.
  if (isDone) stop();
  return stop;
}

/**
 * The answer to a request over one connection at a time. A lost one is opened again after 1, 2, 4… seconds, until
 * `timeout`. The id of the last event tells the backend where to go on. It names an event, not a part of the answer.
 */
export function answerTo(
  adapter: SdAiChatAdapter,
  request: SdAiRequest,
  timeout: number,
  { next, error, complete }: Listener<SdAiStreamEvent>,
): () => void {
  let isOpen = true;
  let disconnect: (() => void) | undefined;
  let deadline: ReturnType<typeof setTimeout> | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let delay = 1000;
  let last: string | undefined;
  const seen = new Set<string>();

  const isConnected = () => {
    clearTimeout(deadline);
    deadline = undefined;
    delay = 1000;
  };
  const close = () => {
    isOpen = false;
    clearTimeout(retry);
    isConnected();
    disconnect?.();
  };
  const fail = (reason: Error) => {
    close();
    error(reason);
  };

  function reconnect(): void {
    disconnect?.();
    disconnect = undefined;
    if (!adapter.resume || timeout <= 0) return fail(new Error('Disconnected'));
    if (deadline === undefined) {
      deadline = setTimeout(() => fail(new Error('Reconnect timed out')), timeout);
      next({ kind: 'status', status: 'reconnecting' });
      if (!isOpen) return;
    }
    retry = setTimeout(() => connect(true), delay);
    delay *= 2;
  }

  function connect(isResuming: boolean): void {
    let hasReceived = false;
    /** The source can fail before `listen` answered. */
    let isLost = false;
    const lose = () => {
      if (isLost || !isOpen) return;
      isLost = true;
      reconnect();
    };
    const stop = listen<SdAiStreamEvent>(
      (signal) =>
        isResuming ? adapter.resume!(request.requestId, last, signal) : adapter.send(request, signal),
      {
        next(event) {
          if (isLost || !isOpen) return;
          if ('kind' in event && event.eventId !== undefined) {
            if (seen.has(event.eventId)) return;
            seen.add(event.eventId);
            last = event.eventId;
          }
          const status = 'kind' in event && event.kind === 'status' ? event.status : undefined;
          if (status === 'reconnecting') return lose();
          if (isResuming && !hasReceived) {
            isConnected();
            if (!status) next({ kind: 'status', status: 'resumed' });
          }
          hasReceived = true;
          next(event);
          if (isOpen && 'kind' in event && (event.kind === 'done' || event.kind === 'error')) {
            close();
            complete();
          }
        },
        error: lose,
        complete() {
          if (isLost || !isOpen) return;
          if (isResuming && !hasReceived) return lose();
          close();
          complete();
        },
      },
    );
    if (isLost || !isOpen) stop();
    else disconnect = stop;
  }
  connect(false);
  return close;
}
