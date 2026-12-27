// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/keycloak/keycloak.interceptor.ts), MIT.
import type { SdApiFetch, SdApiInterceptor } from '../../../services/api/index.js';
import { sdMatchesSecureRoute } from '../../../utilities/extensions/index.js';
import type { SdKeycloakService } from './keycloak.service.js';

/** Sends the access token with the requests that `secureRoutes` covers. All other requests pass unchanged. */
export class SdKeycloakInterceptor implements SdApiInterceptor {
  readonly #service: SdKeycloakService;

  constructor(service: SdKeycloakService) {
    this.#service = service;
  }

  /** A request fails when its token cannot be renewed. */
  intercept = async (url: string, init: RequestInit, next: SdApiFetch): Promise<Response> => {
    if (!sdMatchesSecureRoute(url, this.#service.config?.secureRoutes)) return next(url, init);
    const token = await this.#service.freshToken();
    if (!token) return next(url, init);
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${token}`);
    return next(url, { ...init, headers });
  };
}
