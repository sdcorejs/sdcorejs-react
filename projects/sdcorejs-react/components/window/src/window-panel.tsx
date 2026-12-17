import {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { Spin } from 'antd';
import { themeStyle } from '../../../assets/theme.js';
import { useSdCore } from '../../../core/index.js';
import { fieldFlag } from '../../../forms/models/src/field-flag.js';
import { SdButton } from '../../button/index.js';
import { names, useVisibility, type OverlayRef } from '../../modal/src/overlay.js';
import { placement, windowStack } from './window-stack.js';
import type { SdWindowProps } from './window.model.js';

type Kind = 'window' | 'modal-resizable';

/** Shared body of SdWindow and its earlier name. Only translations and automation keys differ. */
export function WindowPanel({ ref, kind, ...props }: SdWindowProps & { kind: Kind }) {
  const overlay = useRef<OverlayRef>(null);
  const { open, onOpenChange, beforeClose, onSdClosed, onSdCloseError } = props;
  const { visible, afterOpenChange } = useVisibility({
    ref: overlay,
    open,
    onOpenChange,
    beforeClose,
    onSdClosed,
    onSdCloseError,
  });
  const { theme, i18n } = useSdCore();
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  // React has removed the panel when the window closes. Remember whether it had the focus.
  const focused = useRef(false);
  const [minimized, setMinimized] = useState(false);
  const [atTop, setAtTop] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [shown, show] = useState(visible);
  // Every opening starts at the normal size.
  if (shown !== visible) {
    show(visible);
    setMinimized(false);
    setAtTop(false);
    setFullscreen(false);
    setLoading(false);
  }
  const width = props.width || '480px';
  const stack = useSyncExternalStore(windowStack.subscribe, windowStack.read, windowStack.readServer);
  const place = placement(stack, id);
  const placed = visible && !!place;

  useLayoutEffect(() => {
    if (visible && panel.current) windowStack.set({ id, panel: panel.current, width, minimized, fullscreen });
  }, [visible, id, width, minimized, fullscreen]);
  useLayoutEffect(() => (visible ? () => windowStack.remove(id) : undefined), [visible, id]);
  // The panel is hidden until it has its place, and a hidden element cannot take the focus.
  useLayoutEffect(() => {
    const element = panel.current;
    if (!placed || !element) return;
    const page = element.ownerDocument;
    const opener = page.activeElement;
    windowStack.activate(id);
    element.focus({ preventScroll: true });
    return () => {
      // Leave the focus of a user who already went back to the page.
      if (!focused.current) return;
      focused.current = false;
      if (opener instanceof HTMLElement && opener.isConnected && !opener.closest('[inert]'))
        opener.focus({ preventScroll: true });
    };
  }, [placed, id]);
  useEffect(() => afterOpenChange(visible));

  /** Focus must not stay in content that is about to be hidden or inert. */
  function leaveContent() {
    const active = panel.current?.ownerDocument.activeElement;
    if (!active?.closest('.sd-window__body, .sd-window__footer') || !panel.current?.contains(active)) return;
    const command = panel.current.querySelector<HTMLElement>('[data-sd-window-action="restore"] button');
    (command ?? panel.current).focus({ preventScroll: true });
  }
  function select() {
    windowStack.activate(id);
    const element = panel.current;
    if (element && !element.contains(element.ownerDocument.activeElement))
      element.focus({ preventScroll: true });
  }
  function minimize() {
    leaveContent();
    setMinimized(true);
    setAtTop(false);
  }
  function restore() {
    setMinimized(false);
    setAtTop(false);
    select();
  }
  function toggleFullscreen() {
    setFullscreen((value) => !value);
    setMinimized(false);
    setAtTop(false);
    select();
  }
  useImperativeHandle(ref, () => ({
    isOpened: visible,
    isLoading: loading,
    isMinimized: minimized,
    isFullscreen: fullscreen,
    isEditing: editing,
    open() {
      if (visible) select();
      else overlay.current?.open();
    },
    close: () => overlay.current?.close(),
    requestClose: () => (visible && overlay.current?.requestClose()) || Promise.resolve(false),
    forceClose: () => overlay.current?.forceClose(),
    minimize,
    restore,
    toggleFullscreen,
    startLoading() {
      leaveContent();
      setLoading(true);
    },
    stopLoading: () => setLoading(false),
    toggleEditable() {
      setEditing(!editing);
      props.onEditingChanged?.(!editing);
    },
  }));

  // Tabbing back to the page can land under the window. Fold it, and move the strip when that covers it too.
  const reveal = useCallback((target: EventTarget | null) => {
    const element = panel.current;
    if (!element || !(target instanceof HTMLElement) || target === target.ownerDocument.body) return;
    const { windows } = windowStack.read();
    if (windows.some((entry) => entry.panel.contains(target))) return;
    const page = target.ownerDocument;
    const { x: left, y: top, width: wide, height: high } = target.getBoundingClientRect();
    const [x, y] = [left + wide / 2, top + high / 2];
    const own = element.getBoundingClientRect();
    if (!wide || !high || x < own.left || x > own.right || y < own.top || y > own.bottom) return;
    // A popup above the window has its own place.
    const hit = page.elementFromPoint(x, y);
    if (!windows.some((entry) => entry.panel.contains(hit))) return;
    if (element.dataset.minimized === 'true') setAtTop(y > page.documentElement.clientHeight / 2);
    else {
      setMinimized(true);
      setAtTop(false);
    }
  }, []);
  useEffect(() => {
    const page = panel.current?.ownerDocument;
    if (!visible || !page) return;
    const follow = (event: FocusEvent) => reveal(event.target);
    const check = () => reveal(page.activeElement);
    // The strip has just appeared. It may still cover the focused element.
    if (minimized) check();
    page.addEventListener('focusin', follow);
    page.defaultView?.addEventListener('resize', check);
    return () => {
      page.removeEventListener('focusin', follow);
      page.defaultView?.removeEventListener('resize', check);
    };
  }, [visible, minimized, reveal]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Escape' || event.defaultPrevented || event.nativeEvent.isComposing) return;
    if (fieldFlag(props.disableEscapeClose, true) || !(event.target instanceof Element)) return;
    // React also reports keys from popups that only belong to this window in the component tree.
    if (!event.currentTarget.contains(event.target)) return;
    if (event.target.closest('[role="combobox"][aria-expanded="true"]')) return;
    event.preventDefault();
    event.stopPropagation();
    overlay.current?.close();
  }

  if (!visible || typeof document === 'undefined') return null;
  const { t } = i18n;
  const autoId = props.autoId ? `components-${kind}-${props.autoId}` : undefined;
  const key = (name: string) => autoId && `${autoId}-${name}`;
  const command = { size: 'sm', type: 'text', color: 'secondary' } as const;
  return createPortal(
    <div
      ref={panel}
      role="dialog"
      aria-modal="false"
      aria-labelledby={id + 'title'}
      aria-describedby={props.ariaDescribedBy}
      aria-busy={loading || undefined}
      tabIndex={-1}
      lang={i18n.locale}
      className={'sd-core sd-window ' + names(props.windowClass)}
      style={{ ...themeStyle(theme), ...place, visibility: place ? undefined : 'hidden' }}
      data-sd-theme={theme.mode}
      data-minimized={minimized}
      data-fullscreen={fullscreen}
      data-at-top={atTop}
      data-autoid={autoId}
      onPointerDown={select}
      onFocus={() => {
        focused.current = true;
        windowStack.activate(id);
      }}
      onBlur={() => {
        focused.current = false;
      }}
      onKeyDown={onKeyDown}
    >
      <div className="sd-window__status" role="status">
        {loading ? t(`core.component.${kind}.loading`) : ''}
      </div>
      <div className="sd-window__header">
        <div className="sd-window__title" id={id + 'title'}>
          {props.headerLeft ?? (props.title || t(`core.component.${kind}.title`))}
        </div>
        <div className="sd-window__actions">
          {props.headerRight}
          <span data-sd-window-action="restore">
            <SdButton
              {...command}
              prefixIcon={minimized ? 'expand_less' : 'remove'}
              tooltip={t(`core.component.${kind}.${minimized ? 'restore' : 'minimize'}`)}
              autoId={key('restore')}
              onClick={minimized ? restore : minimize}
            />
          </span>
          <SdButton
            {...command}
            prefixIcon={fullscreen ? 'fullscreen_exit' : 'fullscreen'}
            tooltip={t(`core.component.${kind}.${fullscreen ? 'exit-fullscreen' : 'fullscreen'}`)}
            autoId={key('fullscreen')}
            onClick={toggleFullscreen}
          />
          {!fieldFlag(props.hideClose) && (
            <SdButton
              {...command}
              prefixIcon="close"
              tooltip={t('core.common.close')}
              autoId={key('close')}
              onClick={() => overlay.current?.close()}
            />
          )}
        </div>
      </div>
      <div className="sd-window__body" inert={loading}>
        {props.children}
      </div>
      {loading && (
        <div className="sd-window__loading" aria-hidden="true">
          <Spin />
        </div>
      )}
      {(props.footerLeft || props.footerRight) && (
        <div className="sd-window__footer" inert={loading}>
          {props.footerLeft && <div className="sd-window__group">{props.footerLeft}</div>}
          {props.footerRight && (
            <div className="sd-window__group sd-window__group--end">{props.footerRight}</div>
          )}
        </div>
      )}
    </div>,
    document.body,
  );
}
