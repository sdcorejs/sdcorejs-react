import type { ReactNode, Ref } from 'react';
import type { FieldFlag } from '../../../forms/models/src/field-flag.js';
import type { Classes, OverlayRef } from '../../modal/src/overlay.js';

export type SdWindowBeforeClose = () => boolean | Promise<boolean>;
/** Imperative surface. The commands keep the state of the window, so no prop has to change. */
export interface SdWindowRef extends OverlayRef {
  readonly isLoading: boolean;
  readonly isMinimized: boolean;
  readonly isFullscreen: boolean;
  /** Flag for the owner, for example to swap a view for a form. The window only stores it. */
  readonly isEditing: boolean;
  /** Fold to a title strip at the edge of the page. */
  minimize(): void;
  restore(): void;
  toggleFullscreen(): void;
  /** Cover the body and take it out of the tab order until stopLoading. */
  startLoading(): void;
  stopLoading(): void;
  toggleEditable(): void;
}
export interface SdWindowProps {
  ref?: Ref<SdWindowRef>;
  /** Controlled visibility. Omit it to open and close with the ref. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Defaults to a translated "Details". */
  title?: string | null;
  /** CSS length. A narrow page limits it. Defaults to 480px. */
  width?: string | null;
  hideClose?: FieldFlag;
  /** Return false to stay open. Repeated requests share one pending decision. */
  beforeClose?: SdWindowBeforeClose;
  windowClass?: Classes;
  ariaDescribedBy?: string;
  /** Pass false to let Escape close the window. Defaults to true. */
  disableEscapeClose?: FieldFlag;
  autoId?: string | null;
  /** Replaces the title. */
  headerLeft?: ReactNode;
  /** Commands in front of the window buttons. */
  headerRight?: ReactNode;
  footerLeft?: ReactNode;
  footerRight?: ReactNode;
  children?: ReactNode;
  onSdClosed?: () => void;
  onSdCloseError?: (error: unknown) => void;
  onEditingChanged?: (editing: boolean) => void;
}
