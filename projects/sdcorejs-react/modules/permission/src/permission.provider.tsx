import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { useOptionalSdServices } from '../../../services/provider.js';
import type { ISdPermissionConfiguration } from './permission.model.js';
import { SdPermissionService, type SdPermissionState } from './permission.service.js';

const PermissionContext = createContext<SdPermissionService | null>(null);

export type SdPermissionProviderProps = { readonly children?: ReactNode } & (
  | {
      /** One source of permissions, or several with different keys. Keep it outside the component. */
      readonly configuration: ISdPermissionConfiguration | readonly ISdPermissionConfiguration[];
      readonly service?: undefined;
    }
  | {
      /** A service made outside React, to share it with the route loaders. */
      readonly service: SdPermissionService;
      readonly configuration?: undefined;
    }
);

/** Make the permissions of the user known to the components inside. A new configuration starts without permissions. */
export function SdPermissionProvider({ configuration, service, children }: SdPermissionProviderProps) {
  const cache = useOptionalSdServices()?.cache;
  const own = useMemo(
    () => service ?? new SdPermissionService(configuration, cache),
    [service, configuration, cache],
  );
  return <PermissionContext.Provider value={own}>{children}</PermissionContext.Provider>;
}

const none = () => () => {};
const nothing = () => null;

/** The permissions of the nearest provider, or null. For components that can do without. */
export function useOptionalSdPermission(): SdPermissionState | null {
  const service = useContext(PermissionContext);
  const read = service ? () => service.state : nothing;
  return useSyncExternalStore(service?.subscribe ?? none, read, read);
}

/** Read the permissions of the user. The component renders again when they change. */
export function useSdPermission(): SdPermissionState {
  const state = useOptionalSdPermission();
  if (!state) throw new Error('useSdPermission requires SdPermissionProvider');
  return state;
}
