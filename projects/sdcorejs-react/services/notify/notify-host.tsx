import {
  Children,
  isValidElement,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { themeStyle } from '../../assets/theme.js';
import { glyph } from '../../components/icon/src/glyph.js';
import { useSdCore, useSdI18n } from '../../core/index.js';
import { useObserved } from '../use-observed.js';
import type { SdToastData } from './notify.model.js';
import type { SdNotifyService } from './notify.service.js';

const leaveMs = 200;
const shown = 2;
const icons = { success: 'check_circle', info: 'info', warning: 'warning', error: 'error' } as const;
const nothing = () => () => {};
const listOf = (message: ReactNode) =>
  Array.isArray(message) ? (message as readonly ReactNode[]) : undefined;

/** Plain text for the screen reader announcement. */
function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return Array.isArray(node) ? Children.toArray(node).map(textOf).join('') : '';
}
function useTitle() {
  const { t } = useSdI18n();
  return ({ type, title, message }: SdToastData) => {
    const count = listOf(message)?.length;
    return (title ?? t(`core.notify.type.${type}`)) + (count ? ` (${count})` : '');
  };
}

function Toast({ toast, onRemove }: { toast: SdToastData; onRemove: () => void }) {
  const { t } = useSdI18n();
  const title = useTitle()(toast);
  const { type, message, duration, actionLabel } = toast;
  const [closing, close] = useState(false);
  const [hovered, hover] = useState(false);
  const [focused, focus] = useState(false);
  const [expanded, expand] = useState(false);
  const remaining = useRef(duration);
  const before = useRef<Element | null>(null);
  const held = hovered || focused || duration <= 0;
  const remove = useRef(onRemove);
  useEffect(() => {
    remove.current = onRemove;
  });
  // The time stops while someone reads or uses the message.
  useEffect(() => {
    if (held || closing) return;
    const start = Date.now();
    const timer = setTimeout(() => close(true), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(remaining.current - (Date.now() - start), 1);
    };
  }, [held, closing]);
  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(() => remove.current(), leaveMs);
    return () => clearTimeout(timer);
  }, [closing]);
  const list = listOf(message);
  const rest = (list?.length ?? 0) - shown;
  return (
    <div
      className="sd-toast"
      data-type={type}
      data-closing={closing || undefined}
      data-autoid={'services-notify-toast-' + type}
      onMouseEnter={() => hover(true)}
      onMouseLeave={() => hover(false)}
      onFocus={(event) => {
        focus(true);
        if (!event.currentTarget.contains(event.relatedTarget)) before.current = event.relatedTarget;
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) focus(false);
      }}
    >
      <span className="sd-toast__icon" data-shape={toast.iconShape ?? 'square'} aria-hidden="true">
        {glyph(icons[type])}
      </span>
      <div className="sd-toast__content">
        <strong className="sd-toast__title">{title}</strong>
        {list ? (
          <>
            <ul className="sd-toast__list">
              {(expanded ? list : list.slice(0, shown)).map((item, index) => (
                <li key={index}>{item}</li>
              ))}
            </ul>
            {rest > 0 && (
              <button
                type="button"
                className="sd-toast__link"
                aria-expanded={expanded}
                onClick={() => expand(!expanded)}
              >
                {expanded ? t('core.notify.show-less') : t('core.notify.show-more', { count: rest })}
              </button>
            )}
          </>
        ) : (
          <div>{message}</div>
        )}
        {actionLabel && (
          <button type="button" className="sd-toast__link" onClick={() => toast.onAction?.()}>
            {actionLabel}
          </button>
        )}
      </div>
      <button
        type="button"
        className="sd-toast__close"
        aria-label={t('core.notify.close')}
        onClick={() => {
          close(true);
          // The button goes away. Send a keyboard user back to where they were.
          if (before.current instanceof HTMLElement) before.current.focus();
        }}
      >
        {glyph('close')}
      </button>
    </div>
  );
}

/** Render the messages of one service at the end of the page. */
export function NotifyHost({ service, document }: { service: SdNotifyService; document?: Document | null }) {
  const toasts = useObserved(service.toasts);
  const { theme, i18n } = useSdCore();
  const title = useTitle();
  const browser = useSyncExternalStore(
    nothing,
    () => true,
    () => false,
  );
  const page = document === undefined ? globalThis.document : document;
  if (!browser || !page) return null;
  // A screen reader skips a region that is added together with its text. Both stay on the page.
  const announce = (urgent: boolean) =>
    toasts
      .filter(({ type }) => (type === 'warning' || type === 'error') === urgent)
      .map((toast) => (
        <div key={toast.id}>
          {title(toast)}: {listOf(toast.message)?.map(textOf).join('. ') ?? textOf(toast.message)}
        </div>
      ));
  return createPortal(
    <div
      className="sd-core sd-notify"
      lang={i18n.locale}
      data-sd-theme={theme.mode}
      style={themeStyle(theme)}
      // An empty landmark would only be in the way.
      role={toasts.length ? 'region' : undefined}
      aria-label={toasts.length ? i18n.t('core.notify.region') : undefined}
    >
      {toasts.map((toast) => (
        <Toast key={toast.id} toast={toast} onRemove={() => service.remove(toast.id)} />
      ))}
      <div
        className="sd-notify__live"
        role="status"
        aria-atomic="false"
        data-autoid="services-notify-live-polite"
      >
        {announce(false)}
      </div>
      <div
        className="sd-notify__live"
        role="alert"
        aria-atomic="false"
        data-autoid="services-notify-live-assertive"
      >
        {announce(true)}
      </div>
    </div>,
    page.body,
  );
}
