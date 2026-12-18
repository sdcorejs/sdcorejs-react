import { WindowPanel } from './window-panel.js';
import type { SdWindowProps } from './window.model.js';

export type { SdWindowBeforeClose, SdWindowProps, SdWindowRef } from './window.model.js';

/**
 * A record beside the page. The page stays usable, so a list and its detail can be read together.
 * Use SdModal when the user must answer before going on.
 */
export function SdWindow(props: SdWindowProps) {
  return <WindowPanel {...props} kind="window" />;
}
