import type { SdApiFetch, SdApiInterceptor, SdApiInterceptorContext } from '../../services/api/index.js';

export interface SdNoInternetOption {
  /**
   * Address that tells a lost connection from a refused request. Any HTTP status counts as a connection.
   * Use a small static file on the same origin. Defaults to `/favicon.ico`.
   */
  probeUrl?: string;
  /** Defaults to reloading the page. */
  reload?: () => void;
}

const pollMs = 3000;

/**
 * Tell the user why requests fail: no connection, a request the browser blocked, or maintenance (503).
 * While offline it checks the connection every three seconds. The caller still receives the failure.
 */
export class SdNoInternetInterceptor implements SdApiInterceptor {
  readonly #context: SdApiInterceptorContext;
  readonly #probeUrl: string;
  readonly #reload: () => void;
  #offline = false;
  #timer?: ReturnType<typeof setInterval>;
  #probing?: AbortController;
  #hide?: () => void;

  constructor(context: SdApiInterceptorContext, option: SdNoInternetOption = {}) {
    this.#context = context;
    this.#probeUrl = option.probeUrl ?? '/favicon.ico';
    this.#reload = option.reload ?? (() => globalThis.location.reload());
  }

  intercept = async (url: string, init: RequestInit, next: SdApiFetch): Promise<Response> => {
    const { notify, t } = this.#context;
    try {
      const response = await next(url, init);
      if (response.status === 503) notify.warning(t('core.interceptor.no-internet.maintenance'));
      return response;
    } catch (error) {
      const cancelled = init.signal?.aborted || (error instanceof Error && error.name === 'AbortError');
      if (!cancelled && !this.#offline) await this.#explain();
      throw error;
    }
  };

  destroy() {
    this.#stop();
    this.#hide?.();
    this.#offline = false;
  }

  async #explain() {
    const { notify, t } = this.#context;
    this.#offline = true;
    const online = await this.#probe();
    if (online === undefined) return;
    if (online) {
      this.#offline = false;
      notify.error(t('core.interceptor.no-internet.cors-error'));
      return;
    }
    this.#hide = notify.show('warning', t('core.interceptor.no-internet.offline'), {
      duration: 0,
      actionLabel: t('core.common.reload'),
      onAction: this.#reload,
    });
    this.#timer = setInterval(() => void this.#check(), pollMs);
  }

  async #check() {
    if (!(await this.#probe())) return;
    const { notify, t } = this.#context;
    this.destroy();
    this.#hide = notify.show('success', t('core.interceptor.no-internet.restored'), {
      duration: 5000,
      actionLabel: t('core.common.reload'),
      onAction: this.#reload,
    });
  }

  /** True with a connection, false without one, undefined when a later check or the teardown replaced it. */
  async #probe(): Promise<boolean | undefined> {
    this.#probing?.abort();
    const probing = new AbortController();
    this.#probing = probing;
    try {
      // A cached answer would look like a connection.
      await this.#context.fetch(this.#probeUrl, { method: 'GET', cache: 'no-store', signal: probing.signal });
      return probing.signal.aborted ? undefined : true;
    } catch {
      return probing.signal.aborted ? undefined : false;
    }
  }

  #stop() {
    clearInterval(this.#timer);
    this.#probing?.abort();
  }
}
