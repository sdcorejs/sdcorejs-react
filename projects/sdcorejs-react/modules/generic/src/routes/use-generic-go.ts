import { useMemo } from 'react';
import { useNavigate } from '../../../../core/navigation.js';
import type { SdGenericFormAction } from '../models/index.js';
import { sdGenericUrl } from './generic-route.js';

/** The ways between the screens of one entity. */
export interface GenericGo {
  readonly list: () => void;
  readonly configuration: () => void;
  readonly form: (action: SdGenericFormAction, id?: string) => void;
}

/** Without a router the browser loads the page of the next screen, like a link does. */
export function useGenericGo(basePath: string | undefined, module: string, entity: string): GenericGo {
  const navigate = useNavigate();
  // The table starts again with another `go`, so nothing here may change with the address.
  return useMemo(() => {
    const go = (action: 'list' | 'configuration' | SdGenericFormAction, id?: string) => {
      const url = sdGenericUrl({ module, entity, action, id }, basePath);
      if (navigate) navigate(url);
      else window.location.assign(url);
    };
    return { list: () => go('list'), configuration: () => go('configuration'), form: go };
  }, [navigate, basePath, module, entity]);
}
