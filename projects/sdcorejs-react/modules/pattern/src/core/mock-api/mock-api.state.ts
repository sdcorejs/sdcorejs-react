// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/core/mock-api/mock-api.state and interceptor), MIT.
import type { SdApiFetch } from '../../../../../services/api/index.js';
import { ValueChannel, type SdValueObserver } from '../../../../../services/subscription.js';
import type { SdPatternResolvedConfiguration } from '../../configurations/pattern.configuration.js';
import { readSessionValue, writeSessionValue } from '../session-state.js';
import { PatternMockError, type PatternMockErrorBody } from './mock-api.model.js';
import type { PatternMockBackend } from './mock-backend.js';

/** Error the toolbar makes every mock request return. */
export type PatternMockFailure = 'none' | '500' | 'timeout' | '404' | '403';

/** Read state for an exact GET path, e.g. "orders" or "customers/12/documents". */
export interface PatternMockReadOverride {
  /** Serve only the first `limit` records of the collection. */
  readonly limit?: number;
  /** `error-once` lets a retry succeed while other cards remain available. */
  readonly mode?: 'normal' | 'loading' | 'error' | 'error-once';
}

/** How long a simulated timeout waits before the request fails. */
export const PATTERN_MOCK_TIMEOUT_MS = 3000;

const STATE_KEY = 'sd-pattern.mock-api';

const FAILURES: Readonly<Record<Exclude<PatternMockFailure, 'none' | 'timeout'>, PatternMockError>> = {
  '500': new PatternMockError(500, { message: 'Máy chủ gặp lỗi (mô phỏng 500).' }),
  '404': new PatternMockError(404, { message: 'Không tìm thấy bản ghi (mô phỏng 404).' }),
  '403': new PatternMockError(403, { message: 'Không có quyền thao tác (mô phỏng 403).' }),
};

/** Path segments of `url` under `baseUrl`, or `null` when the request is not for the pattern API. */
export function patternApiSegments(url: string, baseUrl: string): string[] | null {
  const path = url.split(/[?#]/)[0]!;
  const base = baseUrl.replace(/\/+$/, '');
  if (path !== base && !path.startsWith(base + '/')) return null;
  return path
    .slice(base.length)
    .split('/')
    .filter((segment) => segment.length > 0)
    .map((segment) => decodeURIComponent(segment));
}

/** Wait, or stop with the reason of the signal. Without `ms` it only ends that way. */
function wait(ms: number | null, signal?: AbortSignal | null): Promise<void> {
  return new Promise((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer);
      reject(signal!.reason as Error);
    };
    const timer =
      ms === null
        ? undefined
        : setTimeout(() => {
            signal?.removeEventListener('abort', stop);
            resolve();
          }, ms);
    if (signal?.aborted) stop();
    else signal?.addEventListener('abort', stop, { once: true });
  });
}

const answer = (status: number, body: unknown) =>
  status === 204
    ? new Response(null, { status })
    : new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/**
 * Toolbar state of the mock API (latency, simulated error, per-resource read overrides) and the lazily created backend.
 * `SdPatternProvider` creates it when `mockApi` is on.
 */
export class PatternMockApiState {
  readonly #configuration: Pick<SdPatternResolvedConfiguration, 'apiBaseUrl' | 'storage'>;
  readonly #latencyMs: ValueChannel<number>;
  readonly #failure: ValueChannel<PatternMockFailure>;
  #reads: Readonly<Record<string, PatternMockReadOverride>>;
  #backend?: Promise<PatternMockBackend>;

  constructor(configuration: Pick<SdPatternResolvedConfiguration, 'apiBaseUrl' | 'latencyMs' | 'storage'>) {
    this.#configuration = configuration;
    const stored = readSessionValue<{
      latencyMs?: number;
      failure?: PatternMockFailure;
      reads?: Record<string, PatternMockReadOverride>;
    }>(STATE_KEY, {});
    this.#latencyMs = new ValueChannel(stored.latencyMs ?? configuration.latencyMs);
    this.#failure = new ValueChannel<PatternMockFailure>(stored.failure ?? 'none');
    this.#reads = stored.reads ?? {};
  }

  get latencyMs(): SdValueObserver<number> {
    return this.#latencyMs;
  }

  get failure(): SdValueObserver<PatternMockFailure> {
    return this.#failure;
  }

  setLatency(latencyMs: number): void {
    this.#latencyMs.next(Math.max(0, latencyMs));
    this.#persist();
  }

  setFailure(failure: PatternMockFailure): void {
    this.#failure.next(failure);
    this.#persist();
  }

  /** Forces just the GET endpoint at this path; `undefined` removes the override. */
  setReadOverride(resource: string, override: PatternMockReadOverride | undefined): void {
    const others = Object.entries(this.#reads).filter(([name]) => name !== resource);
    this.#reads = Object.fromEntries(override ? [...others, [resource, override]] : others);
    this.#persist();
  }

  /** The backend, loaded on the first request so the seeds stay out of the host's bundle. */
  backend(): Promise<PatternMockBackend> {
    this.#backend ??= import('./mock-backend.factory.js').then((module) =>
      module.createPatternMockBackend(this.#configuration.storage),
    );
    return this.#backend;
  }

  /** Throws away created, updated and deleted records. */
  async resetData(): Promise<void> {
    (await this.backend()).reset();
  }

  /** Answers requests under `apiBaseUrl` and passes every other one on. */
  readonly fetch: SdApiFetch = (url, init) => {
    const segments = patternApiSegments(url, this.#configuration.apiBaseUrl);
    return segments ? this.#respond(url, segments, init) : globalThis.fetch(url, init);
  };

  async #respond(url: string, segments: readonly string[], init: RequestInit): Promise<Response> {
    const { method = 'GET', body, signal } = init;
    const failure = this.#failure.value;
    const path = segments.join('/');
    const read = method === 'GET' ? this.#reads[path] : undefined;
    if (read?.mode === 'loading') await wait(null, signal);
    if (failure === 'timeout') {
      await wait(PATTERN_MOCK_TIMEOUT_MS, signal);
      throw new TypeError('Hết thời gian chờ (mô phỏng).');
    }
    await wait(this.#latencyMs.value, signal);
    const backend = await this.backend();
    signal?.throwIfAborted();
    const failOnce = read?.mode === 'error-once' && this.#reads[path] === read;
    if (failOnce) this.setReadOverride(path, undefined);
    const simulated =
      read?.mode === 'error' || failOnce
        ? FAILURES['500']
        : failure === 'none'
          ? undefined
          : FAILURES[failure];
    try {
      if (simulated) throw simulated;
      const query = new URLSearchParams(url.split('#')[0]!.split('?')[1]);
      const input: unknown = typeof body === 'string' ? JSON.parse(body) : null;
      const result = backend.handle(method, segments, query, input, read?.limit);
      return answer(result.status ?? 200, result.body);
    } catch (error) {
      if (error instanceof PatternMockError)
        return answer(error.status, error.body satisfies PatternMockErrorBody);
      throw error;
    }
  }

  #persist(): void {
    writeSessionValue(STATE_KEY, {
      latencyMs: this.#latencyMs.value,
      failure: this.#failure.value,
      ...(Object.keys(this.#reads).length ? { reads: this.#reads } : {}),
    });
  }
}
