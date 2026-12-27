import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useObserved } from '../../../services/use-observed.js';
import type { ISdAuthConfiguration, SdAuthInfo } from './auth.model.js';
import { SdAuthService } from './auth.service.js';

const AuthContext = createContext<SdAuthService | null>(null);

export type SdAuthProviderProps = { readonly children?: ReactNode } & (
  | {
      /** Keep it outside the component. */
      readonly configuration: ISdAuthConfiguration;
      readonly service?: undefined;
    }
  | {
      /** A service made outside React, to share it with the route loaders. */
      readonly service: SdAuthService;
      readonly configuration?: undefined;
    }
);

/** Make the user, the sign-out and the guards known to the components inside. */
export function SdAuthProvider({ configuration, service, children }: SdAuthProviderProps) {
  const own = useMemo(() => service ?? new SdAuthService(configuration), [service, configuration]);
  useEffect(() => own.connect(), [own]);
  return <AuthContext.Provider value={own}>{children}</AuthContext.Provider>;
}

export interface SdAuth<T = unknown> {
  readonly service: SdAuthService<T>;
  /** The signed-in user. Undefined until the application answers, and without a user. */
  readonly authInfo: SdAuthInfo<T> | undefined;
  readonly signout: () => Promise<void>;
  readonly changePassword: () => Promise<void>;
}

const absent = new SdAuthService();

/** The user of the nearest provider, or null without a provider. For components that can do without. */
export function useOptionalSdAuth<T = unknown>(): SdAuth<T> | null {
  const service = useContext(AuthContext) as SdAuthService<T> | null;
  const authInfo = useObserved((service ?? absent).authInfo) as SdAuthInfo<T> | undefined;
  return useMemo(
    () => service && { service, authInfo, signout: service.signout, changePassword: service.changePassword },
    [service, authInfo],
  );
}

/** Read the signed-in user. The component renders again when the user changes. */
export function useSdAuth<T = unknown>(): SdAuth<T> {
  const auth = useOptionalSdAuth<T>();
  if (!auth) throw new Error('useSdAuth requires SdAuthProvider');
  return auth;
}
