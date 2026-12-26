// Adapted from SDCoreJS Angular v19 at 085d4788d (components/view-tabs/src/view-tabs.model.ts), MIT.
import type { SdQuery } from '../../query-bar/src/query-bar.model.js';

/** Who a view belongs to. `system` views come from the `views` prop, the others from the store. */
export type SdViewTabScope = 'system' | 'personal' | 'shared';

/** One saved view: a named query shown as a tab above a list. */
export interface SdViewTab<T = unknown> {
  id: string;
  label: string;
  /** Filters, logic and keyword of the view. The component never filters, it hands the view to `onSdChange`. */
  query: SdQuery<T>;
  scope: SdViewTabScope;
  /** Id of the `shareScopes` entry a shared view was saved for. */
  shareScopeId?: string;
  /** Opened when `selectedId` matches no view: the user's default first, then a system default, then the first view. */
  default?: boolean;
  /** The tab cannot be opened. `disabledReason` is its tooltip. */
  disabled?: boolean;
  disabledReason?: string;
  /** Anything the application needs, such as an owner or a version. The component keeps it as it is. */
  meta?: Record<string, unknown>;
}

/** Count of a tab: a number, still loading, or failed. */
export type SdViewTabCount = number | 'loading' | 'error';

/** Counts the records of one view. `signal` aborts when the views change or the component goes away. */
export type SdViewTabCountFn<T = unknown> = (view: SdViewTab<T>, signal: AbortSignal) => Promise<number>;

/** Someone a new view can be shared with. The server still checks the permission when it saves. */
export interface SdViewTabShareScope {
  id: string;
  label: string;
}

/** Keeps the views of the user, personal and shared. Write your own for a server. */
export interface SdViewTabStore<T = unknown> {
  /** Views of `key`, in display order. */
  list(key: string, signal?: AbortSignal): Promise<readonly SdViewTab<T>[]>;
  /**
   * Create or replace the view with this id, and return the stored view. The store may give it another id. Reject with
   * `SdViewTabStoreError('name-taken')` when the name is already used.
   */
  save(key: string, view: SdViewTab<T>): Promise<SdViewTab<T>>;
  remove(key: string, id: string): Promise<void>;
}

/** Why a store call failed. The save dialog shows `name-taken` at the name. */
export type SdViewTabStoreErrorCode = 'name-taken' | 'unknown';

export class SdViewTabStoreError extends Error {
  override readonly name = 'SdViewTabStoreError';
  constructor(
    readonly code: SdViewTabStoreErrorCode,
    message?: string,
  ) {
    super(message ?? code);
  }
}

/** What `onStoreError` receives. */
export interface SdViewTabStoreErrorEvent {
  action: 'list' | 'save' | 'remove';
  error: unknown;
}

export type SdViewTabsAppearance = 'underline' | 'pill';
export type SdViewTabsDensity = 'default' | 'compact';
