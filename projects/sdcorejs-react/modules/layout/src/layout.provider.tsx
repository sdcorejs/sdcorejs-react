import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { useOptionalSdServices } from '../../../services/index.js';
import { useObserved } from '../../../services/use-observed.js';
import type { SdLayoutContextState } from './context/context.service.js';
import type {
  ISdLayoutConfiguration,
  ISdSidebarConfiguration,
  SdLayoutUserInfo,
} from './layout.configuration.js';
import { SdLayoutService } from './layout.service.js';
import { EMPTY_NAVIGATION_STATE, type SdLayoutNavigationState } from './navigation-state.service.js';

const LayoutContext = createContext<SdLayoutService | null>(null);

export type SdLayoutProviderProps = { readonly children?: ReactNode } & (
  | {
      /** Keep it outside the component. */
      readonly configuration: ISdLayoutConfiguration;
      readonly service?: undefined;
    }
  | {
      /** A service made outside React, for example to send the context with the first request. */
      readonly service: SdLayoutService;
      readonly configuration?: undefined;
    }
);

/** Make the user, the sidebar and the home address known to `SdLayout` and the pages inside. */
export function SdLayoutProvider({ configuration, service, children }: SdLayoutProviderProps) {
  const storage = useOptionalSdServices()?.storage;
  const own = useMemo(
    () => service ?? new SdLayoutService(configuration, storage),
    [service, configuration, storage],
  );
  useEffect(() => own.load(), [own]);
  return <LayoutContext.Provider value={own}>{children}</LayoutContext.Provider>;
}

/** The service of the nearest provider, for the parts of the layout. */
export function useLayoutService(): SdLayoutService {
  const service = useContext(LayoutContext);
  if (!service) throw new Error('The layout requires SdLayoutProvider');
  return service;
}

export interface SdLayoutState {
  readonly service: SdLayoutService;
  readonly userInfo: SdLayoutUserInfo | undefined;
  readonly sidebar: ISdSidebarConfiguration | undefined;
  readonly homeUrl: string;
}
/** The user and the sidebar of the layout. The component renders again when they change. */
export function useSdLayout(): SdLayoutState {
  const service = useLayoutService();
  const userInfo = useObserved(service.userInfo);
  const sidebar = useObserved(service.sidebar);
  return useMemo(
    () => ({ service, userInfo, sidebar, homeUrl: service.homeUrl }),
    [service, userInfo, sidebar],
  );
}

/** Pins, recent pages and the form of the sidebar. A server knows none, so the first render of its page has none. */
export function useNavigationState(): SdLayoutNavigationState {
  const { navigation } = useLayoutService();
  return useSyncExternalStore(navigation.subscribe, navigation.snapshot, () => EMPTY_NAVIGATION_STATE);
}

const NO_CONTEXT: SdLayoutContextState = {
  current: null,
  items: [],
  switchingId: null,
  switchFailed: false,
  changedElsewhere: false,
};
export function useContextState(): SdLayoutContextState {
  const { context } = useLayoutService();
  return useSyncExternalStore(
    useCallback((notify: () => void) => context.state.subscribe(notify), [context]),
    () => context.state.value,
    () => NO_CONTEXT,
  );
}
