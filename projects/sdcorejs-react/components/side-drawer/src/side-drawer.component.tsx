import type { ReactNode } from 'react';
import { Drawer } from 'antd';
import { useSdI18n } from '../../../core/index.js';
import {
  dismiss,
  drawerStyles,
  names,
  OverlayContent,
  OverlayFooter,
  OverlayHeader,
  useDialogLabel,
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
  /** Takes the place of `title` in the header, for a name with a badge or a second line. */
  headerLeft?: ReactNode;
  /** Actions in the header, before the close button. */
  headerRight?: ReactNode;
}
/** A guarded side panel with optional containment in a positioned element. */
export function SdSideDrawer({ ref, ...props }: SdSideDrawerProps) {
  const { visible, close, afterOpenChange } = useVisibility({ ref, ...props });
  const { container, drawerClass, hideClose, width, disableBackdropClose, footer, children, autoId } = props;
  const { headerLeft, headerRight } = props;
  const title = headerLeft || props.title;
  const { t } = useSdI18n();
  const dialogLabel = useDialogLabel(title, props.ariaLabel);
  return (
    <Drawer
      open={visible}
      onClose={dismiss(close)}
      afterOpenChange={afterOpenChange}
      title={headerLeft ? <OverlayHeader>{headerLeft}</OverlayHeader> : dialogLabel ? undefined : title}
      extra={headerRight && <OverlayHeader>{headerRight}</OverlayHeader>}
      closable={hideClose ? false : { placement: 'end', 'aria-label': t('core.common.close') }}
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
      <OverlayContent autoId={autoId && 'components-side-drawer-' + autoId} dialogLabel={dialogLabel}>
        {children}
      </OverlayContent>
    </Drawer>
  );
}
