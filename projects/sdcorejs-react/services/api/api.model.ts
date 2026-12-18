import type { SdCacheOption, SdCacheService } from '../cache/index.js';
import type { SdLoadingService } from '../loading/index.js';
import type { SdNotifyService } from '../notify/index.js';
import type { I18nKey, I18nParams } from '../../i18n/index.js';

export type SdApiResponseType = 'arraybuffer' | 'blob' | 'json' | 'text';
export type SdApiFetch = (url: string, init: RequestInit) => Promise<Response>;
type Param = string | number | boolean;

export interface SdApiHttpOption {
  headers?: Headers | Record<string, string | string[]>;
  params?: URLSearchParams | Record<string, Param | readonly Param[]>;
  observe?: 'body';
  responseType?: SdApiResponseType;
  withCredentials?: boolean;
}

export interface SdApiRetryOption {
  /** Retries after the initial attempt, capped at ten. */
  attempts: number;
  /** Delay before retrying, in milliseconds. Defaults to zero. */
  delayMs?: number;
  /** Multiplier for each subsequent delay. Defaults to one. */
  backoff?: number;
  /** Overrides the transient error predicate. Attempt numbering begins at one. */
  retryWhen?: (error: unknown, attempt: number) => boolean;
  /** Required for any retry of POST, PATCH, PUT or DELETE. */
  mutations?: boolean;
}

export interface SdApiOption {
  cacheOption?: SdCacheOption;
  /** Per-attempt timeout in milliseconds, including body parsing. Defaults to 60000. Zero means no limit. */
  timeout?: number;
  /** Aborting one caller leaves other owners of a shared request active. */
  signal?: AbortSignal;
  /** Defaults to true for GET and false for mutations. */
  dedupe?: boolean;
  /** Successful replay duration in milliseconds. Zero keeps in-flight sharing only. */
  dedupeWindowMs?: number;
  retry?: SdApiRetryOption;
  /** @deprecated Prefer dedupe, which takes precedence. */
  autoCache?: boolean;
  /** Show an overlay for this caller. True targets the body. */
  loading?: boolean | string;
}

export type SdGetOption = SdApiHttpOption & SdApiOption;
export type SdPostOption = SdGetOption;
export type SdPutOption = SdGetOption;
export type SdPatchOption = SdGetOption;
export type SdDeleteOption = SdGetOption;

/** Fetch request before body encoding. Prefer setHeaders for additive changes. */
export interface SdApiRequest {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  url: string;
  body: unknown;
  headers: Headers;
  withCredentials: boolean;
  responseType: SdApiResponseType;
}
export type SdApiRequestUpdate = Partial<Omit<SdApiRequest, 'method'>> & {
  setHeaders?: Record<string, string>;
};

export interface SdApiHandler {
  hosts: readonly string[];
  intercept?: (request: SdApiRequest) => SdApiRequestUpdate;
  beforeRemote?: (request: SdApiRequest) => void | Promise<void>;
  afterRemote?: (response: Response | Error) => void | Promise<void>;
  mapResponse?(body: unknown): unknown;
  timeout?: number;
}

export interface ISdApiConfiguration {
  handlers?: readonly SdApiHandler[];
  /** Defaults to global fetch. Supply a fixture transport for tests. */
  fetch?: SdApiFetch;
  /** Externally supplied services retain their own lifecycle. */
  cache?: SdCacheService;
  loading?: SdLoadingService;
}

/** What SdServicesProvider gives to an interceptor. */
export interface SdApiInterceptorContext {
  readonly notify: SdNotifyService;
  /** Translate with the language of the page at the time of the call. */
  readonly t: (key: I18nKey, params?: I18nParams) => string;
  /** The transport behind every interceptor. */
  readonly fetch: SdApiFetch;
}

/** Sees every request of SdApiService, including each retry. */
export interface SdApiInterceptor {
  /** Call `next` to continue, then return its response or throw its error. */
  intercept(url: string, init: RequestInit, next: SdApiFetch): Promise<Response>;
  /** Stop timers and requests. The provider calls it when it leaves the page. */
  destroy?(): void;
}

/** Create an interceptor without side effects. Each provider has its own instance. */
export type SdApiInterceptorFactory = (context: SdApiInterceptorContext) => SdApiInterceptor;

/** Successful HTTP response whose business envelope reports a failure. */
export class SdApiError<TBody = unknown> extends Error {
  override readonly name = 'SdApiError';
  constructor(
    readonly body: TBody,
    message?: string,
  ) {
    super(
      message ??
        (body &&
        typeof body === 'object' &&
        'message' in body &&
        typeof body.message === 'string' &&
        body.message.trim()
          ? body.message
          : 'The API response envelope reported ok: false'),
    );
  }
}

/**
 * Non-successful HTTP response or transport failure (status zero). A successful status means that the
 * answer was not JSON. `body` then holds its text.
 */
export class SdApiHttpError extends Error {
  override readonly name = 'SdApiHttpError';
  constructor(
    readonly status: number,
    readonly body: unknown,
    readonly response?: Response,
  ) {
    super(status ? 'HTTP ' + status : 'Network request failed', { cause: body });
  }
}
