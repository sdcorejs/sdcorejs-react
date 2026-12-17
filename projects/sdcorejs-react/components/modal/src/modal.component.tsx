import { useEffect, type ReactNode, type RefObject } from 'react';
import { Modal, Drawer } from 'antd';
import type { Color } from '@sdcorejs/utils/models';
import {
  drawerStyles,
  names,
  OverlayContent,
  OverlayFooter,
  useVisibility,
  type Classes,
  type OverlayProps,
  type OverlayRef,
} from './overlay.js';
export type SdModalBeforeClose = () => boolean | Promise<boolean>;
export type SdModalRef = OverlayRef;
export interface SdModalProps extends Omit<OverlayProps, 'title'> {
  title?: ReactNode;
  /** Preferred element inside the dialog after Ant Design establishes its focus trap. */
  initialFocusRef?: RefObject<HTMLElement | null>;
  color?: Color | null;
  width?: string | null;
  height?: string | null;
  view?: 'dialog' | 'bottom-sheet' | null;
  modalClass?: Classes;
  lazyLoadContent?: boolean;
  enableBackdropClose?: boolean | null;
  closeOnNavigation?: boolean;
}
// Fixed widths keep a form readable on a wide screen. The dialog still shrinks on a narrow one.
const widths: Record<string, string> = { sx: '400px', sm: '520px', md: '720px', lg: '960px' };

/** Render a guarded modal or bottom sheet. The owner supplies a descriptive title. */
export function SdModal({ ref, ...props }: SdModalProps) {
  const { visible, close, afterOpenChange } = useVisibility({ ref, ...props });
  const { title, width = 'md', height, modalClass, view, footer, closeOnNavigation = true } = props;
  const allowed = props.enableBackdropClose ?? !(props.disableBackdropClose ?? true);
  useEffect(() => {
    if (!visible || !closeOnNavigation) return;
    window.addEventListener('popstate', close);
    window.addEventListener('hashchange', close);
    return () => {
      window.removeEventListener('popstate', close);
      window.removeEventListener('hashchange', close);
    };
  }, [visible, closeOnNavigation, close]);
  const common = {
    open: visible,
    title: title || undefined,
    footer: footer ? <OverlayFooter>{footer}</OverlayFooter> : null,
    closable: !props.hideClose,
    keyboard: allowed,
    mask: { closable: allowed },
    forceRender: props.lazyLoadContent === false,
    afterOpenChange: (opened: boolean) => {
      afterOpenChange(opened);
      const target = props.initialFocusRef?.current;
      if (!opened || !visible || !target) return;
      const dialog = target.closest('[role="dialog"]');
      const active = target.ownerDocument.activeElement;
      // Respect a keyboard or pointer interaction during the opening animation.
      if (dialog && (active === dialog || !dialog.contains(active))) target.focus({ preventScroll: true });
    },
    focusable: { trap: true, focusTriggerAfterClose: true },
    rootClassName: 'sd-modal ' + names(modalClass),
  };
  const content = (
    <OverlayContent autoId={props.autoId && 'components-modal-' + props.autoId}>
      {props.children}
    </OverlayContent>
  );
  if (view === 'bottom-sheet')
    return (
      <Drawer
        {...common}
        onClose={close}
        placement="bottom"
        size={height && height !== 'auto' ? height : '70vh'}
        closable={props.hideClose ? false : { placement: 'end' }}
        styles={drawerStyles}
      >
        {content}
      </Drawer>
    );
  return (
    <Modal
      {...common}
      onCancel={close}
      centered
      width={widths[width || 'md'] ?? width ?? undefined}
      style={{ maxWidth: 'calc(100vw - 24px)' }}
      styles={{ body: { height: height || 'auto' } }}
    >
      {content}
    </Modal>
  );
}
