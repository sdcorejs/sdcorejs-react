import { WindowPanel } from '../../window/src/window-panel.js';
import type { SdWindowProps, SdWindowRef } from '../../window/index.js';

/** @deprecated Use SdWindowProps. */
export type SdModalResizableProps = SdWindowProps;
/** @deprecated Use SdWindowRef. */
export type SdModalResizableRef = SdWindowRef;

/**
 * The earlier name of SdWindow, with its own automation keys and translations.
 * @deprecated Use SdWindow.
 */
export function SdModalResizable(props: SdModalResizableProps) {
  return <WindowPanel {...props} kind="modal-resizable" />;
}
