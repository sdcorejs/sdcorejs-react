// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/permission), MIT.
import type { MaybeAsync } from '@sdcorejs/utils/models';

/**
 * Says that a route or an element needs no permission on purpose. Any other empty value counts as a mistake and is
 * refused.
 */
export const SD_PERMISSION_PUBLIC = '__SD_PERMISSION_PUBLIC__';

/** One permission code, or several of which one is enough. */
export type SdPermissionInput = string | readonly string[] | null | undefined;

/** Where the permission codes of a user come from. */
export interface ISdPermissionConfiguration {
  /** Tells several sources apart. The source without a key answers for keys without a source of their own. */
  readonly key?: string;
  /** Skip every check. Use it for local tests only. */
  readonly disabled?: boolean;
  /** The permission codes of the current user, for example `['ORDER_VIEW', 'ORDER_UPDATE']`. */
  readonly loadPermissions: () => MaybeAsync<readonly string[]>;
  /** Runs when a guard refuses a page for lack of permission. Usually opens the "forbidden" page. */
  readonly onForbidden?: () => void;
  /** The current access token, for `getToken` and `readUnverifiedTokenClaims`. */
  readonly getToken?: () => MaybeAsync<string | null | undefined>;
  /**
   * Keep the codes in `sessionStorage`, so a reload does not ask the server again. Every script on the page can read and
   * change them there. The server still has to check each request.
   */
  readonly persistCache?: boolean;
}

/** What a route asks for. */
export interface SdPermissionRoute {
  readonly permission?: SdPermissionInput;
  readonly permissionKey?: string;
}
