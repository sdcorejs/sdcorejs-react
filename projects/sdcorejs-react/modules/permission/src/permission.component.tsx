// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/permission directive and guard), MIT.
import { useEffect, type ReactNode } from 'react';
import type { SdPermissionInput } from './permission.model.js';
import { useSdPermission } from './permission.provider.js';

export interface SdPermissionProps {
  /** One code, or several of which one is enough. An empty value hides the children. */
  permission: SdPermissionInput;
  /** The source that answers. Defaults to the source without a key. */
  permissionKey?: string;
  /** Shown instead when the user lacks the permission. */
  fallback?: ReactNode;
  children?: ReactNode;
}

/** Show a part of the page only to users with the permission. It does not load the permissions, a guard does. */
export function SdPermission({ permission, permissionKey, fallback, children }: SdPermissionProps) {
  const { hasPermission } = useSdPermission();
  return hasPermission(permission, permissionKey) ? children : fallback;
}

export interface SdPermissionGuardProps extends Partial<SdPermissionProps> {
  /** Shown while the permissions load. */
  loading?: ReactNode;
}

/**
 * Load the permissions before the page inside appears. With `permission`, also refuse users without it: the source runs
 * `onForbidden` and the page shows `fallback`.
 */
export function SdPermissionGuard(props: SdPermissionGuardProps) {
  const { permission, permissionKey, fallback, loading, children } = props;
  const { service, loaded, hasPermission } = useSdPermission();
  useEffect(() => {
    void service.loadAllPermissions();
  }, [service]);
  // `permission={undefined}` is a mistake in the page, not a guard that only loads.
  const refused = loaded && 'permission' in props && !hasPermission(permission, permissionKey);
  const asked = String(permission);
  useEffect(() => {
    if (refused) service.forbid(permissionKey);
  }, [refused, service, permissionKey, asked]);
  if (!loaded) return loading;
  return refused ? fallback : children;
}
