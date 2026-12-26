// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/keycloak/keycloak.service.ts), MIT.
// React differences: keycloak-js loads on the first use, a second `init` joins the first one, and components hear when
// the user signs in or out.
import type Keycloak from 'keycloak-js';
import { resolveMaybeAsync } from '@sdcorejs/utils/models';
import { ValueChannel, type SdValueObserver } from '../../../services/subscription.js';
import type { ISdKeycloakConfiguration, SdKeycloakTenantConfig } from './keycloak.model.js';

export interface SdKeycloakServiceOption {
  /** Open the error page. Loads the whole page by default, so it also works when the application is broken. */
  readonly redirect?: (url: string) => void;
}

/** Seconds a token must still be valid. A token closer to its end is renewed first. */
const margin = 30;

/** Signs users in with Keycloak and keeps the access token fresh. Make one for the application, outside React. */
export class SdKeycloakService {
  readonly #redirect: (url: string) => void;
  readonly #authenticated = new ValueChannel(false);
  #keycloak?: Keycloak;
  #config?: SdKeycloakTenantConfig;
  #started?: Promise<boolean>;

  constructor({ redirect = (url) => window.location.assign(url) }: SdKeycloakServiceOption = {}) {
    this.#redirect = redirect;
  }

  /** The client of `keycloak-js`, for roles, claims and the user profile. Undefined before `init`. */
  get keycloak(): Keycloak | undefined {
    return this.#keycloak;
  }

  get config(): SdKeycloakTenantConfig | undefined {
    return this.#config;
  }

  /** Whether a user is signed in. */
  get authenticated(): SdValueObserver<boolean> {
    return this.#authenticated;
  }

  /**
   * Find out whether a user is signed in, without asking for a sign-in. `SdKeycloakProvider` calls it. When Keycloak
   * does not answer, the static error page opens.
   * @returns whether a user is signed in
   * @throws Error when `url`, `realm` or `clientId` is missing, or when `keycloak-js` is not installed
   */
  readonly init = (configuration: SdKeycloakTenantConfig | ISdKeycloakConfiguration): Promise<boolean> => {
    this.#started ??= this.#start(configuration).catch((error: unknown) => {
      // Nothing has started, so the application may try again.
      this.#started = undefined;
      throw error;
    });
    return this.#started;
  };

  readonly login = async (): Promise<void> => {
    await this.#client().login();
  };

  /** Sign out and come back to the start of the application. */
  readonly logout = async (): Promise<void> => {
    await this.#client().logout({ redirectUri: window.location.origin });
  };

  readonly getToken = (): string | undefined => this.#keycloak?.token;

  readonly getIsAuthenticated = (): boolean => this.#keycloak?.authenticated ?? false;

  /** The access token, renewed when it is about to end. Undefined without a user. */
  readonly freshToken = async (): Promise<string | undefined> => {
    if (!this.#keycloak?.authenticated) return undefined;
    await this.#keycloak.updateToken(margin);
    return this.#keycloak.token;
  };

  #client() {
    if (!this.#keycloak) throw new Error('[SdKeycloakService] Call init first, or use SdKeycloakProvider.');
    return this.#keycloak;
  }

  async #start(configuration: SdKeycloakTenantConfig | ISdKeycloakConfiguration): Promise<boolean> {
    const config =
      'loadTenantConfig' in configuration
        ? await resolveMaybeAsync(configuration.loadTenantConfig())
        : configuration;
    check(config);
    this.#config = config;
    const errorPage = page(config.authErrorUrl || 'auth-keycloak-error');
    // Already there. Another start would fail and open the page again and again.
    if (window.location.pathname === new URL(errorPage).pathname) return false;
    const client = await load(config);
    this.#keycloak = client;
    const tell = () => this.#authenticated.next(client.authenticated ?? false);
    client.onAuthSuccess = tell;
    client.onAuthLogout = tell;
    client.onAuthRefreshError = tell;
    client.onTokenExpired = () => {
      client.updateToken(margin).catch(() => {
        console.warn('[SdKeycloakService] The token could not be renewed. The user has to sign in again.');
        void client.login();
      });
    };
    try {
      await client.init({
        onLoad: 'check-sso',
        silentCheckSsoRedirectUri: page(config.silentRenewUrl || 'silent-renew'),
        // The iframe can reload the page without end in browsers that block third-party cookies.
        checkLoginIframe: false,
      });
      tell();
      return this.#authenticated.value;
    } catch (error) {
      console.error('[SdKeycloakService] Keycloak did not start', error);
      this.#redirect(errorPage);
      return false;
    }
  }
}

async function load({ url, realm, clientId }: SdKeycloakTenantConfig): Promise<Keycloak> {
  let module: typeof import('keycloak-js');
  try {
    module = await import('keycloak-js');
  } catch (error) {
    throw new Error('[SdKeycloakService] Install keycloak-js to sign users in with Keycloak.', {
      cause: error,
    });
  }
  return new module.default({ url, realm, clientId });
}

function check(config: SdKeycloakTenantConfig | null | undefined): asserts config {
  const missing = (['url', 'realm', 'clientId'] as const).filter((field) => !config?.[field]?.trim());
  if (missing.length) throw new Error(`[SdKeycloakService] Missing configuration: ${missing.join(', ')}.`);
  if (!config?.secureRoutes)
    console.warn(
      "[SdKeycloakService] secureRoutes is missing, so no request carries the access token. List the addresses of the API, such as '/api/v1', or pass [] when no request needs a token.",
    );
}

/** Address of a page in the public folder. The name may start with a slash and end in `.html`. */
function page(name: string) {
  const base = name
    .trim()
    .replace(/^\/+/, '')
    .replace(/\.html$/i, '');
  return `${window.location.origin}/${base}.html`;
}
