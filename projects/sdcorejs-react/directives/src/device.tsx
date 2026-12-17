import { useSyncExternalStore, type ReactNode } from 'react';
import { BrowserUtilities } from '@sdcorejs/utils/fns';

export interface SdDeviceProps {
  children?: ReactNode;
}

const fixed = () => () => {};
// The server cannot see the device and renders the desktop version.
const useMobile = () => useSyncExternalStore(fixed, BrowserUtilities.isMobile, () => false);

/** Show the children on a computer. The device decides, not the width of the window. */
export function SdDesktop({ children }: SdDeviceProps) {
  return useMobile() ? null : children;
}

/** Show the children on a phone or tablet. The device decides, not the width of the window. */
export function SdMobile({ children }: SdDeviceProps) {
  return useMobile() ? children : null;
}
