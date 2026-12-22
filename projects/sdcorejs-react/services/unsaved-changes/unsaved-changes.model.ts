import type { SdValueObserver } from '../subscription.js';

export type SdUnsavedChangesMaybeAsync<T> = T | PromiseLike<T>;
/** A function is read when the service needs an answer. An observer also updates `service.dirty`. */
export type SdUnsavedChangesDirtySource = boolean | SdValueObserver<boolean> | (() => boolean);
export type SdUnsavedChangesDecision = 'save' | 'discard' | 'cancel';
export type SdUnsavedChangesReason = 'navigation' | 'close' | 'manual';

/** Something that can have unsaved changes. Return false from a callback when it did not succeed. */
export interface SdUnsavedChangesWatcher {
  readonly id: string;
  /** Group watchers, for example by tab, so one group can be checked alone. Compared by identity. */
  readonly scope?: unknown;
  readonly isDirty: SdUnsavedChangesDirtySource;
  readonly message?: string;
  readonly save?: () => SdUnsavedChangesMaybeAsync<void | boolean>;
  /** Set false while `save` cannot run, such as with invalid fields. Defaults to true with `save`. */
  readonly canSave?: boolean;
  readonly reset?: () => SdUnsavedChangesMaybeAsync<void | boolean>;
  readonly discard?: () => SdUnsavedChangesMaybeAsync<void | boolean>;
  readonly cleanup?: () => void;
}
export interface SdUnsavedChangesRegistration {
  readonly id: string;
  readonly scope?: unknown;
  readonly message?: string;
  readonly destroyed: boolean;
  readonly dirty: boolean;
  /** Overrule the source until it changes or an action runs. */
  markDirty(): void;
  /** Overrule the source until it changes or an action runs. */
  markPristine(): void;
  save(): Promise<boolean>;
  reset(): Promise<boolean>;
  discard(): Promise<boolean>;
  destroy(): void;
}
export interface SdUnsavedChangesPromptContext {
  readonly reason: SdUnsavedChangesReason;
  readonly scope?: unknown;
  readonly message: string;
  readonly watchers: readonly SdUnsavedChangesRegistration[];
  /** Every changed watcher can save. Otherwise the answer `'save'` keeps the user on the page. */
  readonly canSave: boolean;
}
/** Ask the user. True means discard and false means cancel. */
export interface SdUnsavedChangesConfirmationAdapter {
  confirm(
    context: SdUnsavedChangesPromptContext,
  ): SdUnsavedChangesMaybeAsync<SdUnsavedChangesDecision | boolean>;
}
export interface SdUnsavedChangesConfirmOptions {
  readonly scope?: unknown;
  readonly reason?: SdUnsavedChangesReason;
  /** Ask with this adapter for one call. */
  readonly adapter?: SdUnsavedChangesConfirmationAdapter;
}
/** The part of `window` the service uses. */
export interface SdUnsavedChangesWindow {
  addEventListener(type: 'beforeunload', listener: (event: BeforeUnloadEvent) => void): void;
  removeEventListener(type: 'beforeunload', listener: (event: BeforeUnloadEvent) => void): void;
  confirm?(message?: string): boolean;
}
export interface ISdUnsavedChangesConfiguration {
  /** Defaults to the dialog of SdConfirmService. */
  readonly adapter?: SdUnsavedChangesConfirmationAdapter;
  /** Defaults to the window of the provider document. */
  readonly window?: SdUnsavedChangesWindow | null;
  /** Used when no watcher has a message. Defaults to the translated text of the provider. */
  readonly message?: string;
}
