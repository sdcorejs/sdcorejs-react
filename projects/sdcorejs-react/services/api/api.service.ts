import { BrowserUtilities } from '@sdcorejs/utils/fns';
import { FilePickerCancelledError } from '@sdcorejs/utils/errors';
import { SdCacheService } from '../cache/index.js';
import { SdLoadingService } from '../loading/index.js';
import { digestSdPersistenceKey, SdGraphSerializer } from '../persistence/index.js';
import {
  SdApiHttpError,
  type SdApiFetch,
  type SdApiHandler,
  type SdApiRequest,
  type SdApiRetryOption,
  type ISdApiConfiguration,
  type SdGetOption,
  type SdPostOption,
  type SdPutOption,
  type SdDeleteOption,
  type SdPatchOption,
} from './api.model.js';
import { findHandler, prepareRequest, SdApiHandlerRegistry, send } from './transport.js';

const maxTimer = 2147483647;
const transientStatuses = new Set([0, 408, 425, 429, 500, 502, 503, 504]);
function bounded(value: number | undefined, fallback: number, max = maxTimer) {
  return value === undefined || !Number.isFinite(value) ? fallback : Math.max(0, Math.min(max, value));
}
function policy(retry?: SdApiRetryOption) {
  return {
    attempts: Math.floor(bounded(retry?.attempts, 0, 10)),
    delayMs: bounded(retry?.delayMs, 0),
    backoff: bounded(retry?.backoff, 1) || 1,
    mutations: retry?.mutations === true,
    retryWhen: retry?.retryWhen,
  };
}
function retryTransient(error: unknown) {
  return (
    (error instanceof SdApiHttpError && transientStatuses.has(error.status)) ||
    ((error instanceof Error || error instanceof DOMException) && error.name === 'TimeoutError')
  );
}
/** Two callers can name the same parameters in another order. Values of one name keep their order. */
function sortParams(url: string) {
  const [address = '', fragment] = url.split('#', 2);
  const start = address.indexOf('?');
  if (start < 0) return url;
  const params = new URLSearchParams(address.slice(start));
  params.sort();
  return [address.slice(0, start), params.toString(), fragment];
}
function aborted() {
  return new DOMException('The operation was aborted', 'AbortError');
}

interface SharedRequest {
  key?: string;
  controller: AbortController;
  promise: Promise<unknown>;
  owners: number;
  done: boolean;
  timer?: ReturnType<typeof setTimeout>;
}

/** Fetch-backed service. Response generic T defaults to unknown and is not runtime schema validation. */
export class SdApiService {
  readonly http: SdApiFetch;
  readonly registry = new SdApiHandlerRegistry();
  readonly #configuration: ISdApiConfiguration;
  readonly #cache: SdCacheService;
  readonly #loading: SdLoadingService;
  readonly #serializer = new SdGraphSerializer();
  readonly #shared = new Map<string, SharedRequest>();
  readonly #active = new Set<SharedRequest>();
  readonly #ids = new WeakMap<object, number>();
  #nextId = 0;
  #destroyed = false;

  constructor(configuration: ISdApiConfiguration = {}) {
    this.#configuration = configuration;
    this.http = configuration.fetch ?? ((url, init) => globalThis.fetch(url, init));
    this.#cache = configuration.cache ?? new SdCacheService();
    this.#loading = configuration.loading ?? new SdLoadingService();
  }

  get = <T = unknown>(url: string, option?: SdGetOption): Promise<T> => {
    return this.#execute<T>(url, 'GET', undefined, option);
  };

  post = <T = unknown>(url: string, body?: unknown, option?: SdPostOption): Promise<T> => {
    return this.#execute<T>(url, 'POST', body, option);
  };

  put = <T = unknown>(url: string, body?: unknown, option?: SdPutOption): Promise<T> => {
    return this.#execute<T>(url, 'PUT', body, option);
  };

  patch = <T = unknown>(url: string, body?: unknown, option?: SdPatchOption): Promise<T> => {
    return this.#execute<T>(url, 'PATCH', body, option);
  };

  delete = <T = unknown>(url: string, option?: SdDeleteOption): Promise<T> => {
    return this.#execute<T>(url, 'DELETE', undefined, option);
  };

  upload = async <T = unknown>(
    url: string,
    option?: { extensions?: string[]; maxSizeInMb?: number },
  ): Promise<T | null | undefined> => {
    let file: File | File[];
    try {
      file = await BrowserUtilities.upload(option);
    } catch (error) {
      // why: từ `@sdcorejs/utils` 1.2, huỷ/timeout hộp chọn file reject `FilePickerCancelledError` thay vì
      // resolve rỗng. Hợp đồng của `upload()` là huỷ thì trả `undefined` và không gửi request.
      if (error instanceof FilePickerCancelledError) return undefined;
      throw error;
    }
    if (!Array.isArray(file) && file) {
      return this.uploadFile<T>(url, file);
    }
    return undefined;
  };

  uploadFile = async <T = unknown>(url: string, file: File | null | undefined): Promise<T | null> => {
    if (!file) return null;
    if (file.name.lastIndexOf('.') === -1) throw new Error('Invalid file extension');

    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.post<T>(url, formData, { dedupe: false });
  };

  async #execute<T>(
    url: string,
    method: SdApiRequest['method'],
    body: unknown,
    option: SdGetOption = {},
  ): Promise<T> {
    if (this.#destroyed || option.signal?.aborted) throw aborted();
    const handler = findHandler(url, [this.#configuration, ...this.registry.configurations()]);
    const request = prepareRequest(url, method, body, option, handler);
    const timeout = bounded(option.timeout ?? handler?.timeout, 60_000);
    const retry = policy(option.retry);
    const dedupe = option.dedupe ?? option.autoCache ?? method === 'GET';
    const replay = bounded(option.dedupeWindowMs, 1000);
    const key = dedupe || option.cacheOption ? this.#key(request, handler, timeout, retry) : undefined;
    const cache = key && option.cacheOption ? this.#cache.create<T>(key, option.cacheOption) : undefined;
    try {
      const hit = cache?.snapshot();
      if (hit?.present) return hit.value;
      const loading = option.loading
        ? this.#loading.start(option.loading === true ? 'body' : option.loading)
        : undefined;
      try {
        const shareKey = key && dedupe ? key + '@' + replay : undefined;
        const shared = shareKey ? this.#shared.get(shareKey) : undefined;
        const job =
          shared ??
          this.#start(shareKey, replay, (signal) => this.#run(signal, request, handler, timeout, retry));
        const value = await this.#join(job, option.signal);
        if (this.#destroyed || option.signal?.aborted) throw aborted();
        cache?.set(value as T);
        return value as T;
      } finally {
        loading?.close();
      }
    } finally {
      cache?.release();
    }
  }

  #id(value?: object) {
    if (!value) return;
    const id = this.#ids.get(value) ?? ++this.#nextId;
    this.#ids.set(value, id);
    return id;
  }

  #key(
    request: SdApiRequest,
    handler: SdApiHandler | undefined,
    timeout: number,
    retry: ReturnType<typeof policy>,
  ) {
    // Hash the post-interception headers too. Never share responses across distinct credentials.
    try {
      const descriptor = {
        ...request,
        url: sortParams(request.url),
        headers: Array.from(request.headers, ([key, value]) => [key, value]),
        handler: this.#id(handler),
        timeout,
        retry: { ...retry, retryWhen: this.#id(retry.retryWhen) },
      };
      return 'sd-api@1:' + digestSdPersistenceKey(this.#serializer.stringify(descriptor));
    } catch {
      // Binary or unsupported request identities bypass both caches.
      return undefined;
    }
  }

  #start(key: string | undefined, replay: number, run: (signal: AbortSignal) => Promise<unknown>) {
    const controller = new AbortController();
    const job: SharedRequest = { key, controller, promise: run(controller.signal), done: false, owners: 0 };
    this.#active.add(job);
    if (key) this.#shared.set(key, job);
    void job.promise.then(
      () => {
        job.done = true;
        if (key && replay && !controller.signal.aborted)
          job.timer = setTimeout(() => this.#evict(job), replay);
        else this.#evict(job);
      },
      () => this.#evict(job),
    );
    return job;
  }

  #evict(job: SharedRequest) {
    if (job.timer !== undefined) clearTimeout(job.timer);
    if (job.key && this.#shared.get(job.key) === job) this.#shared.delete(job.key);
    this.#active.delete(job);
  }

  #join(job: SharedRequest, signal?: AbortSignal) {
    job.owners++;
    return new Promise<unknown>((resolve, reject) => {
      let settled = false;
      const release = () => {
        if (settled) return false;
        settled = true;
        signal?.removeEventListener('abort', cancel);
        job.owners--;
        return true;
      };
      const cancel = () => {
        if (!release()) return;
        if (!job.owners && !job.done) {
          this.#evict(job);
          job.controller.abort(aborted());
        }
        reject(aborted());
      };
      job.promise.then(
        (value) => {
          if (release()) resolve(value);
        },
        (error) => {
          if (release()) reject(error);
        },
      );
      if (signal?.aborted) cancel();
      else signal?.addEventListener('abort', cancel, { once: true });
    });
  }

  async #run(
    signal: AbortSignal,
    request: SdApiRequest,
    handler: SdApiHandler | undefined,
    timeout: number,
    retry: ReturnType<typeof policy>,
  ) {
    for (let attempt = 1; ; attempt++) {
      signal.throwIfAborted();
      try {
        return await this.#attempt(signal, request, handler, timeout);
      } catch (error) {
        signal.throwIfAborted();
        if (
          attempt > retry.attempts ||
          (request.method !== 'GET' && !retry.mutations) ||
          (error instanceof Error && error.name === 'AbortError')
        )
          throw error;
        if (!(retry.retryWhen ?? retryTransient)(error, attempt)) throw error;
        const delay = Math.min(maxTimer, retry.delayMs * retry.backoff ** (attempt - 1));
        if (delay > 0) await wait(delay, signal);
      }
    }
  }

  async #attempt(
    signal: AbortSignal,
    request: SdApiRequest,
    handler: SdApiHandler | undefined,
    timeout: number,
  ) {
    const controller = new AbortController();
    const cancel = () => controller.abort(aborted());
    signal.addEventListener('abort', cancel, { once: true });
    const timer = timeout
      ? setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), timeout)
      : undefined;
    // A fixture or custom transport may ignore abort. Reject promptly and suppress late mapping/cache writes.
    const stopped = new Promise<never>((_, reject) => {
      controller.signal.addEventListener('abort', () => reject(controller.signal.reason), { once: true });
    });
    try {
      return await Promise.race([send(this.http, request, controller.signal, handler), stopped]);
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
    }
  }

  /** Abort all pending calls and discard replayed successes. */
  cancelAll() {
    for (const job of this.#active) {
      this.#evict(job);
      if (!job.done) job.controller.abort(aborted());
    }
  }

  /** Permanently close this instance, including owned services and handlers. */
  destroy() {
    if (this.#destroyed) return;
    this.#destroyed = true;
    this.cancelAll();
    this.registry.clear();
    if (!this.#configuration.cache) this.#cache.destroy();
    if (!this.#configuration.loading) this.#loading.destroy();
  }
}

function wait(delay: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const cancel = () => {
      clearTimeout(timer);
      reject(aborted());
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', cancel);
      resolve();
    }, delay);
    signal.addEventListener('abort', cancel, { once: true });
  });
}
