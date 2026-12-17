import {
  SdApiError,
  SdApiHttpError,
  type SdApiHandler,
  type SdApiRequest,
  type SdApiFetch,
  type SdGetOption,
  type ISdApiConfiguration,
} from './api.model.js';

/** Each registration owns exactly one removal, even with duplicate configurations. */
export class SdApiHandlerRegistry {
  #entries = new Set<ISdApiConfiguration>();
  configurations = (): readonly ISdApiConfiguration[] => [...this.#entries];
  register(configuration: ISdApiConfiguration): () => void {
    const item = { ...configuration };
    this.#entries.add(item);
    return () => {
      this.#entries.delete(item);
    };
  }
  clear() {
    this.#entries.clear();
  }
}

function parseRoute(value: string, base: string) {
  if (!value?.trim()) return;
  try {
    const url = new URL(value, base);
    if ((url.protocol === 'http:' || url.protocol === 'https:') && !url.username && !url.password) return url;
  } catch {
    /* Invalid routes never receive handler credentials. */
  }
}

export function findHandler(url: string, configurations: readonly ISdApiConfiguration[]) {
  const base = globalThis.location?.origin ?? 'http://sdcorejs.invalid';
  const request = parseRoute(url, base);
  if (!request) return;
  let best = -1;
  let match: SdApiHandler | undefined;
  for (const configuration of configurations) {
    for (const handler of configuration.handlers ?? []) {
      for (const host of handler.hosts) {
        const route = parseRoute(host, base);
        if (!route || route.origin !== request.origin) continue;
        const prefix = route.pathname.replace(/\/$/, '');
        if (
          prefix.length > best &&
          (request.pathname === prefix || request.pathname.startsWith(prefix + '/'))
        ) {
          best = prefix.length;
          match = handler;
        }
      }
    }
  }
  return match;
}

export function prepareRequest(
  url: string,
  method: SdApiRequest['method'],
  body: unknown,
  options: SdGetOption,
  handler?: SdApiHandler,
): SdApiRequest {
  if (!url.trim()) throw new Error('Invalid URL');
  const params = options.params instanceof URLSearchParams ? options.params : new URLSearchParams();
  if (!(options.params instanceof URLSearchParams)) {
    for (const [name, value] of Object.entries(options.params ?? {})) {
      for (const item of Array.isArray(value) ? value : [value]) params.append(name, String(item));
    }
  }
  if (params.size) {
    const fragment = url.indexOf('#');
    const path = fragment < 0 ? url : url.slice(0, fragment);
    url =
      path +
      (path.includes('?') ? '&' : '?') +
      params.toString().replaceAll('+', '%20') +
      url.slice(path.length);
  }

  const headers = options.headers instanceof Headers ? new Headers(options.headers) : new Headers();
  if (!(options.headers instanceof Headers)) {
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      for (const item of Array.isArray(value) ? value : [value]) headers.append(key, item);
    }
  }
  const request: SdApiRequest = {
    method,
    url,
    body: body ?? null,
    headers,
    responseType: options.responseType ?? 'json',
    withCredentials: options.withCredentials ?? false,
  };
  const update = handler?.intercept?.(request);
  const result = { ...request, ...update, method, headers: new Headers(update?.headers ?? headers) };
  for (const [key, value] of Object.entries(update?.setHeaders ?? {})) result.headers.set(key, value);
  if (result.body instanceof FormData) result.headers.delete('Content-Type');
  return result;
}

function encode(request: SdApiRequest): BodyInit | null {
  const { body, headers } = request;
  if (body == null) return null;
  if (
    typeof body === 'string' ||
    body instanceof FormData ||
    body instanceof Blob ||
    body instanceof ArrayBuffer ||
    body instanceof URLSearchParams
  )
    return body;
  if (ArrayBuffer.isView(body))
    return new Uint8Array(new Uint8Array(body.buffer, body.byteOffset, body.byteLength));
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  return JSON.stringify(body);
}

async function decode(response: Response, type: SdApiRequest['responseType']): Promise<unknown> {
  if (response.status === 204 || response.status === 205) return null;
  if (type === 'blob') return response.blob();
  if (type === 'arraybuffer') return response.arrayBuffer();
  const text = await response.text();
  if (type === 'text') return text;
  if (!text) return null;
  try {
    // Some servers put this prefix before JSON, so that a script tag cannot read it.
    return JSON.parse(text.replace(/^\)\]\}',?\n/, '')) as unknown;
  } catch {
    // A proxy or a sign-in page can answer 200 with HTML. The caller needs the status and the text.
    if (response.ok) throw new SdApiHttpError(response.status, text, response);
    return text;
  }
}

export async function send(
  fetch: SdApiFetch,
  source: SdApiRequest,
  signal: AbortSignal,
  handler?: SdApiHandler,
) {
  const request = { ...source, headers: new Headers(source.headers) };
  const before = handler?.beforeRemote?.(request);
  if (before) await before;
  signal.throwIfAborted();
  // A server that can answer with a page or with JSON chooses by this header.
  if (!request.headers.has('Accept')) request.headers.set('Accept', 'application/json, text/plain, */*');
  const init: RequestInit = {
    method: request.method,
    headers: request.headers,
    signal,
    body: encode(request),
    credentials: request.withCredentials ? 'include' : 'same-origin',
  };
  let response: Response;
  let body: unknown;
  try {
    try {
      response = await fetch(request.url, init);
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') throw error;
      throw new SdApiHttpError(0, error);
    }
    signal.throwIfAborted();
    body = await decode(response, request.responseType);
    if (!response.ok) throw new SdApiHttpError(response.status, body, response);
  } catch (error) {
    signal.throwIfAborted();
    if (error instanceof Error) {
      try {
        await handler?.afterRemote?.(error);
      } catch {
        /* Preserve the original failure. */
      }
    }
    throw error;
  }
  signal.throwIfAborted();
  await handler?.afterRemote?.(response);
  signal.throwIfAborted();
  if (body !== null && typeof body === 'object' && 'ok' in body && body.ok === false)
    throw new SdApiError(body);
  return handler?.mapResponse ? handler.mapResponse(body) : body;
}
