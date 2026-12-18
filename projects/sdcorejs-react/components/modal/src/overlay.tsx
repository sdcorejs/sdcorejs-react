import { useState, useRef, useLayoutEffect, useImperativeHandle, type ReactNode, type Ref } from 'react';
import { useSdCore } from '../../../core/index.js';
import { themeStyle } from '../../../assets/theme.js';

export const drawerStyles = {
  header: { paddingBlock: 12, paddingInline: 20 },
  body: { paddingBlock: 12, paddingInline: 20 },
  footer: { paddingBlock: 12, paddingInline: 20 },
  close: { width: 36, height: 36, marginInlineEnd: -8, flexShrink: 0 },
};

export interface OverlayRef {
  readonly isOpened: boolean;
  open(): void;
  close(): void;
  requestClose(): Promise<boolean>;
  forceClose(): void;
}
export type Classes = string | readonly string[] | Record<string, boolean> | null;
export function names(classes?: Classes) {
  if (!classes) return '';
  if (typeof classes === 'string') return classes;
  if (Array.isArray(classes)) return classes.join(' ');
  return Object.entries(classes)
    .filter(([, enabled]) => enabled)
    .map(([name]) => name)
    .join(' ');
}
export interface OverlayProps {
  ref?: Ref<OverlayRef>;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  autoId?: string | null;
  title?: string | null;
  hideClose?: boolean;
  disableBackdropClose?: boolean;
  beforeClose?: () => boolean | Promise<boolean>;
  onSdClosed?: () => void;
  onSdCloseError?: (error: unknown) => void;
  children?: ReactNode;
  /**
   * Actions at the end of the dialog. They stay in view while the content scrolls.
   * Wrap a secondary or destructive action in `sd-overlay-footer__start` to move it to the other side.
   */
  footer?: ReactNode;
}
export function useVisibility({
  ref,
  open,
  onOpenChange,
  onSdCloseError,
  onSdClosed,
  beforeClose,
}: Omit<OverlayProps, 'title'>) {
  const [internal, update] = useState(false);
  const visible = open ?? internal;
  const pending = useRef<Promise<boolean> | undefined>(undefined);
  const latest = useRef({ onOpenChange, onSdCloseError });
  const cycle = useRef<object>({});
  const closing = useRef(false);
  useLayoutEffect(() => {
    latest.current = { onOpenChange, onSdCloseError };
  });
  useLayoutEffect(() => {
    if (visible) closing.current = true;
    return () => {
      cycle.current = {};
      pending.current = undefined;
    };
  }, [visible]);
  function set(value: boolean) {
    if (value === visible) return;
    cycle.current = {};
    pending.current = undefined;
    if (open === undefined) update(value);
    latest.current.onOpenChange?.(value);
  }
  function requestClose(): Promise<boolean> {
    if (!visible) return Promise.resolve(true);
    if (pending.current) return pending.current;
    if (!beforeClose) {
      set(false);
      return Promise.resolve(true);
    }
    const token = cycle.current;
    const request = Promise.resolve()
      .then(() => token === cycle.current && beforeClose())
      .then(
        (allowed) => {
          if (token !== cycle.current || !allowed) return false;
          set(false);
          return true;
        },
        (error: unknown) => {
          if (token === cycle.current) latest.current.onSdCloseError?.(error);
          return false;
        },
      )
      .finally(() => {
        if (pending.current === request) pending.current = undefined;
      });
    pending.current = request;
    return request;
  }
  function close() {
    void requestClose();
  }
  useImperativeHandle(ref, () => ({
    isOpened: visible,
    open: () => set(true),
    close,
    requestClose,
    forceClose: () => set(false),
  }));
  function afterOpenChange(next: boolean) {
    if (!next && !visible && closing.current) {
      closing.current = false;
      onSdClosed?.();
    }
  }
  return { visible, close, afterOpenChange };
}
/** Actions of a dialog or drawer. They sit outside the content, so they need their own theme scope. */
export function OverlayFooter({ children }: Pick<OverlayProps, 'children'>) {
  return <OverlayContent className="sd-overlay-footer">{children}</OverlayContent>;
}
export function OverlayContent({
  autoId,
  children,
  className = 'sd-overlay-content',
}: Pick<OverlayProps, 'autoId' | 'children'> & { className?: string }) {
  const { theme, i18n } = useSdCore();
  return (
    <div
      className={'sd-core ' + className}
      lang={i18n.locale}
      style={themeStyle(theme)}
      data-sd-theme={theme.mode}
      data-autoid={autoId ?? undefined}
    >
      {children}
    </div>
  );
}
