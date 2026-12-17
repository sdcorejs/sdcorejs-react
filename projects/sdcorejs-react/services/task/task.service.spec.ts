import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SdTaskService, type SdTaskEventSource, type SdTaskState } from './index.js';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());
const pass = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

describe('manual tasks', () => {
  it('shares one entry between owners and ends with the last one', () => {
    const service = new SdTaskService();
    const seen: number[] = [];
    service.tasks.subscribe((tasks) => seen.push(tasks.length));
    const first = service.watch({ id: 'a', source: { mode: 'manual' } });
    const second = service.watch({ id: 'a', source: { mode: 'manual' } });
    expect(service.get('a')?.value.subscriberCount).toBe(2);
    expect(service.update('a', { status: 'running', progress: 170 })).toBe(true);
    expect(second.value).toMatchObject({
      state: { id: 'a', status: 'running', progress: 100 },
      connection: 'idle',
      canCancel: true,
      canRetry: false,
    });
    first.destroy();
    first.destroy();
    expect([first.destroyed, service.get('a')?.value.subscriberCount]).toEqual([true, 1]);
    second.destroy();
    expect(service.get('a')).toBeUndefined();
    expect(service.update('a', {})).toBe(false);
    expect(seen).toEqual([0, 1, 0]);
  });

  it('cancels once, respects a refusal and retries', async () => {
    const service = new SdTaskService();
    const cancel = vi
      .fn<() => Promise<boolean | void>>()
      .mockResolvedValueOnce(false)
      .mockRejectedValueOnce(new Error('busy'))
      .mockResolvedValueOnce(undefined);
    const task = service.watch({ id: 'a', source: { mode: 'manual', cancel } });
    const request = task.cancel();
    expect(task.cancel()).toBe(request);
    expect(task.value.canCancel).toBe(false);
    expect(await request).toBe(false);
    expect(task.value).toMatchObject({ canCancel: true, state: { status: 'queued' } });
    expect(await service.cancel('a')).toBe(false);
    expect(task.value.error).toEqual(new Error('busy'));
    expect(await task.cancel()).toBe(true);
    expect(task.value).toMatchObject({
      canCancel: false,
      canRetry: true,
      connection: 'closed',
      state: { status: 'cancelled' },
    });
    expect(cancel).toHaveBeenCalledTimes(3);
    expect(await task.cancel()).toBe(false);
    expect(service.retry('a')).toBe(true);
    expect(task.value).toMatchObject({ connection: 'idle', error: null, state: { status: 'queued' } });
    expect(await service.cancel('missing')).toBe(false);
  });
});

describe('polling', () => {
  it('reads until the task ends', async () => {
    const service = new SdTaskService();
    const answers: SdTaskState[] = [
      { id: 'x', status: 'running', progress: 10 },
      { id: 'x', status: 'succeeded', result: 7 },
    ];
    const load = vi.fn(({ attempt }: { attempt: number }) => answers[attempt - 1] as SdTaskState);
    const task = service.watch({ id: 'a', source: { mode: 'poll', load, intervalMs: 50 } });
    expect(task.value.connection).toBe('connecting');
    await pass();
    expect(task.value).toMatchObject({ connection: 'open', state: { id: 'a', progress: 10 } });
    await pass(50);
    expect(task.value).toMatchObject({ connection: 'closed', state: { status: 'succeeded', result: 7 } });
    await pass(1000);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('backs off, gives up and starts again on retry', async () => {
    const service = new SdTaskService({ random: () => 1 });
    const load = vi.fn((): SdTaskState => {
      throw new Error('down');
    });
    const retry = { maxAttempts: 2, initialDelayMs: 100, backoff: 3, maxDelayMs: 250, jitter: 0.1 };
    const task = service.watch({ id: 'a', source: { mode: 'poll', load, retry } });
    await pass();
    expect(task.value.connection).toBe('reconnecting');
    await pass(109);
    expect(load).toHaveBeenCalledTimes(1);
    await pass(1);
    expect(load).toHaveBeenCalledTimes(2);
    await pass(250);
    expect(load).toHaveBeenCalledTimes(3);
    expect(task.value).toMatchObject({ connection: 'error', canRetry: true, error: new Error('down') });
    await pass(5000);
    expect(load).toHaveBeenCalledTimes(3);
    task.retry();
    await pass();
    expect(load).toHaveBeenCalledTimes(4);
  });

  it('aborts and drops a late answer', async () => {
    const service = new SdTaskService();
    let signal!: AbortSignal;
    let answer!: (state: SdTaskState) => void;
    const task = service.watch({
      id: 'a',
      source: {
        mode: 'poll',
        load: (context) => {
          signal = context.signal;
          return new Promise((resolve) => (answer = resolve));
        },
      },
    });
    const { value } = task;
    service.destroy();
    service.destroy();
    expect(signal.aborted).toBe(true);
    answer({ id: 'a', status: 'succeeded' });
    await pass(5000);
    expect(task.value.state).toBe(value.state);
    expect(task.closed).toBe(true);
    expect(() => service.watch({ id: 'b', source: { mode: 'manual' } })).toThrow('destroyed');
  });
});

describe('server events', () => {
  const streams: (SdTaskEventSource & { url: string; closed: boolean })[] = [];
  const createEventSource = (url: string) => {
    const stream = {
      url,
      closed: false,
      onopen: null,
      onmessage: null,
      onerror: null,
      close() {
        stream.closed = true;
      },
    };
    streams.push(stream);
    return stream;
  };
  const message = (state: unknown) => new MessageEvent('message', { data: JSON.stringify(state) });
  beforeEach(() => void streams.splice(0));

  it('reads messages in order and closes at the end', async () => {
    const service = new SdTaskService({ createEventSource });
    const task = service.watch({ id: 'a', source: { mode: 'sse', url: () => '/events' } });
    streams[0]?.onopen?.(new Event('open'));
    expect([task.value.connection, streams[0]?.url]).toEqual(['open', '/events']);
    streams[0]?.onmessage?.(message({ status: 'running', progress: 5 }));
    streams[0]?.onmessage?.(message({ status: 'succeeded' }));
    streams[0]?.onmessage?.(message({ status: 'running' }));
    await pass();
    expect(task.value).toMatchObject({ connection: 'closed', state: { status: 'succeeded' } });
    expect(streams[0]?.closed).toBe(true);
  });

  it('reconnects after an error or an unreadable message', async () => {
    const service = new SdTaskService({ createEventSource, random: () => 0.5 });
    const task = service.watch({ id: 'a', source: { mode: 'sse', url: '/events' } });
    streams[0]?.onerror?.(new Event('error'));
    expect([task.value.connection, streams[0]?.closed]).toEqual(['reconnecting', true]);
    await pass(1000);
    streams[1]?.onmessage?.(new MessageEvent('message', { data: '{' }));
    await pass();
    expect(task.value.error).toBeInstanceOf(SyntaxError);
    await pass(2000);
    expect(streams).toHaveLength(3);
    task.destroy();
    expect(streams[2]?.closed).toBe(true);
  });

  it('stops at once when streams are not available', () => {
    const service = new SdTaskService({ createEventSource: null });
    const task = service.watch({ id: 'a', source: { mode: 'sse', url: '/events' } });
    expect(task.value).toMatchObject({ connection: 'error', canRetry: true });
  });
});
