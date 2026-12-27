// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/keycloak/keycloak.module.ts provideSdKeycloak), MIT.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useObserved } from '../../../services/use-observed.js';
import type { ISdKeycloakConfiguration, SdKeycloakTenantConfig } from './keycloak.model.js';
import type { SdKeycloakService } from './keycloak.service.js';

const KeycloakContext = createContext<SdKeycloakService | null>(null);

export interface SdKeycloakProviderProps {
  /** Made once, outside React. `SdKeycloakInterceptor` uses the same one. */
  readonly service: SdKeycloakService;
  /** The realm, or how to load it. Read once. */
  readonly configuration: SdKeycloakTenantConfig | ISdKeycloakConfiguration;
  /** Shown until Keycloak has answered. */
  readonly loading?: ReactNode;
  readonly children?: ReactNode;
}

/**
 * Show the application after Keycloak has answered, also when nobody is signed in. A wrong configuration goes to the
 * nearest error boundary.
 */
export function SdKeycloakProvider({ service, configuration, loading, children }: SdKeycloakProviderProps) {
  const [state, change] = useState<{ readonly service: SdKeycloakService; readonly error?: unknown }>();
  const [first] = useState(configuration);
  useEffect(() => {
    let current = true;
    service.init(first).then(
      () => current && change({ service }),
      (error: unknown) => current && change({ service, error }),
    );
    return () => {
      current = false;
    };
  }, [service, first]);
  if (state?.service !== service) return loading;
  if (state.error !== undefined) throw state.error;
  return <KeycloakContext.Provider value={service}>{children}</KeycloakContext.Provider>;
}

export interface SdKeycloak {
  readonly service: SdKeycloakService;
  /** Whether a user is signed in. The component renders again when it changes. */
  readonly authenticated: boolean;
  readonly login: () => Promise<void>;
  readonly logout: () => Promise<void>;
}

export function useSdKeycloak(): SdKeycloak {
  const service = useContext(KeycloakContext);
  if (!service) throw new Error('useSdKeycloak requires SdKeycloakProvider');
  const authenticated = useObserved(service.authenticated);
  return { service, authenticated, login: service.login, logout: service.logout };
}
