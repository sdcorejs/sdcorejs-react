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
  /** Fills the window, or returns to the size before. */
  toggleFullscreen(): void;
  /** Cover the body and take it out of the tab order until stopLoading. */
  startLoading(): void;
  stopLoading(): void;
  toggleEditable(): void;
}
export interface SdWindowProps {
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<SdWindowRef>;
  /** Controlled visibility. Omit it to open and close with the ref. */
  open?: boolean;
  /** It wants to open or close. Store the value and pass it back as `open`. */
  onOpenChange?: (open: boolean) => void;
  /** Defaults to a translated "Details". */
  title?: string | null;
  /** CSS length. A narrow page limits it. Defaults to 480px. */
  width?: string | null;
  /** Leaves out the button that closes. */
  hideClose?: FieldFlag;
  /** Return false to stay open. Repeated requests share one pending decision. */
  beforeClose?: SdWindowBeforeClose;
  windowClass?: Classes;
  ariaDescribedBy?: string;
  /** Pass false to let Escape close the window. Defaults to true. */
  disableEscapeClose?: FieldFlag;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  /** Replaces the title. */
  headerLeft?: ReactNode;
  /** Commands in front of the window buttons. */
  headerRight?: ReactNode;
  /** Content at the start of the bottom edge. */
  footerLeft?: ReactNode;
  /** Content at the end of the bottom edge, such as the buttons. */
  footerRight?: ReactNode;
  children?: ReactNode;
  /** It is closed. */
  onClosed?: () => void;
  /** The question before closing failed. It stays open. */
  onCloseError?: (error: unknown) => void;
  onEditingChanged?: (editing: boolean) => void;
}
