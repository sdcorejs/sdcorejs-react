import type { SdApiFetch, SdApiInterceptor } from '../../services/api/index.js';

export interface SdUnauthorizedOption {
  /** End the session of the application, for example by opening the sign-in page. */
  signout: () => void;
}

/** Several requests can fail together. They end the session once. */
const windowMs = 3000;

/** Sign out when a request is answered with 401. The caller still receives the response. */
export class SdUnauthorizedInterceptor implements SdApiInterceptor {
  readonly #signout: () => void;
  #last = -Infinity;

  constructor({ signout }: SdUnauthorizedOption) {
    this.#signout = signout;
  }

  intercept = async (url: string, init: RequestInit, next: SdApiFetch): Promise<Response> => {
    const response = await next(url, init);
    // Only time opens the window again. A public address can answer 200 after the session has ended.
    if (response.status === 401 && Date.now() - this.#last >= windowMs) {
      this.#last = Date.now();
      this.#signout();
    }
    return response;
  };
}
