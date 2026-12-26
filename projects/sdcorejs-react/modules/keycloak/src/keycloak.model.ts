// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/keycloak/keycloak.configuration.ts), MIT.
import type { MaybeAsync } from '@sdcorejs/utils/models';

/** The Keycloak realm of the application. */
export interface SdKeycloakTenantConfig {
  /** Address of the Keycloak server, for example `https://sso.example.com`. */
  readonly url: string;
  readonly realm: string;
  readonly clientId: string;
  /**
   * Requests that carry the access token: paths of this application (`/api/v1`) or absolute addresses
   * (`https://api.example.com/v1`). `/api/v1` covers `/api/v1/users`, not `/api/v1beta` and no other host. Without routes
   * no request carries the token.
   */
  readonly secureRoutes?: readonly string[];
  /** Page in the public folder that finishes the silent sign-in. `silent-renew` stands for `/silent-renew.html`. */
  readonly silentRenewUrl?: string;
  /** Static page in the public folder for when Keycloak cannot start. `auth-keycloak-error` by default. */
  readonly authErrorUrl?: string;
}

export interface ISdKeycloakConfiguration {
  /** Runs once, before the application appears. */
  readonly loadTenantConfig: () => MaybeAsync<SdKeycloakTenantConfig>;
}
