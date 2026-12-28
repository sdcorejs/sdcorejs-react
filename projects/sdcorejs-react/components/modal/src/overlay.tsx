import { useState, useRef, useLayoutEffect, useImperativeHandle, type ReactNode, type Ref } from 'react';
import { useSdCore, useSdI18n } from '../../../core/index.js';
import { themeStyle } from '../../../assets/theme.js';
import { ariaName } from '../../../core/aria-name.js';

export const drawerStyles = {
  header: { paddingBlock: 12, paddingInline: 20 },
  body: { paddingBlock: 12, paddingInline: 20 },
  footer: { paddingBlock: 12, paddingInline: 20 },
  close: { width: 36, height: 36, marginInlineEnd: -8, flexShrink: 0 },
};

export interface OverlayRef {
  /** It is open. */
  readonly isOpened: boolean;
  /** Opens it. */
  open(): void;
  /** Closes it, after `beforeClose` agreed. */
  close(): void;
  /** Asks `beforeClose` and closes. The promise tells whether it closed. */
  requestClose(): Promise<boolean>;
  /** Closes without asking `beforeClose`. */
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
  /** Methods and state for code that is not in the render, such as an event handler. */
  ref?: Ref<OverlayRef>;
  open?: boolean;
  /** It wants to open or close. Store the value and pass it back as `open`. */
  onOpenChange?: (open: boolean) => void;
  /** A stable name for tests. The elements carry it in `data-autoid`, after the name of the component. */
  autoId?: string | null;
  title?: string | null;
  /** Name for a screen reader when there is no title. Defaults to a translated "Dialog". */
  'aria-label'?: string;
  /** The same as `aria-label`. */
  ariaLabel?: string | null;
  /** Leaves out the button that closes. */
  hideClose?: boolean;
  disableBackdropClose?: boolean;
  /** Return `false` to stay open, for example when there are changes that are not saved. */
  beforeClose?: () => boolean | Promise<boolean>;
  /** It is closed. */
  onClosed?: () => void;
  /** The question before closing failed. It stays open. */
  onCloseError?: (error: unknown) => void;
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
  onCloseError,
  onClosed,
  beforeClose,
}: Omit<OverlayProps, 'title'>) {
  const [internal, update] = useState(false);
  const visible = open ?? internal;
  const pending = useRef<Promise<boolean> | undefined>(undefined);
  const latest = useRef({ onOpenChange, onCloseError });
  const cycle = useRef<object>({});
  const closing = useRef(false);
  useLayoutEffect(() => {
    latest.current = { onOpenChange, onCloseError };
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
          if (token === cycle.current) latest.current.onCloseError?.(error);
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
      onClosed?.();
    }
  }
  return { visible, close, afterOpenChange };
}
/**
 * Close from the close button, the backdrop or Escape. Escape can also belong to a control inside, which
 * then prevents its default, or to a shortcut with a modifier.
 */
export const dismiss = (close: () => void) => (event: object) => {
  if ('key' in event) {
    const key = event as KeyboardEvent;
    if (key.defaultPrevented || key.altKey || key.ctrlKey || key.metaKey || key.shiftKey) return;
    key.preventDefault();
  }
  close();
};
/** A dialog needs a name, also without a visible title. Undefined with a title, which is then the name. */
export function useDialogLabel(title: ReactNode, props: Pick<OverlayProps, 'aria-label' | 'ariaLabel'>) {
  const { t } = useSdI18n();
  const titled = typeof title === 'string' ? !!title.trim() : !!title;
  return titled ? undefined : ariaName(props) || t('core.component.modal.label');
}
/** Actions of a dialog or drawer. They sit outside the content, so they need their own theme scope. */
export function OverlayFooter({ children }: Pick<OverlayProps, 'children'>) {
  return <OverlayContent className="sd-overlay-footer">{children}</OverlayContent>;
}
/** Own content in the header of a drawer. It sits outside the content as well. */
export function OverlayHeader({ children }: Pick<OverlayProps, 'children'>) {
  return <OverlayContent className="sd-overlay-header">{children}</OverlayContent>;
}
export function OverlayContent({
  autoId,
  children,
  className = 'sd-overlay-content',
  dialogLabel,
}: Pick<OverlayProps, 'autoId' | 'children'> & { className?: string; dialogLabel?: string }) {
  const { theme, i18n } = useSdCore();
  const content = useRef<HTMLDivElement>(null);
  // Ant Design has no property for the name of a dialog.
  useLayoutEffect(() => {
    const dialog = dialogLabel && content.current?.closest('[role="dialog"]');
    if (!dialog) return;
    dialog.setAttribute('aria-label', dialogLabel);
    return () => dialog.removeAttribute('aria-label');
  }, [dialogLabel]);
  return (
    <div
      ref={content}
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
