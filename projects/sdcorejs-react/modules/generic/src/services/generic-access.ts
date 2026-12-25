// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/generic/src/services/generic-permission.service), MIT.
import { useEffect, useMemo } from 'react';
import { useOptionalSdPermission, type SdPermissionState } from '../../../permission/index.js';
import { sdGenericPermissionCode } from '../core/index.js';
import type { SdGenericAction, SdGenericDefaultAction } from '../models/index.js';
import type { SdGenericScope } from '../registry/generic-scope.js';

/**
 * What the user may do with one entity. These answers hide buttons and close screens. The backend behind the adapter has
 * to check every request itself.
 */
export interface SdGenericAccess {
  /** The codes of the user are there. Always true when the checks are off. */
  readonly loaded: boolean;
  can(action: SdGenericAction): boolean;
  /** Whether `hiddenDefaults` of the entity hides the action. `list` and `configuration` cannot be hidden. */
  hides(action: SdGenericAction | SdGenericDefaultAction): boolean;
  /** The one rule of a built-in action, for its button and its screen: not hidden, and permitted. */
  allows(action: SdGenericAction): boolean;
  /** For an action of the application. One without a code is allowed. */
  canCode(code: string | undefined): boolean;
}

/** `permission` is null when the checks are off. */
export function genericAccess(
  scope: SdGenericScope,
  permission: SdPermissionState | null,
  module: string,
  entity: string,
): SdGenericAccess {
  const hidden: readonly string[] = scope.entity(module, entity)?.hiddenDefaults ?? [];
  const has = (code: string) => !permission || permission.hasPermission(code);
  const can = (action: SdGenericAction) => has(sdGenericPermissionCode(module, entity, action));
  const hides = (action: string) =>
    action !== 'list' && action !== 'configuration' && hidden.includes(action);
  return {
    loaded: !permission || permission.service.isLoaded(),
    can,
    hides,
    allows: (action) => !hides(action) && can(action),
    canCode: (code) => !code || has(code),
  };
}

/** Asks the permissions of the source without a key, and loads them when nobody did. */
export function useGenericAccess(scope: SdGenericScope, module: string, entity: string): SdGenericAccess {
  const known = useOptionalSdPermission();
  const permission = scope.permissionEnabled() ? known : null;
  if (scope.permissionEnabled() && !permission)
    throw new Error(
      'SdGeneric checks permissions: add SdPermissionProvider, or pass `permission: false` to SdGenericProvider.',
    );
  useEffect(() => {
    // A sign-out forgets the codes. The next user needs their own.
    if (permission && !permission.service.isLoaded()) void permission.service.loadPermissions();
  }, [permission]);
  return useMemo(() => genericAccess(scope, permission, module, entity), [scope, permission, module, entity]);
}
