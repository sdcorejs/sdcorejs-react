// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/pattern/configurations/provide-sd-patterns), MIT.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useNavigation } from '../../../../core/navigation.js';
import { useSdApi } from '../../../../services/provider.js';
import { SdPermissionProvider, type ISdPermissionConfiguration } from '../../../permission/index.js';
import { PatternContext, PatternRuntime } from '../core/pattern-runtime.js';
import { patternPermissionsOf } from '../core/permission/pattern-permission.js';
import {
  resolvePatternConfiguration,
  type SdPatternConfiguration,
  type SdPatternResolvedConfiguration,
} from './pattern.configuration.js';

export interface SdPatternProviderProps {
  /** The API behind the screens. Equal values keep the state of the screens, also in a new object. */
  configuration?: SdPatternConfiguration;
  children?: ReactNode;
}

/**
 * What the pattern screens need: the mock API, the sample roles and their permissions. All of it lives below this
 * provider. The requests and the permissions of the application are neither read nor changed.
 */
export function SdPatternProvider({ configuration, children }: SdPatternProviderProps) {
  const host = useSdApi();
  const navigate = useNavigate();
  const { url } = useNavigation();
  const [opened] = useState(url);
  const key = JSON.stringify(resolvePatternConfiguration(configuration));
  const runtime = useMemo(
    () => new PatternRuntime(JSON.parse(key) as SdPatternResolvedConfiguration, host, opened),
    [key, host, opened],
  );
  const permissions = useMemo<ISdPermissionConfiguration>(
    () => ({
      loadPermissions: () => patternPermissionsOf(runtime.roles.role.value),
      onForbidden() {
        const { forbiddenUrl } = runtime.configuration;
        if (!forbiddenUrl) return;
        if (navigate) navigate(forbiddenUrl);
        else window.location.assign(forbiddenUrl);
      },
    }),
    [runtime, navigate],
  );
  useEffect(
    () => () => {
      if (runtime.mock) runtime.api.cancelAll();
    },
    [runtime],
  );
  return (
    <PatternContext value={runtime}>
      <SdPermissionProvider configuration={permissions}>{children}</SdPermissionProvider>
    </PatternContext>
  );
}
