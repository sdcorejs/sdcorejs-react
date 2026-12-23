import { Drawer } from 'antd';
import { useRef, type ReactNode, type RefObject } from 'react';
import { dismiss, OverlayContent } from '../../../../components/modal/src/overlay.js';

export interface LayoutDrawerProps {
  open: boolean;
  onClose: () => void;
  /** Name of the dialog. */
  label: string;
  /** `start` slides in from the side, `bottom` is a sheet as high as its content, `full` covers the page. */
  side?: 'start' | 'bottom' | 'full';
  className?: string;
  /** Receives the focus once the drawer is open: a part of the page, or a selector inside the drawer. */
  focused?: RefObject<HTMLElement | null> | string;
  children: ReactNode;
}
/** The menu of a phone, over the page. What is inside starts anew each time it opens. */
export function LayoutDrawer({
  open,
  onClose,
  label,
  side = 'start',
  className = '',
  focused,
  children,
}: LayoutDrawerProps) {
  const host = useRef<HTMLDivElement>(null);
  return (
    <Drawer
      open={open}
      onClose={dismiss(onClose)}
      afterOpenChange={(shown) => {
        if (!shown || !focused) return;
        const part =
          typeof focused === 'string' ? host.current?.querySelector<HTMLElement>(focused) : focused.current;
        part?.focus();
      }}
      placement={side === 'bottom' ? 'bottom' : 'left'}
      size={side === 'full' ? '100%' : side === 'bottom' ? 'auto' : 'min(88vw, 360px)'}
      closable={false}
      push={false}
      destroyOnHidden
      rootClassName={`sd-layout-drawer sd-layout-drawer--${side} ${className}`}
      focusable={{ trap: true, focusTriggerAfterClose: true }}
    >
      <OverlayContent className="sd-layout-drawer__content" dialogLabel={label}>
        <div ref={host} className="sd-layout-drawer__host">
          {children}
        </div>
      </OverlayContent>
    </Drawer>
  );
}
