import { useEffect, type RefObject } from 'react';
import { Modal, Drawer } from 'antd';
import type { Color } from '@sdcorejs/utils/models';
import {
  names,
  OverlayContent,
  useVisibility,
  type Classes,
  type OverlayProps,
  type OverlayRef,
} from './overlay.js';
import { useSdTheme } from '../../../core/index.js';
export type SdModalBeforeClose = () => boolean | Promise<boolean>;
export type SdModalRef = OverlayRef;
export interface SdModalProps extends OverlayProps {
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
/** Render a guarded modal or bottom sheet. The owner supplies a descriptive title. */
export function SdModal({ ref, ...props }: SdModalProps) {
  const { visible, close, afterOpenChange } = useVisibility({ ref, ...props });
  const { tokens } = useSdTheme();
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
    footer: footer ?? null,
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
  const content = <OverlayContent autoId={props.autoId}>{props.children}</OverlayContent>;
  const header = { borderBlockEnd: '2px solid ' + tokens[props.color ?? 'primary'], paddingBlockEnd: 10 };
  if (view === 'bottom-sheet')
    return (
      <Drawer
        {...common}
        onClose={close}
        placement="bottom"
        size={height && height !== 'auto' ? height : '70vh'}
        styles={{ header }}
      >
        {content}
      </Drawer>
    );
  const widths: Record<string, string> = { sm: '40vw', md: '60vw', lg: '80vw', sx: '20vw' };
  return (
    <Modal
      {...common}
      onCancel={close}
      centered
      width={width ? (widths[width] ?? width) : '60vw'}
      styles={{ header, body: { height: height || 'auto', maxHeight: '75dvh', overflow: 'auto' } }}
    >
      {content}
    </Modal>
  );
}
