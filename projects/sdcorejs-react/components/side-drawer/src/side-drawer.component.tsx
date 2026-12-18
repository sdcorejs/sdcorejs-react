import { Drawer } from 'antd';
import {
  drawerStyles,
  names,
  OverlayContent,
  OverlayFooter,
  useVisibility,
  type Classes,
  type OverlayProps,
  type OverlayRef,
} from '../../modal/src/overlay.js';
export type SdSideDrawerBeforeClose = () => boolean | Promise<boolean>;
export type SdSideDrawerContainer = HTMLElement;
export type SdSideDrawerRef = OverlayRef;
export interface SdSideDrawerProps extends OverlayProps {
  width?: string;
  container?: SdSideDrawerContainer | null;
  drawerClass?: Classes;
}
/** A guarded side panel with optional containment in a positioned element. */
export function SdSideDrawer({ ref, ...props }: SdSideDrawerProps) {
  const { visible, close, afterOpenChange } = useVisibility({ ref, ...props });
  const { container, drawerClass, hideClose, title, width, disableBackdropClose, footer, children, autoId } =
    props;
  return (
    <Drawer
      open={visible}
      onClose={close}
      afterOpenChange={afterOpenChange}
      title={title || undefined}
      closable={hideClose ? false : { placement: 'end' }}
      styles={drawerStyles}
      keyboard={!disableBackdropClose}
      mask={{ closable: !disableBackdropClose }}
      getContainer={container ?? undefined}
      rootStyle={container ? { position: 'absolute' } : undefined}
      rootClassName={'sd-side-drawer ' + names(drawerClass)}
      size={width || '480px'}
      footer={footer ? <OverlayFooter>{footer}</OverlayFooter> : null}
      focusable={{ trap: !container, focusTriggerAfterClose: true }}
    >
      <OverlayContent autoId={autoId && 'components-side-drawer-' + autoId}>{children}</OverlayContent>
    </Drawer>
  );
}
