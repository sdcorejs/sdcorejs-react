import { useEffect, useLayoutEffect, useRef } from 'react';
import {
  GlyphCircleAlert,
  GlyphInbox,
  GlyphInfo,
  GlyphLock,
  GlyphRefreshCw,
  GlyphSearch,
  GlyphWifiOff,
} from '../../icon/src/lucide.js';
import { useSdI18n } from '../../../core/index.js';
import { SdButton } from '../../button/index.js';
import type { SdDataStateProps } from './data-state.types.js';

const defaults = {
  loading: 'autorenew',
  empty: 'inbox',
  error: 'error_outline',
  forbidden: 'lock',
  offline: 'wifi_off',
  'not-found': 'search_off',
};
const icons = new Map(
  Object.entries({
    autorenew: <GlyphRefreshCw />,
    inbox: <GlyphInbox />,
    error_outline: <GlyphCircleAlert />,
    lock: <GlyphLock />,
    wifi_off: <GlyphWifiOff />,
    search_off: <GlyphSearch />,
    refresh: <GlyphRefreshCw />,
    search: <GlyphSearch />,
  }),
);

/** Present a read state. Offline recovery is armed once per retryable offline interval. */
export function SdDataState({
  state = 'success',
  title,
  message,
  icon,
  fontSet,
  iconShape,
  retryable,
  retryLabel,
  actionLabel,
  compact,
  fullPage,
  onAction,
  onRetry,
  renderState,
  children,
}: SdDataStateProps) {
  const { t } = useSdI18n();
  const latest = useRef(onRetry);
  useLayoutEffect(() => {
    latest.current = onRetry;
  }, [onRetry]);
  const listen = state === 'offline' && !!retryable;
  useEffect(() => {
    if (!listen || typeof window === 'undefined') return;
    const retry = () => latest.current?.();
    window.addEventListener('online', retry, { once: true });
    return () => window.removeEventListener('online', retry);
  }, [listen]);

  const retry = () => onRetry?.();
  const action = () => onAction?.();
  if (renderState && state !== 'offline' && state !== 'not-found')
    return <>{renderState({ $implicit: state, state, retry, action })}</>;
  if (state === 'success') return <>{children}</>;
  const name = icon ?? defaults[state];
  const glyph = icons.get(name) ?? <GlyphInfo />;
  const polite = state === 'loading' || state === 'empty';
  return (
    <section
      className={[
        'sd-data-state',
        compact && 'sd-data-state--compact',
        fullPage && 'sd-data-state--full-page',
        name && 'sd-data-state--with-icon',
      ]
        .filter(Boolean)
        .join(' ')}
      data-state={state}
      role={polite ? 'status' : 'alert'}
      aria-live={polite ? 'polite' : 'assertive'}
      aria-busy={state === 'loading' || undefined}
    >
      {name && (
        <span className="sd-data-state__symbol" aria-hidden="true" data-icon-shape={iconShape ?? 'square'}>
          <span className="sd-data-state__icon" data-icon={name}>
            {fontSet && fontSet !== 'lucide' ? <span className={fontSet}>{name}</span> : glyph}
          </span>
        </span>
      )}
      <div className="sd-data-state__title">{title ?? t(`core.component.data-state.${state}.title`)}</div>
      <div className="sd-data-state__message">
        {message ?? t(`core.component.data-state.${state}.message`)}
      </div>
      {(retryable || actionLabel) && (
        <div className="sd-data-state__actions">
          {retryable && (
            <SdButton
              type="outline"
              prefixIcon={<GlyphRefreshCw />}
              title={retryLabel || t('core.component.data-state.retry')}
              onClick={retry}
            />
          )}
          {actionLabel && <SdButton type="fill" color="primary" title={actionLabel} onClick={action} />}
        </div>
      )}
    </section>
  );
}
