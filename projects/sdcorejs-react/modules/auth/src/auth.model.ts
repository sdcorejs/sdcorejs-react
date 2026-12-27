// Adapted from SDCoreJS Angular v19 at 085d4788d (modules/auth), MIT.
import type { MaybeAsync } from '@sdcorejs/utils/models';

/** The signed-in user. */
export interface SdAuthInfo<T = unknown> {
  readonly id?: string;
  readonly username?: string;
  readonly firstName?: string;
  readonly lastName?: string;
  readonly email?: string;
  /** Anything else the application knows about the user. */
  readonly data?: T;
}

/** Answers whether an address may be opened. */
export type SdAuthCheck = (url: string) => MaybeAsync<boolean>;

/** How the application signs users in and out. SDCoreJS only calls it. */
export interface ISdAuthConfiguration<T = unknown> {
  readonly action?: {
    readonly signout: () => MaybeAsync<unknown>;
    readonly changePassword?: () => MaybeAsync<unknown>;
  };
  readonly guard?: {
    /** Asked by `SdAuthGuard`. Without it the guard refuses. */
    readonly auth?: SdAuthCheck;
    /** Asked by `SdPortalGuard`. Without it the guard refuses. */
    readonly portal?: SdAuthCheck;
    /** The current user. A source that emits more than once keeps the user up to date. */
    readonly authInfo?: () => MaybeAsync<SdAuthInfo<T> | undefined>;
  };
}
